// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestFullscreenQuietly } from './realWorldBrowser';

describe('requestFullscreenQuietly', () => {
  afterEach(() => vi.restoreAllMocks());

  const spyOnFullscreen = () => {
    const request = vi.fn(() => Promise.resolve());
    Object.defineProperty(document.documentElement, 'requestFullscreen', { value: request, configurable: true });
    return request;
  };

  it('takes the whole screen for a player', () => {
    vi.spyOn(navigator, 'webdriver', 'get').mockReturnValue(false);
    const request = spyOnFullscreen();
    requestFullscreenQuietly();
    expect(request).toHaveBeenCalledOnce();
  });

  it('leaves the screen alone in a browser an agent or test drives', () => {
    vi.spyOn(navigator, 'webdriver', 'get').mockReturnValue(true);
    const request = spyOnFullscreen();
    requestFullscreenQuietly();
    expect(request).not.toHaveBeenCalled();
  });
});
