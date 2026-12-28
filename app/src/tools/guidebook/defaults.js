// What a new guidebook card starts with, until the organisers change it.
// The editor and the phone game both start from here.

const SAMPLES = {
  he: {
    book: "מפת הפארק",
    questions: "2 | החיה שבסמל הפארק | עז\n3 | הצבע של השביל הקצר | ירוק\n5 | מה זורם ליד החניון | נחל",
    word: "עין",
    final: "מצאו במפה את המילה שגיליתם. כמה דקות הליכה ממנה לחניון?",
    message: "35",
  },
  en: {
    book: "the park map",
    questions: "2 | The bird on the park's emblem | Owl\n3 | The colour of the short trail | Amber\n5 | The animal on the trail markers | Kestrel",
    word: "OAK",
    final: "Find the word you got on the map. How many minutes' walk is it from the car park?",
    message: "35",
  },
  es: {
    book: "el mapa del parque",
    questions: "2 | El ave del escudo del parque | Paloma\n3 | El color del sendero corto | Amarillo\n5 | El árbol de las señales del sendero | Nogal",
    word: "PAN",
    final: "Buscad en el mapa la palabra que habéis descubierto. ¿Cuántos minutos se tarda a pie desde allí hasta el aparcamiento?",
    message: "35",
  },
};

export const guidebookDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  heading: "",
  mode: "first", // first: first letters spell a word | answers: the answers are the code
  outro: "",
  showBlanks: true,
  answerKey: true,
  phone: false,
  paper: "A5",
  landscape: true,
});
