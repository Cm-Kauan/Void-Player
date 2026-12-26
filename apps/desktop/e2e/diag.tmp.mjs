import { _electron } from '@playwright/test'; import { mkdtemp, readFile } from 'node:fs/promises'; import path from 'node:path'; import { tmpdir } from 'node:os';
const root = path.resolve(import.meta.dirname, '..');
const key = async (p) => { try { const j = JSON.parse(await readFile(path.join(p, 'Local State'), 'utf8')); const k = j.os_crypt?.encrypted_key; return `${Object.keys(j.os_crypt ?? {})}:${k ? k.slice(-8) : 'none'}`; } catch (e) { return e.code ?? 'bad'; } };
const tally = {};
for (let i = 0; i < 40; i++) {
  const p = await mkdtemp(path.join(tmpdir(), 'vd-')); const args = [root, `--user-data-dir=${p}`]; const wait = i % 2 ? 0 : 300;
  const a = await _electron.launch({ args }); const w = await a.firstWindow(); const start = await key(p);
  await w.evaluate(() => window.vortex.saveSession('segredo')); const saved = await key(p);
  if (wait) await w.waitForTimeout(wait);
  await a.close(); const closed = await key(p);
  const b = await _electron.launch({ args }); await b.firstWindow();
  const r = await b.evaluate(async ({ app, safeStorage }) => { const fs = process.getBuiltinModule('fs'); try { const buf = fs.readFileSync(app.getPath('userData') + '/session.bin'); const out = [String(await safeStorage.isAsyncEncryptionAvailable())]; for (let k = 0; k < 2; k++) out.push(await safeStorage.decryptStringAsync(buf).then((x) => x.result, (e) => 'ERR ' + e.message)); return [buf.subarray(0, 3).toString(), ...out]; } catch (e) { return ['X ' + e.message]; } });
  const after = await key(p); await b.close();
  const ok = r.includes('segredo'); const t = `wait${wait}:${ok}`; tally[t] = (tally[t] ?? 0) + 1;
  if (!ok || i < 3) console.log('DIAG', i, wait, JSON.stringify({ start, saved, closed, after, r }));
}
console.log('DIAG', JSON.stringify(tally));
