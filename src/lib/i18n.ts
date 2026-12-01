/** The interface in the language the user picked for the jokes. `t()` reads the current dictionary; the app binds
    the language to its settings, so templates that call `t()` follow a change. */
export type Lang = 'en' | 'de';
export const LANGS: Lang[] = ['en', 'de'];

let currentLang: () => Lang = () => 'en';
export const bindLang = (get: () => Lang) => { currentLang = get; };

/** the device language, for the first launch */
export const deviceLang = (): Lang => (typeof navigator !== 'undefined' && /^de\b/i.test(navigator.language) ? 'de' : 'en');

const en = {
  langName: 'English',
  // intro
  introTitle: 'What makes you laugh?',
  introText: 'Badum shows you jokes one at a time and learns your sense of humour from how you swipe.',
  jokesIn: 'Jokes in',
  tap: 'Tap', tapText: 'reveal the punchline',
  funny: 'funny', notFunny: 'not funny, not for me', lolText: 'laughed out loud', skipText: "didn't get it (comes back once, later)",
  howEdgy: 'How edgy can it get?',
  start0: 'Keep it clean', start1: 'Adult humour is fine', start2: 'Anything goes, even explicit',
  introFoot: (n: number) => `You can change this any time in Settings. ${n} jokes are waiting.`,
  privateNote: 'Your ratings stay on this device. Nothing is sent anywhere: no account, no tracking.',
  offlineNote: 'Works fully offline: all jokes are on your phone.',
  // swipe
  yourTaste: 'Your taste', settings: 'Settings', jokesAria: 'Jokes',
  rated: 'rated', undo: 'Undo',
  tapFirst: 'Tap for the punchline first',
  allSeen: "That's every joke",
  allSeenText: 'You have seen all the jokes at this content level. Allow edgier jokes in Settings, or look at your taste.',
  seeTaste: 'See your taste',
  revealBox: 'tap for the punchline',
  hintTap: '◉ tap for the punchline', hintNot: 'not<br />funny', hintFunny: 'funny',
  hintUp: '↑ swipe up if you laughed out loud', hintDown: "↓ swipe down if you didn't get it",
  // taste
  share: 'Share', copied: 'Copied to the clipboard', saved: 'Saved the card as an image',
  cardTitle: 'My sense of humour', cardLaughsAt: 'I laugh most at', cardTopStyles: 'Top styles', cardTopics: 'Favourite topics',
  cardFavourite: 'Got me', cardFooter: 'Badum · swipe jokes, find your sense of humour', cardAlt: 'Your taste card',
  shareText: (summary: string, top: string) => `My sense of humour, according to Badum: ${summary}${top ? `\nTop styles: ${top}.` : ''}`,
  lol: 'laughed out loud',
  styles: 'Styles', stylesLegend: 'How likely a joke of each kind makes you laugh. Faint bars: not sure yet.',
  topics: 'Topics', topicsEmpty: 'Topics show up once you have rated a few jokes.',
  allTopics: 'All topics', fewerTopics: 'Fewer topics',
  favourites: 'Favourites', allRatings: 'All ratings', favEmpty: 'Jokes you swipe right or up end up here.',
  ofSeen: (f: number, s: number) => `${f} of ${s}`, notSeen: 'not seen yet',
  // history
  filterAria: 'Show', filterAll: 'All', filterFunny: 'Funny', filterNot: 'Not funny', filterSkipped: "Didn't get it",
  lolAria: 'Laughed out loud', funnyAria: 'Funny', notAria: 'Not funny', skippedAria: "Didn't get it",
  againLol: '😂 You laughed at this before', againRetry: '🤔 Second try',
  nothing: 'Nothing here yet.', more: 'Show more', back: 'Back',
  // settings
  language: 'Jokes and language',
  content: 'Content',
  kinds: 'Kinds of jokes', kindsIntro: 'Leave out kinds of jokes (optional)', kindsAll: 'Bring all back',
  kindsHint: 'Tap a style or topic to leave it out: a joke with any crossed-out kind never comes up.',
  edge: [['Clean', 'family-friendly only'], ['Adult', 'innuendo, dark themes'], ['Anything', 'explicit and shock humour']],
  nJokes: (n: number) => `${n} jokes`,
  picking: 'Picking jokes',
  explore: 'Learn my taste', exploreText: 'keeps trying kinds of jokes you have rated least',
  best: 'Just make me laugh', bestText: 'the jokes you will most likely like',
  look: 'Look and feel', theme: 'Theme',
  themeGroups: { light: 'Light', dark: 'Dark', original: 'Original' },
  themes: {
    bubblegum: 'Bubblegum', pinklemonade: 'Pink lemonade', sky: 'Sky', lagoon: 'Lagoon', coral: 'Coral', grape: 'Grape soda',
    cottoncandy: 'Cotton candy', comic: 'Comic', tangerine: 'Tangerine', confetti: 'Confetti',
    midnight: 'Midnight', neon: 'Neon', velvet: 'Velvet', arcade: 'Arcade', lateshow: 'Late show', deepsea: 'Deep sea',
    synthwave: 'Synthwave', spotlight: 'Spotlight', lava: 'Lava lamp', graphite: 'Graphite',
    friendly: 'Friendly', auto: 'Automatic', light: 'Cream', dark: 'Cocoa', black: 'Black',
  },
  hints: 'Gesture hints on the first cards', haptics: 'Vibrate on swipe', where: '(where supported)',
  install: 'Install',
  installTitle: 'Put Badum on your home screen',
  installWhy: 'As an app it opens full-screen, without the browser around it, and your ratings stay safely on your phone.',
  installSkip: 'Continue in the browser', installNow: 'Install Badum', installDone: 'Installed: open Badum from your home screen.',
  installSteps: {
    ios: ['Tap <b>Share</b> {share} in Safari’s toolbar (on iOS 26, tap <b>•••</b> first).', 'Scroll down and tap <b>Add to Home Screen</b>.',
      'Leave <b>Open as Web App</b> on and tap <b>Add</b>.', 'Open Badum from your home screen.'],
    android: ['Tap the menu <b>⋮</b> in Chrome.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.', 'Tap <b>Install</b>, then open Badum from your home screen.'],
    desktop: ['Click the install icon at the right of the address bar, or open the menu <b>⋮</b>.', 'Choose <b>Install Badum</b>.'],
    'mac-safari': ['In the menu bar, choose <b>File › Add to Dock</b>.', 'Click <b>Add</b>.'],
    other: ['This browser can’t install web apps. To install Badum, open this page in Safari, Chrome or Edge.'],
  } as Record<string, string[]>,
  data: 'Your data', dataNote: 'Ratings stay on this device. A backup moves them to another one.',
  backup: 'Save a backup', restore: 'Restore a backup', restored: (n: number) => `Restored ${n} ${n === 1 ? 'rating' : 'ratings'}`,
  resetQ: (n: number) => (n === 1 ? 'Delete your 1 rating and start over?' : `Delete all ${n} ratings and start over?`), resetYes: 'Delete everything', cancel: 'Cancel',
  reset: 'Start over', resetDone: 'Everything was reset',
  about: 'About',
  credits: 'Show who wrote each joke', creditsHint: 'under the card',
  creditBy: (by: string | undefined, from: string, year?: number, ref?: string) => [by, ref ? `${from} ${ref}` : from].filter(Boolean).join(' · ') + (year && !ref ? ` (${year})` : ''),
  packs: 'Joke packs',
  packsNote: (n: number) => `${n.toLocaleString('en')} jokes are built in. Add a pack for more: its jokes stay on this device, for your own use.`,
  packsOffered: 'Available here',
  packAdd: 'Add', packUpdate: 'Update', packRemove: 'Remove', packFromFile: 'Add a pack from a file', packLink: 'Link to a pack (…json)',
  packAdded: (name: string, n: number) => `Added ${name}: ${n.toLocaleString('en')} jokes`,
  packUpdated: (name: string) => `${name} is up to date`, packRemoved: (name: string) => `Removed ${name}`,
  packUnreachable: 'That link could not be loaded.', packInvalid: 'This is not a Badum joke pack.',
  appLicence: 'Badum © 2026 Max Hohenegger, under the PolyForm Noncommercial License 1.0.0. Built with Svelte and Workbox (MIT licence).',
  aboutText: (n: number, c: number) => `${n} jokes from ${c} collections, sorted into styles and topics and given a first quality estimate where no crowd rating existed. Jokes belong to their authors; the collections:`,
  poolVersion: 'Pool',
  loadError: (s: number) => `Could not load the jokes (${s})`,
  wentWrong: 'Something went wrong', reload: 'Reload',
  notBackup: 'This is not a Badum backup.',
  // profile
  styleLabels: {
    pun: 'Puns', dad: 'Dad jokes', oneliner: 'One-liners', dark: 'Dark humour', dry: 'Dry humour', anti: 'Anti-jokes',
    absurd: 'Absurd', observational: 'Observational', story: 'Story jokes', clever: 'Clever twists', nerdy: 'Nerdy',
    formula: 'Classic formats', dirty: 'Dirty', insult: 'Put-downs',
  } as Record<string, string>,
  topicLabels: {
    animals: 'Animals', work: 'Work', family: 'Family', relationships: 'Relationships', food: 'Food', tech: 'Tech', science: 'Science',
    medicine: 'Doctors and medicine', law: 'Lawyers and the law', religion: 'Religion', politics: 'Politics', sports: 'Sports', school: 'School',
    drinking: 'Drinking', death: 'Death', aging: 'Getting old', money: 'Money', arts: 'Arts and celebrities', history: 'History',
    holidays: 'Holidays', travel: 'Travel', language: 'Language and words', military: 'Military', nationalities: 'Countries and places', body: 'The body',
  } as Record<string, string>,
  summaryFew: 'Swipe a few more jokes and your sense of humour will take shape here.',
  /** the taste in one or two sentences, from style labels (loved, disliked) and topic labels */
  summary(loves: string[], topics: string[], hates: string[]) {
    const lc = (xs: string[]) => xs.map((x) => x.toLowerCase());
    const parts: string[] = [];
    if (loves.length) parts.push(`You laugh most at ${list(lc(loves), 'and')}`);
    if (topics.length) parts.push(`${parts.length ? 'especially' : 'You enjoy jokes'} about ${list(lc(topics), 'and')}`);
    let text = parts.join(', ');
    // verb-free, as the labels are a mix of plurals ("Puns") and mass nouns ("Dark humour")
    if (hates.length) text += `${text ? '. ' : ''}Not really your thing: ${list(lc(hates), 'and')}`;
    return (text || 'Your taste is still open: nothing stands out yet') + '.';
  },
};

const list = (xs: string[], and: string) => xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ` ${and} ` + xs[xs.length - 1];
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export type Dict = typeof en;

const de: Dict = {
  langName: 'Deutsch',
  introTitle: 'Worüber lachst du?',
  introText: 'Badum zeigt dir einen Witz nach dem anderen und lernt an deinen Wischern, was du lustig findest.',
  jokesIn: 'Witze auf',
  tap: 'Tippen', tapText: 'Pointe aufdecken',
  funny: 'lustig', notFunny: 'nicht lustig, nicht meins', lolText: 'laut gelacht', skipText: 'nicht verstanden (kommt später noch einmal)',
  howEdgy: 'Wie derb darf es werden?',
  start0: 'Bitte jugendfrei', start1: 'Erwachsenenhumor ist okay', start2: 'Alles, auch explizit',
  introFoot: (n) => `Das kannst du jederzeit in den Einstellungen ändern. ${n} Witze warten auf dich.`,
  privateNote: 'Deine Bewertungen bleiben auf diesem Gerät. Nichts wird verschickt: kein Konto, kein Tracking.',
  offlineNote: 'Funktioniert komplett offline: Alle Witze sind auf deinem Handy.',
  yourTaste: 'Dein Humor', settings: 'Einstellungen', jokesAria: 'Witze',
  rated: 'bewertet', undo: 'Zurück',
  tapFirst: 'Erst tippen, dann kommt die Pointe',
  allSeen: 'Das waren alle Witze',
  allSeenText: 'Du hast alle Witze dieser Stufe gesehen. Erlaube derbere Witze in den Einstellungen oder schau dir deinen Humor an.',
  seeTaste: 'Deinen Humor ansehen',
  revealBox: 'tippen für die Pointe',
  hintTap: '◉ tippen für die Pointe', hintNot: 'nicht<br />lustig', hintFunny: 'lustig',
  hintUp: '↑ nach oben, wenn du laut gelacht hast', hintDown: '↓ nach unten, wenn du ihn nicht verstanden hast',
  share: 'Teilen', copied: 'In die Zwischenablage kopiert', saved: 'Karte als Bild gespeichert',
  cardTitle: 'Mein Humor', cardLaughsAt: 'Am meisten lache ich über', cardTopStyles: 'Lieblingsstile', cardTopics: 'Lieblingsthemen',
  cardFavourite: 'Hat mich erwischt', cardFooter: 'Badum · Witze wischen, den eigenen Humor finden', cardAlt: 'Deine Humor-Karte',
  shareText: (summary, top) => `Mein Humor laut Badum: ${summary}${top ? `\nLieblingsstile: ${top}.` : ''}`,
  lol: 'laut gelacht',
  styles: 'Stile', stylesLegend: 'Wie wahrscheinlich dich ein Witz dieser Art zum Lachen bringt. Blasse Balken: noch unsicher.',
  topics: 'Themen', topicsEmpty: 'Themen erscheinen, sobald du ein paar Witze bewertet hast.',
  allTopics: 'Alle Themen', fewerTopics: 'Weniger Themen',
  favourites: 'Lieblingswitze', allRatings: 'Alle Bewertungen', favEmpty: 'Witze, die du nach rechts oder oben wischst, landen hier.',
  ofSeen: (f, s) => `${f} von ${s}`, notSeen: 'noch nicht gesehen',
  filterAria: 'Anzeigen', filterAll: 'Alle', filterFunny: 'Lustig', filterNot: 'Nicht lustig', filterSkipped: 'Nicht verstanden',
  lolAria: 'Laut gelacht', funnyAria: 'Lustig', notAria: 'Nicht lustig', skippedAria: 'Nicht verstanden',
  againLol: '😂 Darüber hast du schon gelacht', againRetry: '🤔 Zweiter Versuch',
  nothing: 'Noch nichts hier.', more: 'Mehr zeigen', back: 'Zurück',
  language: 'Witze und Sprache',
  content: 'Inhalt',
  kinds: 'Arten von Witzen', kindsIntro: 'Arten von Witzen weglassen (optional)', kindsAll: 'Alle zurückholen',
  kindsHint: 'Tippe auf einen Stil oder ein Thema, um es wegzulassen: Ein Witz mit etwas Durchgestrichenem kommt nie.',
  edge: [['Jugendfrei', 'nur familientauglich'], ['Erwachsen', 'Anzügliches, schwarzer Humor'], ['Alles', 'explizit und Schockhumor']],
  nJokes: (n) => `${n} Witze`,
  picking: 'Auswahl der Witze',
  explore: 'Meinen Humor lernen', exploreText: 'probiert gezielt die Arten von Witzen, die du am wenigsten bewertet hast',
  best: 'Bring mich einfach zum Lachen', bestText: 'die Witze, die dir am wahrscheinlichsten gefallen',
  look: 'Aussehen', theme: 'Farbschema',
  themeGroups: { light: 'Hell', dark: 'Dunkel', original: 'Bisherige' },
  themes: {
    bubblegum: 'Kaugummi', pinklemonade: 'Pinke Limo', sky: 'Himmel', lagoon: 'Lagune', coral: 'Koralle', grape: 'Traubenbrause',
    cottoncandy: 'Zuckerwatte', comic: 'Comic', tangerine: 'Mandarine', confetti: 'Konfetti',
    midnight: 'Mitternacht', neon: 'Neon', velvet: 'Samt', arcade: 'Spielhalle', lateshow: 'Late Show', deepsea: 'Tiefsee',
    synthwave: 'Synthwave', spotlight: 'Rampenlicht', lava: 'Lavalampe', graphite: 'Graphit',
    friendly: 'Freundlich', auto: 'Automatisch', light: 'Creme', dark: 'Kakao', black: 'Schwarz',
  },
  hints: 'Gestenhinweise auf den ersten Karten', haptics: 'Vibration beim Wischen', where: '(falls unterstützt)',
  install: 'Installieren',
  installTitle: 'Badum auf den Home-Bildschirm',
  installWhy: 'Als App öffnet es im Vollbild, ohne den Browser drumherum, und deine Bewertungen bleiben sicher auf dem Handy.',
  installSkip: 'Im Browser weiter', installNow: 'Badum installieren', installDone: 'Installiert: Öffne Badum vom Home-Bildschirm.',
  installSteps: {
    ios: ['Tippe in der Leiste von Safari auf <b>Teilen</b> {share} (unter iOS 26 zuerst auf <b>•••</b>).', 'Scrolle nach unten und tippe auf <b>Zum Home-Bildschirm</b>.',
      'Lass <b>Als Web-App öffnen</b> an und tippe auf <b>Hinzufügen</b>.', 'Öffne Badum vom Home-Bildschirm.'],
    android: ['Tippe in Chrome auf das Menü <b>⋮</b>.', 'Tippe auf <b>Zum Startbildschirm hinzufügen</b> oder <b>App installieren</b>.',
      'Tippe auf <b>Installieren</b> und öffne Badum dann vom Startbildschirm.'],
    desktop: ['Klicke rechts in der Adressleiste auf das Installieren-Symbol oder öffne das Menü <b>⋮</b>.', 'Wähle <b>Badum installieren</b>.'],
    'mac-safari': ['Wähle in der Menüleiste <b>Ablage › Zum Dock hinzufügen</b>.', 'Klicke auf <b>Hinzufügen</b>.'],
    other: ['Dieser Browser kann keine Web-Apps installieren. Öffne die Seite dafür in Safari, Chrome oder Edge.'],
  },
  data: 'Deine Daten', dataNote: 'Bewertungen bleiben auf diesem Gerät. Mit einer Sicherung nimmst du sie auf ein anderes mit.',
  backup: 'Sicherung speichern', restore: 'Sicherung wiederherstellen', restored: (n) => `${n} ${n === 1 ? 'Bewertung' : 'Bewertungen'} wiederhergestellt`,
  resetQ: (n) => (n === 1 ? 'Deine 1 Bewertung löschen und von vorn anfangen?' : `Alle ${n} Bewertungen löschen und von vorn anfangen?`), resetYes: 'Alles löschen', cancel: 'Abbrechen',
  reset: 'Von vorn anfangen', resetDone: 'Alles wurde zurückgesetzt',
  about: 'Über',
  credits: 'Zeigen, von wem jeder Witz ist', creditsHint: 'unter der Karte',
  creditBy: (by, from, year, ref) => [by, ref ? `${from} ${ref}` : from].filter(Boolean).join(' · ') + (year && !ref ? ` (${year})` : ''),
  packs: 'Witzpakete',
  packsNote: (n) => `${n.toLocaleString('de')} Witze sind eingebaut. Mit einem Paket kommen mehr dazu: Seine Witze bleiben auf diesem Gerät, für deinen eigenen Gebrauch.`,
  packsOffered: 'Hier verfügbar',
  packAdd: 'Hinzufügen', packUpdate: 'Aktualisieren', packRemove: 'Entfernen', packFromFile: 'Paket aus einer Datei hinzufügen', packLink: 'Link zu einem Paket (…json)',
  packAdded: (name, n) => `${name} hinzugefügt: ${n.toLocaleString('de')} Witze`,
  packUpdated: (name) => `${name} ist aktuell`, packRemoved: (name) => `${name} entfernt`,
  packUnreachable: 'Der Link ließ sich nicht laden.', packInvalid: 'Das ist kein Badum-Witzpaket.',
  appLicence: 'Badum © 2026 Max Hohenegger, unter der PolyForm Noncommercial License 1.0.0. Gebaut mit Svelte und Workbox (MIT-Lizenz).',
  aboutText: (n, c) => `${n} Witze aus ${c} Sammlungen, nach Stil und Thema sortiert und mit einer ersten Qualitätsschätzung versehen. Die Witze gehören ihren Urheberinnen und Urhebern; die Sammlungen:`,
  poolVersion: 'Stand',
  loadError: (s) => `Die Witze konnten nicht geladen werden (${s})`,
  wentWrong: 'Etwas ist schiefgegangen', reload: 'Neu laden',
  notBackup: 'Das ist keine Badum-Sicherung.',
  styleLabels: {
    pun: 'Wortwitze', dad: 'Flachwitze', oneliner: 'Einzeiler', dark: 'Schwarzer Humor', dry: 'Trockener Humor', anti: 'Antiwitze',
    absurd: 'Absurdes', observational: 'Alltagsbeobachtungen', story: 'Geschichten', clever: 'Clevere Wendungen', nerdy: 'Nerdiges',
    formula: 'Klassische Formate', dirty: 'Schlüpfriges', insult: 'Sticheleien',
  },
  topicLabels: {
    animals: 'Tiere', work: 'Arbeit', family: 'Familie', relationships: 'Beziehungen', food: 'Essen', tech: 'Technik', science: 'Wissenschaft',
    medicine: 'Medizin', law: 'Recht', religion: 'Religion', politics: 'Politik', sports: 'Sport', school: 'Schule', drinking: 'Alkohol',
    death: 'Tod', aging: 'Alter', money: 'Geld', arts: 'Kunst und Promis', history: 'Geschichte', holidays: 'Feiertage', travel: 'Reisen',
    language: 'Sprache', military: 'Militär', nationalities: 'Länder und Regionen', body: 'Körper',
  },
  summaryFew: 'Wisch noch ein paar Witze, dann zeigt sich hier dein Humor.',
  // German nouns keep their capitals, and lists stay in the nominative after a colon-like lead-in
  summary(loves, topics, hates) {
    const s: string[] = [];
    if (loves.length) s.push(`Zum Lachen bringen dich vor allem ${list(loves, 'und')}.`);
    if (topics.length) s.push(`${loves.length ? 'Am liebsten' : 'Du magst Witze'} über ${list(topics, 'und')}.`);
    if (hates.length) s.push(`Weniger dein Ding: ${list(hates, 'und')}.`);
    return s.join(' ') || 'Dein Humor ist noch offen: Bisher sticht nichts heraus.';
  },
};

const DICTS: Record<Lang, Dict> = { en, de };

export const t = (): Dict => DICTS[currentLang()] ?? en;
/** the dictionary of a given language (for the profile tests) */
export const dict = (lang: Lang): Dict => DICTS[lang];
