// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { enMessages } from '@/shared/i18n/messages/en';
import { saveTrueEnding } from '@/game/homecoming/trueEnding';
import CodingOverlay from './CodingOverlay';

const copy = enMessages.miniGames.coding;

function openConsole() {
  return render(
    <CodingOverlay close={vi.fn()} enterScene={vi.fn()} openOverlay={vi.fn()} titleId="t" descriptionId="d" />
  );
}

function type(command: string) {
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: command } });
  fireEvent.submit(input.closest('form')!);
}

/** Let everything someone else is typing land. */
function waitOutTheTyping() {
  act(() => {
    vi.advanceTimersByTime(30_000);
  });
}

const terminalText = () => screen.getByRole('textbox').closest('div')!.textContent ?? '';

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

describe('CodingOverlay hello? (#319)', () => {
  it('changes nothing without the true-ending flag', () => {
    openConsole();
    waitOutTheTyping();
    expect(terminalText()).not.toContain(copy.hello.knock);
    type('hello');
    expect(terminalText()).toContain(copy.commandNotFound('hello'));
  });

  it('types hello? first, answers the hidden reply, then goes quiet', () => {
    saveTrueEnding();
    openConsole();
    expect(screen.getByRole('textbox')).toHaveProperty('disabled', true);
    waitOutTheTyping();
    expect(terminalText()).toContain(`> ${copy.hello.knock}`);
    expect(screen.getByRole('textbox')).toHaveProperty('disabled', false);

    type('help');
    expect(copy.helpResponse).not.toMatch(/hello|who are you/i);

    type('who are you?');
    waitOutTheTyping();
    for (const line of copy.hello.answer) expect(terminalText()).toContain(line);

    type('hello');
    expect(terminalText()).toContain(copy.commandNotFound('hello'));
  });

  it('does not ask again once answered', () => {
    saveTrueEnding();
    openConsole();
    waitOutTheTyping();
    type('hi');
    waitOutTheTyping();
    cleanup();

    openConsole();
    waitOutTheTyping();
    expect(terminalText()).not.toContain(copy.hello.knock);
  });
});
