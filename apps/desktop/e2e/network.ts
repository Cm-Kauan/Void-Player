import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const sudo = (...args: string[]) =>
  execFileSync('sudo', ['-n', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });

/** Linux com sudo sem senha, como na CI. Em outros sistemas, os testes de queda de rede pulam. */
export function canCutNetwork(): boolean {
  if (process.platform !== 'linux') return false;
  try {
    sudo('iptables', '-n', '-L', 'OUTPUT');
    return true;
  } catch {
    return false;
  }
}

/**
 * Corta a rede de um único app, de verdade, nos dois sentidos. O app nasce num cgroup próprio,
 * e o firewall do Linux descarta o que ele envia e o que chega a ele. Os outros apps e o servidor
 * seguem normais. Cortar só a saída não basta: o LiveKit trata qualquer mensagem que chega do
 * servidor como sinal de conexão viva.
 *
 * O cgroup precisa valer desde a abertura: o Linux marca cada conexão com o cgroup de quem a
 * criou, e mover o app depois deixaria as conexões antigas passando.
 */
export class NetworkSwitch {
  #isCut = false;

  private constructor(
    private readonly cgroup: string,
    private readonly folder: string,
    /** Executável que entra no cgroup e abre o Electron. Vai em `launchApp`. */
    readonly executablePath: string,
  ) {}

  static async create(): Promise<NetworkSwitch> {
    const cgroup = `vortex-${randomBytes(4).toString('hex')}`;
    sudo('mkdir', `/sys/fs/cgroup/${cgroup}`);
    const folder = await mkdtemp(path.join(tmpdir(), 'vortex-network-'));
    const electron = createRequire(import.meta.url)('electron') as string;
    const executablePath = path.join(folder, 'electron.sh');
    const script = [
      '#!/bin/sh',
      `echo $$ | sudo -n tee /sys/fs/cgroup/${cgroup}/cgroup.procs > /dev/null || exit 1`,
      `exec '${electron}' "$@"`,
      '',
    ].join('\n');
    await writeFile(executablePath, script);
    await chmod(executablePath, 0o755);
    return new NetworkSwitch(cgroup, folder, executablePath);
  }

  /** Descarta o que o app envia e o que chega a ele. */
  cut(): void {
    if (this.#isCut) return;
    const ports = this.#ports();
    for (const command of ['iptables', 'ip6tables']) {
      sudo(command, '-N', this.#out);
      sudo(command, '-A', this.#out, '-m', 'cgroup', '--path', this.cgroup, '-j', 'DROP');
      sudo(command, '-N', this.#in);
      for (const protocol of ['tcp', 'udp']) {
        for (const port of ports) {
          sudo(command, '-A', this.#in, '-p', protocol, '--dport', port, '-j', 'DROP');
        }
      }
      sudo(command, '-I', 'OUTPUT', '-j', this.#out);
      sudo(command, '-I', 'INPUT', '-j', this.#in);
    }
    this.#isCut = true;
  }

  restore(): void {
    if (!this.#isCut) return;
    for (const command of ['iptables', 'ip6tables']) {
      sudo(command, '-D', 'OUTPUT', '-j', this.#out);
      sudo(command, '-D', 'INPUT', '-j', this.#in);
      for (const chain of [this.#out, this.#in]) {
        sudo(command, '-F', chain);
        sudo(command, '-X', chain);
      }
    }
    this.#isCut = false;
  }

  /** Chamar depois de fechar o app: o cgroup só some vazio. */
  async dispose(): Promise<void> {
    this.restore();
    try {
      sudo('rmdir', `/sys/fs/cgroup/${this.cgroup}`);
    } catch (error) {
      console.warn('cgroup do teste não apagado:', error);
    }
    await rm(this.folder, { recursive: true, force: true });
  }

  /** Pacotes descartados desde o corte, nos dois sentidos. */
  droppedPackets(): { sent: number; received: number } {
    const count = (chain: string) =>
      execFileSync('sudo', ['-n', 'iptables', '-n', '-v', '-x', '-L', chain], { encoding: 'utf8' })
        .split('\n')
        .slice(2)
        .reduce((sum, row) => sum + (Number(row.trim().split(/\s+/)[0]) || 0), 0);
    return { sent: count(this.#out), received: count(this.#in) };
  }

  get #out(): string {
    return `${this.cgroup}-out`;
  }

  get #in(): string {
    return `${this.cgroup}-in`;
  }

  /**
   * Portas locais abertas pelo app agora. O firewall não sabe a que cgroup se destina um pacote
   * que chega, então a entrada é barrada pela porta. Conexões novas não passam da saída.
   */
  #ports(): string[] {
    const pids = new Set(
      readFileSync(`/sys/fs/cgroup/${this.cgroup}/cgroup.procs`, 'utf8')
        .split('\n')
        .filter(Boolean),
    );
    const sockets = execFileSync('sudo', ['-n', 'ss', '-H', '-tuanp'], { encoding: 'utf8' });
    const ports = new Set<string>();
    for (const row of sockets.split('\n')) {
      const [, , , , local = '', , owners = ''] = row.trim().split(/\s+/);
      const owned = [...owners.matchAll(/pid=(\d+)/g)].some(([, pid]) => pids.has(pid ?? ''));
      const port = local.slice(local.lastIndexOf(':') + 1);
      if (owned && /^\d+$/.test(port)) ports.add(port);
    }
    if (ports.size === 0) throw new Error('O app não tem nenhuma conexão aberta para cortar.');
    return [...ports];
  }
}
