import type { GuardKind, LogLine } from '@/game/core/realWorld';

/**
 * The logger's words (#233), from the i18n messages: a line for each of the
 * core's `LogLine`s. `{count}`, `{who}` and `{camera}` are filled in.
 */
export interface LogWords {
  lines: Readonly<Record<LogLine['line'], string>>;
  kinds: Readonly<Record<GuardKind, string>>;
}

/** What goes in a line's blanks: a count, an alien by kind and number, a camera by its id. */
function blanksOf(each: LogLine, words: LogWords): Record<string, string> {
  if ('count' in each) return { count: String(each.count) };
  if ('who' in each) return { who: `${words.kinds[each.who.kind]} ${each.who.n}` };
  if ('camera' in each) return { camera: each.camera };
  return {};
}

/** The log as the logger prints it, a string a line. */
export function wordLog(lines: readonly LogLine[], words: LogWords): string[] {
  return lines.map((each) => {
    const blanks = blanksOf(each, words);
    return words.lines[each.line].replace(/\{(\w+)\}/g, (_, name: string) => blanks[name] ?? '');
  });
}
