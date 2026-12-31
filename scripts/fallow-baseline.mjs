// Regenerates the committed Fallow baselines (see docs/agents/fallow.md).
// A node runner rather than a shell chain: cmd.exe has no `;`, and the
// dead-code and health passes exit 1 whenever debt remains, which stops `&&`.
import { spawnSync } from 'node:child_process';

const passes = { 'dead-code': 'dead-code.json', health: 'health.json', duplication: 'dupes.json' };

for (const [pass, file] of Object.entries(passes)) {
  const result = spawnSync('fallow', [pass, '--save-baseline', `fallow-baselines/${file}`, '--quiet'], {
    stdio: ['ignore', 'ignore', 'pipe'],
    encoding: 'utf8',
    shell: process.platform === 'win32'
  });
  // Exit 1 only means "issues found" (Fallow still says so on stderr); 2 is a real failure.
  if (result.error || result.status === null || result.status > 1) {
    process.stderr.write(result.stderr ?? '');
    console.error(`fallow ${pass} failed to save its baseline (exit ${result.status ?? result.error})`);
    process.exit(1);
  }
  console.log(`saved fallow-baselines/${file}`);
}
