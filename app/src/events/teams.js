// Teams on different routes: the games of one group, and where every team's
// cards are hidden, place by place.

/** The games of a team group, in team order. */
export function teamGroup(events, group) {
  return events.filter((e) => e.team?.group === group).sort((a, b) => a.team.k - b.team.k);
}

/**
 * Each hiding place with what every team finds there, in the first team's
 * order (the cards handed out at the start come first):
 * [{ place, cards: [{ team, event, st, n } | null per team] }]
 * and the end of the game: { box: code } or { treasure: place }.
 */
export function hidingPlan(games) {
  if (!games.length) return { rows: [], end: null };
  const places = [];
  for (const st of games[0].stations) {
    const place = (st.location || "").trim();
    if (place && !places.includes(place)) places.push(place);
  }
  // A place only another team's route passes (an edited game): at the end.
  for (const g of games.slice(1))
    for (const st of g.stations) {
      const place = (st.location || "").trim();
      if (place && !places.includes(place)) places.push(place);
    }
  const rows = places.map((place) => ({
    place,
    cards: games.map((event) => {
      const i = event.stations.findIndex((st) => (st.location || "").trim() === place);
      return i < 0 ? null : { team: event.team, event, st: event.stations[i], n: i + 1 };
    }),
  }));
  const last = games[0].stations.at(-1);
  // An answer may also take the place's picture's name: "place|picture".
  const end = last?.code ? { box: last.code } : last?.answer ? { treasure: last.answer.split("|")[0] } : null;
  return { rows, end };
}
