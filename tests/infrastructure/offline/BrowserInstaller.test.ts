import { BrowserInstaller, type InstallWindow } from '@infrastructure/offline/BrowserInstaller';
import { describe, expect, it } from 'vitest';

const CHROME = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
const SAFARI = 'Mozilla/5.0 AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';

function pageOf(userAgent: string, standalone = false) {
  const target = new EventTarget();
  const source = {
    addEventListener: target.addEventListener.bind(target),
    matchMedia: () => ({ matches: standalone }),
    navigator: { userAgent },
  } as unknown as InstallWindow;
  return { target, installer: new BrowserInstaller(source) };
}

describe('BrowserInstaller', () => {
  it('takes the browser’s offer once, at the player’s click', async () => {
    const { target, installer } = pageOf(CHROME);
    expect(installer.getSnapshot().way).toBe('none');
    let prompted = 0;
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => prompted++,
    });
    target.dispatchEvent(offer);
    expect(offer.defaultPrevented).toBe(true);
    expect(installer.getSnapshot().way).toBe('offer');
    await installer.install();
    await installer.install();
    expect(prompted).toBe(1);
    expect(installer.getSnapshot().way).toBe('none');
  });

  it('tells the way by hand in Safari, and nothing in the installed game', () => {
    expect(pageOf(SAFARI).installer.getSnapshot().way).toBe('byHand');
    expect(pageOf(SAFARI, true).installer.getSnapshot().way).toBe('none');
  });
});
