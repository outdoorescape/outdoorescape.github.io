// What a new route map starts with, until the organisers change it.
// The editor and the phone game both start from here.

export const SAMPLES = {
  he: { title: "המסלול", note: "צאו מהעיגול, עברו בנקודות לפי הסדר, ובמקום של ה־✗ מחכה לכם התיבה." },
  en: { title: "The route", note: "Start at the ring, pass the points in order, and the box waits for you at the ✗." },
  es: { title: "La ruta", note: "Salid del círculo, pasad por los puntos en orden y en la ✗ os espera la caja." },
};

export const routeMapDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  points: [],
  lineStyle: "dashed",
  color: "red",
  smooth: false,
  numbers: true,
  startLabel: true,
  north: true,
  northAngle: 0,
  rows: 1,
  cols: 1,
  tabs: true,
  labels: "back",
  paper: "A4",
  landscape: false,
  answerKey: true,
  apart: false,
  phone: false,
  seed: 1,
});
