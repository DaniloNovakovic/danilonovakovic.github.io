// PreToolUse (Bash|PowerShell): this repo formats with oxfmt; Prettier rewrites files in a style oxfmt can't undo.
let input = '';
for await (const chunk of process.stdin) input += chunk;
const command = JSON.parse(input).tool_input?.command ?? '';
if (/\bprettier\b/.test(command)) {
  process.stderr.write(
    'This repo formats with oxfmt: run `pnpm format` (or `pnpm exec oxfmt <files>`), not Prettier.\n'
  );
  process.exit(2);
}
