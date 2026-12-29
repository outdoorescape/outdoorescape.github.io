// What to buy or bring for a game, besides the printed pages: each station's
// tool says what it needs (scissors, a transparency, red cellophane, the
// book...), its settings fill in the details (which book, how thick a stick),
// and the locks need something to lock. The same need from several stations
// is one line, with its stations.

// Each tool's needs: an item id, or a function of the station's settings that
// gives [id, params] (or nothing, when that station needs none).
const NEEDS = {
  grille: ["knife"],
  scytale: [(s) => (s.rodTemplate === false ? ["stick", { d: s.rodD || 30 }] : ["tape"])],
  wheel: ["scissors", "pin"],
  // Through the phone's camera, the phone is the red filter.
  "red-filter": [(s) => (s.phone ? ["camera"] : ["cellophane"]), "colour"],
  "camera-grille": ["camera"],
  overlay: ["transparency"],
  // Played on the screen, the strip slides there: nothing to cut.
  slider: [(s) => (s.phone ? null : ["scissors"])],
  // Pieces cut from the page, unless a wooden set is used or it plays on the screen.
  pentomino: [(s) => (s.cutout !== false && !s.phone ? ["scissors"] : null)],
  tangram: [(s) => (s.cutout !== false && !s.phone ? ["scissors"] : null)],
  jigsaw: ["scissors"],
  // A tag for each piece, read with the phone; or cards to cut out and hide.
  "tag-hunt": [(s) => (s.phone !== false ? ["nfcTags", { n: Array.from(String(s.code ?? "4721").replace(/\s+/g, "")).length || 1 }] : s.cards !== false ? ["scissors"] : null)],
  "book-cipher": [(s) => (s.source && s.source !== "print" ? ["book", { name: s.bookTitle || "" }] : null)],
  route: ["compass"],
  cube: ["scissors", "tape"],
  "trick-text": [(s) => (s.mode === "mirror" ? ["mirror"] : null)],
  // The book, map or brochure the questions are about, when there is one.
  guidebook: [(s) => (String(s.book || "").trim() ? ["source", { name: String(s.book).trim() }] : null)],
};

const PHYSICAL = new Set(["digits", "letters", "directions", "keypad", "key"]);
const lockOf = (st) => st.lockType || (parseInt(st.lockDigits, 10) ? "digits" : "none");

const WORDS = {
  he: {
    knife: () => "סכין יפנית ומשטח חיתוך (לחלונות)",
    scissors: () => "מספריים",
    tape: () => "סלוטייפ או דבק",
    pin: () => "סיכה מתפצלת (לחיבור העיגולים)",
    stick: ({ d }) => `מקל, צינור או בקבוק בקוטר ${d} מ"מ`,
    cellophane: () => "צלופן אדום (או קופסת פלסטיק אדומה שקופה)",
    colour: () => "מדפסת צבעונית",
    transparency: () => "שקפים להדפסה, שמתאימים למדפסת",
    book: ({ name }) => (name ? `הספר: ${name}` : "הספר שהחידה מבוססת עליו"),
    source: ({ name }) => `${name} (השאלות מתבססות עליו)`,
    compass: () => "מצפן",
    mirror: () => "מראה קטנה",
    boxes: ({ n }) => (n === 1 ? "קופסה או פאוץ' שאפשר לנעול" : `${n} קופסאות או פאוצ'ים שאפשר לנעול`),
    phone: () => "טלפון טעון עם המשחק פתוח (לתחנות של מיקום ומצפן)",
    nfcTags: ({ n }) => `${n} תגי NFC (מדבקות NTAG213/215; עמידים למים לחוץ)`,
    camera: () => "טלפון עם מצלמה והמשחק פתוח (מסתכלים דרכו על הכרזה)",
    cover: () => "למינציה או שקיות ניילון לכרטיסים (משחק בחוץ)",
    stations: (list) => `תחנה ${list}`,
  },
  en: {
    knife: () => "A craft knife and a cutting mat (for the windows)",
    scissors: () => "Scissors",
    tape: () => "Sticky tape or glue",
    pin: () => "A split pin (to join the discs)",
    stick: ({ d }) => `A stick, pipe or bottle ${d} mm across`,
    cellophane: () => "Red cellophane (or a see-through red plastic box)",
    colour: () => "A colour printer",
    transparency: () => "Transparencies that suit your printer",
    book: ({ name }) => (name ? `The book: ${name}` : "The book the puzzle is built on"),
    source: ({ name }) => `${name} (the questions are about it)`,
    compass: () => "A compass",
    mirror: () => "A small mirror",
    boxes: ({ n }) => (n === 1 ? "A box or pouch that can be locked" : `${n} boxes or pouches that can be locked`),
    phone: () => "A charged phone with the game open (for the place and compass stations)",
    nfcTags: ({ n }) => `${n} NFC tags (NTAG213/215 stickers; waterproof ones outdoors)`,
    camera: () => "A phone with a camera and the game open (to look at the poster through)",
    cover: () => "Laminating or plastic sleeves for the cards (an outdoor game)",
    stations: (list) => `station ${list}`,
  },
  es: {
    knife: () => "Un cúter y una base de corte (para las ventanas)",
    scissors: () => "Tijeras",
    tape: () => "Celo o pegamento",
    pin: () => "Un encuadernador (para unir los discos)",
    stick: ({ d }) => `Un palo, tubo o botella de ${d} mm de diámetro`,
    cellophane: () => "Celofán rojo (o una caja de plástico rojo transparente)",
    colour: () => "Una impresora a color",
    transparency: () => "Acetatos que sirvan para tu impresora",
    book: ({ name }) => (name ? `El libro: ${name}` : "El libro en que se basa el acertijo"),
    source: ({ name }) => `${name} (las preguntas tratan de esto)`,
    compass: () => "Una brújula",
    mirror: () => "Un espejo pequeño",
    boxes: ({ n }) => (n === 1 ? "Una caja o bolsa que se pueda cerrar con candado" : `${n} cajas o bolsas que se puedan cerrar con candado`),
    phone: () => "Un móvil cargado con el juego abierto (para las estaciones de ubicación y brújula)",
    nfcTags: ({ n }) => `${n} etiquetas NFC (pegatinas NTAG213/215; resistentes al agua para exteriores)`,
    camera: () => "Un móvil con cámara y el juego abierto (para mirar el cartel a través de él)",
    cover: () => "Plastificadora o fundas de plástico para las tarjetas (juego al aire libre)",
    stations: (list) => `estación ${list}`,
  },
};

/**
 * The list: [{ id, params, stations: [n…] }] in the order first needed.
 * settingsOf(station) gives the station's tool settings (the studio keeps them
 * apart from the event); without it, details from settings are left out.
 */
export function shoppingList(event, settingsOf = () => ({})) {
  const items = [];
  const add = (id, params, n) => {
    const key = `${id}|${JSON.stringify(params || {})}`;
    const found = items.find((x) => x.key === key);
    if (found) {
      if (n && !found.stations.includes(n)) found.stations.push(n);
    } else items.push({ key, id, params: params || {}, stations: n ? [n] : [] });
  };
  const stations = event.stations || [];
  stations.forEach((st, i) => {
    let settings = {};
    try {
      settings = settingsOf(st) || {};
    } catch {
      // unreadable settings: the plain needs only
    }
    for (const need of NEEDS[st.type] || []) {
      const got = typeof need === "function" ? need(settings) : [need];
      if (got) add(got[0], got[1], i + 1);
    }
  });
  // Something to lock with each lock (a key lock may close a chest: still one).
  const locked = stations.map((st, i) => (PHYSICAL.has(lockOf(st)) ? i + 1 : 0)).filter(Boolean);
  if (locked.length) items.push({ key: "boxes", id: "boxes", params: { n: locked.length }, stations: [] });
  const phone = stations.map((st, i) => (["gps", "compass"].includes(lockOf(st)) ? i + 1 : 0)).filter(Boolean);
  if (phone.length) items.push({ key: "phone", id: "phone", params: {}, stations: phone });
  if (event.page?.where === "outdoor" && stations.length) items.push({ key: "cover", id: "cover", params: {}, stations: [] });
  return items.map(({ key, ...x }) => x);
}

/** One line of the list, in the game's language. */
export function shoppingText(item, lang = "he") {
  const w = WORDS[lang] || WORDS.en;
  const text = w[item.id](item.params);
  return item.stations.length ? `${text} · ${w.stations(item.stations.join(", "))}` : text;
}
