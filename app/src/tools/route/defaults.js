// What a new compass route starts with, until the organisers change it.
// The editor and the phone game both start from here.

export const blankLeg = () => ({
  from: "", to: "", mode: "coords", fromCoord: "", toCoord: "", bearing: "", distance: "", notes: "", hidden: [], clues: {},
});

const SAMPLES = {
  he: {
    names: ["החניון", "סלע הצב", "עץ השיטה", "המטמון"],
    notes: ["הולכים לאורך השביל המסומן בכחול.", "עוברים בין שני סלעים גדולים.", "מחפשים ערימת אבנים."],
    clue: "הספרה הראשונה בקוד המנעול בתחנה 2",
    clue2: "מספר העצים ליד התחנה",
  },
  en: {
    names: ["Car park", "Turtle rock", "Acacia tree", "The cache"],
    notes: ["Follow the blue-marked trail.", "Pass between two big boulders.", "Look for a cairn."],
    clue: "first digit of station 2's lock code",
    clue2: "number of trees by the station",
  },
  es: {
    names: ["Aparcamiento", "Roca tortuga", "La acacia", "El tesoro"],
    notes: ["Seguid el sendero marcado en azul.", "Pasad entre dos rocas grandes.", "Buscad un montón de piedras."],
    clue: "primera cifra del código del candado de la estación 2",
    clue2: "número de árboles junto a la estación",
  },
};

export const routeDefaults = (lang) => {
  const d = SAMPLES[lang] || SAMPLES.he;
  return {
    legs: [
      { ...blankLeg(), from: d.names[0], to: d.names[1], fromCoord: "29.78700, 34.99020", toCoord: "29.78812, 34.98935", notes: d.notes[0] },
      { ...blankLeg(), to: d.names[2], toCoord: "29.78890, 34.99110", notes: d.notes[1], hidden: [4, 11], clues: { 4: d.clue, 11: d.clue2 } },
      { ...blankLeg(), to: d.names[3], mode: "manual", bearing: "200", distance: "60", notes: d.notes[2] },
    ],
    title: "",
    coordFormat: "dd",
    stepCm: 70,
    declination: 4.5,
    bearingKind: "magnetic",
    showRose: true,
    showBearing: true,
    showDistance: true,
    showSteps: true,
    showCoords: true,
    chain: true,
    showPacing: true,
    paper: "A6",
    answerKey: true,
    phone: false,
  };
};
