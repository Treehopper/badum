export const ui = $state({ toast: undefined as { text: string; action?: { label: string; run: () => void } } | undefined });

let timer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, action?: { label: string; run: () => void }, ms = 3000) {
  clearTimeout(timer);
  ui.toast = { text, action };
  timer = setTimeout(() => (ui.toast = undefined), ms);
}
export function hideToast() { clearTimeout(timer); ui.toast = undefined; }
