// What a new logic grid starts with. The editor and the phone game both
// start from here, so a station nobody has opened yet is the same on both.

const SAMPLES = {
  he: {
    categories: `מטפסים: נועה, איתי, מאיה, עומר
מסלול: רכס הגמל, קיר השקיעה, סדק הנשר, גשר הסלע
צבע חבל: אדום, כחול, ירוק, צהוב
שעת יציאה: 7:00, 8:00, 9:00, 10:00`,
  },
  en: {
    categories: `Climber: Noa, Itai, Maya, Omer
Route: Camel Ridge, Sunset Wall, Eagle Crack, Rock Bridge
Rope colour: Red, Blue, Green, Yellow
Start time: 7:00, 8:00, 9:00, 10:00`,
  },
  es: {
    categories: `Escalador: Lucía, Mateo, Sofía, Diego
Ruta: Cresta del Cóndor, Pared del Ocaso, Grieta del Águila, Puente de Roca
Color de cuerda: Rojo, Azul, Verde, Amarillo
Hora de salida: 7:00, 8:00, 9:00, 10:00`,
  },
};

export const logicGridDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  ordered: 3,
  level: "medium",
  answer: "code",
  askItem: 0,
  askCat: 1,
  codeCat: 1,
  paper: "A4",
  instructions: true,
  answerKey: true,
  phone: false,
  seed: 1,
});
