// What a new bulls and cows card starts with, until the organisers change it.
// The editor and the phone game both start from here.

export const bullsDefaults = () => ({
  message: "3704", // the code
  source: "made", // made: the studio picks the tries | own: the organiser's
  own: "",
  level: "medium",
  style: "words", // words | pegs
  cards: 1,
  heading: "",
  answerKey: true,
  phone: false,
  paper: "A6",
  landscape: true, // a short card, like the Timna ones
  seed: 1,
});
