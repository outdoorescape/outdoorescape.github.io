// The GPS lock: a station that opens when the phone is at a place.
// The map is cut into a fixed grid of small squares. The station's box
// accepts every square that touches the circle around the place, and the
// phone tries the square it stands in (and those its GPS error reaches).
// The published game holds only the grid's size, never the place.

const M_PER_DEG = 111320;
export const RADII = [5, 15, 25, 40, 60, 100]; // metres
export const DEFAULT_RADIUS = 25;

/** "31.7767, 35.2345", "31.7767 35.2345" or a maps link: { lat, lon }, or null. */
export function parseLatLon(text) {
  const s = String(text ?? "");
  // Links: …@31.77,35.23,… (Google Maps), ?q=31.77,35.23, mlat=…&mlon=… (OpenStreetMap).
  const osm = s.match(/mlat=(-?\d+(?:\.\d+)?)&mlon=(-?\d+(?:\.\d+)?)/);
  const pair = osm ? [osm[1], osm[2]] : s.match(/(-?\d{1,3}\.\d+)\s*[,\s]\s*(-?\d{1,3}\.\d+)/)?.slice(1);
  if (!pair) return null;
  const lat = parseFloat(pair[0]);
  const lon = parseFloat(pair[1]);
  if (!(Math.abs(lat) <= 85 && Math.abs(lon) <= 180)) return null;
  return { lat, lon };
}

export const formatLatLon = (p) => (p ? `${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}` : "");

/**
 * The grid for a place and radius: squares of about half the radius.
 * { a, o }: a square's height and width in degrees (rounded, so the phone
 * computes exactly the same squares).
 */
export function gridFor({ lat, r }) {
  const side = Math.max(5, r / 2);
  const a = +(side / M_PER_DEG).toFixed(9);
  const o = +(side / (M_PER_DEG * Math.cos((lat * Math.PI) / 180))).toFixed(9);
  return { a, o };
}

const key = (i, j) => `@${i}:${j}`;

/** The square a point is in. */
export const cellOf = ({ lat, lon }, { a, o }) => [Math.floor(lat / a), Math.floor(lon / o)];

/** Distance in metres from a point to the nearest point of square (i, j). */
function distToCell({ lat, lon }, [i, j], { a, o }) {
  const cy = Math.min(Math.max(lat, i * a), (i + 1) * a);
  const cx = Math.min(Math.max(lon, j * o), (j + 1) * o);
  const dy = (lat - cy) * M_PER_DEG;
  const dx = (lon - cx) * M_PER_DEG * Math.cos((lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

/** The secrets a GPS station accepts: every square touching its circle. */
export function placeSecrets({ lat, lon, r }) {
  const grid = gridFor({ lat, r });
  const [ci, cj] = cellOf({ lat, lon }, grid);
  const reach = Math.ceil(r / (Math.max(5, r / 2))) + 1;
  const out = [];
  for (let i = ci - reach; i <= ci + reach; i++)
    for (let j = cj - reach; j <= cj + reach; j++) if (distToCell({ lat, lon }, [i, j], grid) <= r) out.push(key(i, j));
  return out;
}

/**
 * What the phone tries for a GPS fix: its square first, then the squares its
 * error (up to `slack` metres) reaches, nearest first, at most `max`.
 */
export function fixSecrets({ lat, lon, accuracy = 0 }, grid, { slack = 15, max = 9 } = {}) {
  const [ci, cj] = cellOf({ lat, lon }, grid);
  const reach = Math.min(accuracy, slack);
  const list = [];
  for (let i = ci - 2; i <= ci + 2; i++)
    for (let j = cj - 2; j <= cj + 2; j++) {
      const d = distToCell({ lat, lon }, [i, j], grid);
      if (d <= reach || (i === ci && j === cj)) list.push({ k: key(i, j), d });
    }
  return list.sort((x, y) => x.d - y.d).slice(0, max).map((x) => x.k);
}

/** The compass bearing from p to q, in degrees from north (0–360). */
export function bearing(p, q) {
  const dy = (q.lat - p.lat) * M_PER_DEG;
  const dx = (q.lon - p.lon) * M_PER_DEG * Math.cos((((p.lat + q.lat) / 2) * Math.PI) / 180);
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

/** Metres between two points (the studio's check, and hot and cold on the phone). */
export function distance(p, q) {
  const dy = (p.lat - q.lat) * M_PER_DEG;
  const dx = (p.lon - q.lon) * M_PER_DEG * Math.cos((((p.lat + q.lat) / 2) * Math.PI) / 180);
  return Math.hypot(dx, dy);
}
