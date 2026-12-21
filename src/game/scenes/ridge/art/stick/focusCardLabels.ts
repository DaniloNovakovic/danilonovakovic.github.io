/** What the focus card's name tab says. No Phaser or DOM, so it stays testable. */

export interface FocusCardLabels {
  /** Who the action is aimed at; left out when the action already names them. */
  name?: string;
  /** Their role, or '' when there is no name or the role only repeats it. */
  role: string;
}

/**
 * "Talk to Draftsperson" already says who; the tab only earns its place when
 * the action doesn't ("Practice Riff", "Clear Gate").
 */
export function focusCardLabels(action: string, rawName?: string, role?: string): FocusCardLabels {
  const name = rawName && !mentions(action, rawName) ? rawName : undefined;
  return { name, role: name && role && !sameWords(name, role) ? role : '' };
}

/** "Bridge Draftsperson" over "bridge draftsperson" says the same thing twice. */
function sameWords(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** True when the action text already names the target by any word of its name. */
function mentions(action: string, name: string): boolean {
  const actionWords = new Set(words(action));
  return words(name).some((word) => word.length > 2 && actionWords.has(word));
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}
