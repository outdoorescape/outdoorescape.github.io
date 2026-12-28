// What a new sun-compass card starts with, until the organisers change it.
// The editor and the phone game both start from here (the date is today's).

export const blankClue = () => ({ time: "10:00", mode: "bearing", bearing: "", fromCoord: "", toCoord: "", distance: "", notes: "" });

const NOTES = {
  he: ["עד העץ הבודד", "עד הסלע האדום", ""],
  en: ["to the lone tree", "to the red rock", ""],
  es: ["hasta el árbol solitario", "hasta la roca roja", ""],
};

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const sunDefaults = (lang) => {
  const date = today();
  const month = Number(date.slice(5, 7));
  const notes = NOTES[lang] || NOTES.he;
  return {
    place: "29.79, 34.99",
    date,
    utcOffset: month >= 4 && month <= 10 ? 3 : 2,
    stepCm: 70,
    clues: [
      { ...blankClue(), time: "09:30", bearing: "320", distance: "60", notes: notes[0] },
      { ...blankClue(), time: "10:00", bearing: "45", distance: "80", notes: notes[1] },
      { ...blankClue(), time: "10:30", bearing: "160", distance: "40", notes: notes[2] },
    ],
    title: "",
    showSteps: true,
    showMetres: false,
    showWindow: false,
    showPicture: true,
    paper: "A6",
    answerKey: true,
    phone: false,
  };
};
