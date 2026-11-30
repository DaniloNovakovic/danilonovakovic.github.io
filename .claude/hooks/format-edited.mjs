// PostToolUse (Edit|Write): format the file just written with the repo's formatter (oxfmt).
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const FORMATTED = /\.(c|m)?[jt]sx?$|\.(json|jsonc|css|md)$/;

let input = '';
for await (const chunk of process.stdin) input += chunk;
const file = JSON.parse(input).tool_input?.file_path;
if (file && FORMATTED.test(file) && !/[\/]node_modules[\/]/.test(file)) {
  try {
    // Run oxfmt's own entry with node: no shell, so the path stays one argument.
    const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
    const oxfmtPackage = createRequire(join(root, 'package.json')).resolve('oxfmt/package.json');
    execFileSync(process.execPath, [join(dirname(oxfmtPackage), 'bin', 'oxfmt'), file], { stdio: 'ignore' });
  } catch {
    // Ignored or unparseable files: leave them; `pnpm format:check` in CI is the gate.
  }
}
