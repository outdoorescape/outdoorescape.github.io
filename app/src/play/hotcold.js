// "Hot and cold" at a GPS station: how near the players are, as a
// temperature, and whether the last steps took them nearer. It never shows
// a map, a direction or a distance in metres.
import { distance } from "../locks/geo.js";

export const HEATS = ["here", "boiling", "hot", "warm", "cool", "cold"];

/** The temperature `metres` away from a place reached within `r` metres. */
export function heat(metres, r = 25) {
  if (metres <= r) return "here";
  if (metres <= Math.max(2 * r, 40)) return "boiling";
  if (metres <= 100) return "hot";
  if (metres <= 250) return "warm";
  if (metres <= 600) return "cool";
  return "cold";
}

/** Nearer or further than before; small changes (GPS jitter) say nothing. */
export function trend(before, now, step = 5) {
  if (before == null || now == null) return "";
  if (now <= before - step) return "warmer";
  if (now >= before + step) return "colder";
  return "";
}

/** One reading: { metres, heat } for a position and the station's hot-and-cold place. */
export function reading({ lat, lon }, hc) {
  const metres = distance({ lat, lon }, { lat: hc.la, lon: hc.lo });
  return { metres, heat: heat(metres, hc.r) };
}
