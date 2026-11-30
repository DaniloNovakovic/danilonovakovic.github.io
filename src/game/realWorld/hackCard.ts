import { isSolidAt, NEIGHBOURS, type Escape, type EscapePlan, type HackChoice } from '@/game/core/realWorld';
import type { BuiltRoom } from './buildRoom';
import { terminal, type TerminalWords } from './deckProps';

/** Words the terminals and their hack card show, from the i18n messages. */
export interface HackCardText {
  terminalScreen: TerminalWords;
  hackCard: Readonly<Record<HackChoice | 'title' | 'hintKeys' | 'hintTouch', string>>;
}

/** How far a terminal's back stands out from its wall: the plan's point is its screen. */
const TERMINAL_DEPTH = 0.08;

export interface HackCardView {
  /**
   * Show the terminals and the card as the escape has them; `login` is the
   * terminal (in the plan's order) being logged into and how far it's got.
   */
  show(escape: Escape, login: { terminal: number; progress: number } | null): void;
  /** A number key on desktop: the card's choice by that number, if the card's up and has one; true if taken. */
  choose(number: number): boolean;
  dispose(): void;
}

/** The way out of the wall a point just off it looks: towards the open floor. */
function outOfWall(plan: EscapePlan, x: number, z: number): readonly [number, number] {
  return NEIGHBOURS.find(([dx, dz]) => isSolidAt(plan.room.walls, x - dx * 0.2, z - dz * 0.2)) ?? [0, 1];
}

/**
 * Hacking's second step, drawn (#188): the terminals on the walls, and the
 * small card of big choices one brings up, `1`–`3` on desktop or a tap on
 * touch. The world goes on behind it. Rendered from the core's `Escape`;
 * picking a choice calls `onChoose`, the rules are the core's `hack`.
 */
export function createHackCard(
  deck: BuiltRoom,
  plan: EscapePlan,
  overlay: HTMLElement,
  text: HackCardText,
  isTouch: boolean,
  onChoose: (choice: HackChoice) => void
): HackCardView {
  const terminals = plan.hack.terminals.map(({ face }) => {
    const view = terminal(deck.kit, text.terminalScreen);
    const [dx, dz] = outOfWall(plan, face.x, face.z);
    view.root.position.set(face.x - dx * TERMINAL_DEPTH, face.y, face.z - dz * TERMINAL_DEPTH);
    view.root.rotation.y = Math.atan2(dx, dz);
    deck.root.add(view.root);
    return view;
  });

  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.dataset.hackCard = '';
  card.className =
    'absolute z-10 hidden rounded-2xl border-[3px] border-[#0b0e1c] bg-[#f4efe2] p-3 text-[#0b0e1c] shadow-[0_4px_0_#0b0e1c]';
  // Desktop: under the crosshair, taking no clicks (the mouse stays locked for looking; the keys pick).
  // Touch: high on the left, clear of where the left thumb walks and of the corner button, whatever the screen's shape.
  const placed = isTouch
    ? 'pointer-events-auto left-[max(1rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] w-[min(18rem,calc(100%-9rem))]'
    : 'pointer-events-none left-1/2 top-[calc(50%+64px)] w-80 -translate-x-1/2';
  card.classList.add(...placed.split(' '));
  const title = document.createElement('p');
  title.className = 'mb-2 font-mono text-xs font-bold uppercase tracking-widest';
  title.textContent = text.hackCard.title;
  const list = document.createElement('div');
  list.className = 'flex flex-col gap-1.5';
  const hint = document.createElement('p');
  hint.className = 'mt-2 text-center text-xs opacity-70';
  hint.textContent = isTouch ? text.hackCard.hintTouch : text.hackCard.hintKeys;
  card.append(title, list, hint);
  overlay.append(card);

  /** The terminal (its plan id) whose choices the card shows now. */
  let shownFor: string | null = null;
  let choices: readonly HackChoice[] = [];
  const fill = (id: string) => {
    const at = plan.hack.terminals.find((each) => each.id === id);
    choices = at?.choices ?? [];
    list.replaceChildren(
      ...choices.map((choice, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.choice = choice;
        button.className =
          'flex min-h-11 items-center gap-3 rounded-xl border-2 border-[#0b0e1c] bg-[#ff9fbf] px-3 text-left text-base font-bold';
        const key = document.createElement('span');
        key.className =
          'grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#0b0e1c] font-mono text-sm text-[#f4efe2]';
        key.textContent = String(i + 1);
        button.append(key, document.createTextNode(text.hackCard[choice]));
        // A tap acts at once (touch); it never reaches the view behind the card.
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          event.stopPropagation();
          onChoose(choice);
        });
        return button;
      })
    );
  };

  return {
    show(escape, login) {
      const open = escape.hackCard;
      if (open !== shownFor) {
        shownFor = open;
        if (open) fill(open);
        card.classList.toggle('hidden', !open);
      }
      plan.hack.terminals.forEach(({ id }, i) => {
        const progress = login?.terminal === i ? login.progress : 0;
        terminals[i].show(open === id ? 'open' : progress > 0 ? 'login' : 'idle', progress);
      });
    },
    choose(number) {
      const choice = shownFor ? choices[number - 1] : undefined;
      if (!choice) return false;
      onChoose(choice);
      return true;
    },
    dispose() {
      for (const view of terminals) view.dispose();
      card.remove();
    }
  };
}
