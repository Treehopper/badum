export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIos = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** ask for persistent storage where supported, so Safari does not evict the ratings */
export async function requestPersistence() {
  try { await navigator.storage?.persist?.(); } catch { /* not supported */ }
}

export function download(name: string, data: string | Blob, type = 'application/json') {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const vibrate = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* iOS has none */ } };

/** a file through the share sheet where it takes files (iOS, Android), saved as a download otherwise. Call it
    straight from a tap, with the file ready: iOS refuses the share sheet after an await. */
export async function shareFile(file: File, text: string): Promise<'shared' | 'saved' | 'failed'> {
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return 'shared'; }
    download(file.name, file);
    return 'saved';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'shared' : 'failed';
  }
}

/** the share sheet where there is one, the clipboard otherwise; resolves to what happened */
export async function share(text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) { await navigator.share({ text }); return 'shared'; }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'shared' : 'failed';
  }
}
