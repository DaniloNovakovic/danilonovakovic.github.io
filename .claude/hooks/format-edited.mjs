// PostToolUse (Edit|Write): format the file just written with the repo's formatter (oxfmt).
import { execFileSync } from 'node:child_process';

const FORMATTED = /\.(c|m)?[jt]sx?$|\.(json|jsonc|css|md)$/;

let input = '';
for await (const chunk of process.stdin) input += chunk;
const file = JSON.parse(input).tool_input?.file_path;
if (file && FORMATTED.test(file) && !/[\/]node_modules[\/]/.test(file)) {
  try {
    execFileSync('pnpm', ['exec', 'oxfmt', file], { stdio: 'ignore', shell: process.platform === 'win32' });
  } catch {
    // Ignored or unparseable files: leave them; `pnpm format:check` in CI is the gate.
  }
}
