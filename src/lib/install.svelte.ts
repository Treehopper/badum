/**
 * Installing the app to the home screen. Which instructions fit (iOS has no install prompt: Share › Add to Home
 * Screen), and the browser's own install prompt where there is one (Chrome and Edge on Android and desktop), caught
 * at startup because the browser offers it only once, early.
 */
import { isIos } from './platform';

interface InstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

export const install = $state({ prompt: undefined as InstallPromptEvent | undefined, installed: false });

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install.prompt = e as InstallPromptEvent; });
  addEventListener('appinstalled', () => { install.installed = true; install.prompt = undefined; });
}

export type InstallPlatform = 'ios' | 'android' | 'desktop' | 'mac-safari' | 'other';

export function installPlatform(ua = navigator.userAgent): InstallPlatform {
  if (isIos()) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  if (/Edg\/|Chrome\//.test(ua) && !/OPR\//.test(ua)) return 'desktop';
  if (/Macintosh/.test(ua) && /Version\/\d+.*Safari/.test(ua)) return 'mac-safari';
  return 'other';
}

/** the browser's install prompt; true when the user installed */
export async function promptInstall() {
  const p = install.prompt;
  if (!p) return false;
  install.prompt = undefined;
  await p.prompt();
  return (await p.userChoice).outcome === 'accepted';
}
