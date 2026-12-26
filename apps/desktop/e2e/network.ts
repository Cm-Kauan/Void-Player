import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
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
 * Corta a rede de um único app, de verdade. O app nasce num cgroup próprio e o firewall do
 * Linux descarta tudo o que os processos dele enviam. Os outros apps e o servidor seguem normais.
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

  cut(): void {
    if (this.#isCut) return;
    this.#rules('-I');
    this.#isCut = true;
  }

  restore(): void {
    if (!this.#isCut) return;
    this.#rules('-D');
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

  /** Pacotes do app descartados pelo firewall desde o corte. */
  droppedPackets(): number {
    const table = execFileSync('sudo', ['-n', 'iptables', '-n', '-v', '-x', '-L', 'OUTPUT'], {
      encoding: 'utf8',
    });
    const line = table.split('\n').find((row) => row.includes(this.cgroup));
    return Number(line?.trim().split(/\s+/)[0] ?? 0);
  }

  #rules(action: '-I' | '-D'): void {
    for (const command of ['iptables', 'ip6tables']) {
      sudo(command, action, 'OUTPUT', '-m', 'cgroup', '--path', this.cgroup, '-j', 'DROP');
    }
  }
}
