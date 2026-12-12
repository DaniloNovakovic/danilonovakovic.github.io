// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { BubbleBesideSaucer, KnockOutFrames } from './KnockOutFrames';

describe('the knock-out story (#277)', () => {
  afterEach(cleanup);

  it('draws a frame for each time asked, from a real knock-out in the core', () => {
    const { container, getByText } = render(<KnockOutFrames frames={[0, 0.1, 0.5]} />);
    expect(container.querySelectorAll('figure')).toHaveLength(3);
    expect(getByText(/debris, .*scored.*hitStop|debris.*hitStop/)).toBeTruthy();
  });

  it('draws a bubble beside a live saucer', () => {
    const { container } = render(<BubbleBesideSaucer />);
    expect(container.querySelector('svg')).toBeTruthy();
  });
});
