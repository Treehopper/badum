/** Hash routes: #/ (swipe), #/taste, #/history, #/settings; anything else shows the swipe stage */
function parse() {
  const [name = '', ...params] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { name, params };
}

export const router = $state({ route: parse() });
const sync = () => (router.route = parse());
addEventListener('hashchange', sync);
addEventListener('popstate', sync);

const href = (name: string, params: string[]) => '#/' + [name, ...params].map(encodeURIComponent).join('/');
/** how many in-app screens lie behind this one (kept in history.state, so it survives reloads) */
const depth = () => (history.state as { depth?: number } | null)?.depth ?? 0;

export const go = (name: string, ...params: string[]) => {
  history.pushState({ depth: depth() + 1 }, '', href(name, params));
  sync();
};

/** Back to the previous screen if this app put it there, else to `parent`. A home-screen app on iOS can launch
    with history it cannot go back through, so if history.back() does nothing, `parent` is shown anyway. */
export const back = (parent = '') => {
  const toParent = () => { history.replaceState({ depth: 0 }, '', href(parent, [])); sync(); };
  if (depth() < 1) return toParent();
  const from = location.hash;
  history.back();
  setTimeout(() => { if (location.hash === from) toParent(); }, 350);
};
