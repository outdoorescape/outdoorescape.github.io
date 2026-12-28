// Mate in one: a small chess engine that knows the rules well enough to find
// every mating move in a position, and a generator of positions with exactly
// one mate, ending on the rank (1–8) or file (a–h) the puzzle needs.
//
// Squares are 0–63 from a8 (0) to h1 (63), the way a board is drawn: row 0 is
// rank 8. Pieces are FEN letters, white upper case. Castling and en passant
// are left out: a puzzle position says nothing about earlier moves, so the
// solver never counts on them (and the sheet says so).
import { mulberry32 } from "../lettermaze/maze.js";

export const FILES = "abcdefgh";
const WHITE = /[KQRBNP]/;

const row = (sq) => sq >> 3;
const col = (sq) => sq & 7;
export const squareName = (sq) => FILES[col(sq)] + (8 - row(sq));
export const rankOf = (sq) => 8 - row(sq);
export const fileOf = (sq) => FILES[col(sq)];
export function squareAt(name) {
  const m = /^([a-h])([1-8])$/.exec(String(name).trim().toLowerCase());
  return m ? (8 - Number(m[2])) * 8 + FILES.indexOf(m[1]) : -1;
}

const isWhite = (p) => !!p && WHITE.test(p);
const own = (p, white) => !!p && isWhite(p) === white;

const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ROOK = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

function step(sq, dr, dc) {
  const r = row(sq) + dr;
  const c = col(sq) + dc;
  return r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1;
}

/** Board and side to move from a FEN (only the first two fields matter). */
export function parseFen(fen) {
  const [place = "", turn = "w"] = String(fen).trim().split(/\s+/);
  const ranks = place.split("/");
  if (ranks.length !== 8) return null;
  const board = new Array(64).fill("");
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of ranks[r]) {
      if (/[1-8]/.test(ch)) c += Number(ch);
      else if (/[KQRBNPkqrbnp]/.test(ch)) {
        if (c > 7) return null;
        board[r * 8 + c] = ch;
        c++;
      } else return null;
    }
    if (c !== 8) return null;
  }
  if (turn !== "w" && turn !== "b") return null;
  return { board, white: turn === "w" };
}

export function toFen(board, white = true) {
  const ranks = [];
  for (let r = 0; r < 8; r++) {
    let s = "";
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r * 8 + c];
      if (!p) empty++;
      else {
        if (empty) s += empty;
        empty = 0;
        s += p;
      }
    }
    if (empty) s += empty;
    ranks.push(s);
  }
  return `${ranks.join("/")} ${white ? "w" : "b"}`;
}

/** Is square `sq` attacked by the side `byWhite`? */
export function attacked(board, sq, byWhite) {
  const is = (s, letters) => s >= 0 && board[s] && own(board[s], byWhite) && letters.includes(board[s].toUpperCase());
  for (const [dr, dc] of KNIGHT) if (is(step(sq, dr, dc), "N")) return true;
  for (const [dr, dc] of KING) if (is(step(sq, dr, dc), "K")) return true;
  // A white pawn attacks upwards (towards row 0), so it sits one row below.
  const pr = byWhite ? 1 : -1;
  if (is(step(sq, pr, -1), "P") || is(step(sq, pr, 1), "P")) return true;
  for (const [dirs, letters] of [[ROOK, "RQ"], [BISHOP, "BQ"]]) {
    for (const [dr, dc] of dirs) {
      let s = step(sq, dr, dc);
      while (s >= 0) {
        if (board[s]) {
          if (is(s, letters)) return true;
          break;
        }
        s = step(s, dr, dc);
      }
    }
  }
  return false;
}

const kingOf = (board, white) => board.indexOf(white ? "K" : "k");
export const inCheck = (board, white) => {
  const k = kingOf(board, white);
  return k >= 0 && attacked(board, k, !white);
};

/** Moves that follow how the pieces move, before asking about one's own king. */
function pseudoMoves(board, white) {
  const moves = [];
  for (let from = 0; from < 64; from++) {
    const p = board[from];
    if (!own(p, white)) continue;
    const kind = p.toUpperCase();
    const add = (to) => moves.push({ from, to, piece: kind, capture: board[to] || "" });
    if (kind === "P") {
      const dir = white ? -1 : 1;
      const last = white ? 0 : 7;
      const startRow = white ? 6 : 1;
      const push = (to, capture) => {
        if (row(to) === last) for (const promo of "QRBN") moves.push({ from, to, piece: "P", capture, promo });
        else moves.push({ from, to, piece: "P", capture });
      };
      const one = step(from, dir, 0);
      if (one >= 0 && !board[one]) {
        push(one, "");
        const two = step(from, 2 * dir, 0);
        if (row(from) === startRow && !board[two]) push(two, "");
      }
      for (const dc of [-1, 1]) {
        const to = step(from, dir, dc);
        if (to >= 0 && board[to] && !own(board[to], white)) push(to, board[to]);
      }
    } else if (kind === "N" || kind === "K") {
      for (const [dr, dc] of kind === "N" ? KNIGHT : KING) {
        const to = step(from, dr, dc);
        if (to >= 0 && !own(board[to], white)) add(to);
      }
    } else {
      const dirs = kind === "R" ? ROOK : kind === "B" ? BISHOP : [...ROOK, ...BISHOP];
      for (const [dr, dc] of dirs) {
        let to = step(from, dr, dc);
        while (to >= 0) {
          if (own(board[to], white)) break;
          add(to);
          if (board[to]) break;
          to = step(to, dr, dc);
        }
      }
    }
  }
  return moves;
}

export function play(board, m) {
  const next = board.slice();
  next[m.to] = m.promo ? (isWhite(board[m.from]) ? m.promo : m.promo.toLowerCase()) : board[m.from];
  next[m.from] = "";
  return next;
}

/** Legal moves for the side to move. */
export function legalMoves(board, white) {
  return pseudoMoves(board, white).filter((m) => !inCheck(play(board, m), white));
}

/** Does the move give mate? (The other side is in check and has no legal move.) */
export function isMate(board, white) {
  return inCheck(board, white) && legalMoves(board, white).length === 0;
}

/** Short algebraic notation, with "x" for captures and "+"/"#". */
export function san(board, m, all) {
  const after = play(board, m);
  const white = isWhite(board[m.from]);
  const mark = isMate(after, !white) ? "#" : inCheck(after, !white) ? "+" : "";
  if (m.piece === "P") {
    const base = m.capture ? `${fileOf(m.from)}x${squareName(m.to)}` : squareName(m.to);
    return base + (m.promo ? `=${m.promo}` : "") + mark;
  }
  // Another piece of the same kind that can reach the same square needs its file or rank.
  const rivals = (all || legalMoves(board, white)).filter((o) => o.piece === m.piece && o.to === m.to && o.from !== m.from);
  let which = "";
  if (rivals.length) {
    if (!rivals.some((o) => col(o.from) === col(m.from))) which = fileOf(m.from);
    else if (!rivals.some((o) => row(o.from) === row(m.from))) which = String(rankOf(m.from));
    else which = squareName(m.from);
  }
  return m.piece + which + (m.capture ? "x" : "") + squareName(m.to) + mark;
}

// Piece letters in a language's notation. English is the engine's own (FEN);
// Spanish: rey, dama, torre, alfil, caballo, peón. Hebrew sheets keep English.
const PIECE_LETTERS = { es: { K: "R", Q: "D", R: "T", B: "A", N: "C", P: "P" } };

/** A move in short algebraic notation, its piece letters in a language's own ("Qh7#" → "Dh7#" in Spanish). */
export function sanIn(text, lang) {
  const map = PIECE_LETTERS[lang];
  return map ? String(text).replace(/[KQRBNP]/g, (p) => map[p]) : String(text);
}

/** What is wrong with a position as a puzzle, as problem codes. */
export function positionProblems(board, white) {
  const out = [];
  const count = (p) => board.filter((x) => x === p).length;
  if (count("K") !== 1 || count("k") !== 1) out.push("ch-kings");
  else {
    const a = kingOf(board, true);
    const b = kingOf(board, false);
    if (Math.abs(row(a) - row(b)) <= 1 && Math.abs(col(a) - col(b)) <= 1) out.push("ch-kings-touch");
    if (inCheck(board, !white)) out.push("ch-wrong-check");
  }
  board.forEach((p, sq) => {
    if (p && p.toUpperCase() === "P" && (row(sq) === 0 || row(sq) === 7)) out.push("ch-pawn-edge");
  });
  return [...new Set(out)];
}

/**
 * Rules the solver leaves out but players might count on: castling (the white
 * king and a rook still on their first squares) and en passant (a white and a
 * black pawn side by side on the fifth rank). Warnings, as problem codes.
 */
export function ruleWarnings(board) {
  const out = [];
  if (board[60] === "K" && (board[56] === "R" || board[63] === "R")) out.push("ch-castle");
  for (let sq = 24; sq < 32; sq++) {
    if (board[sq] !== "P") continue;
    if ((col(sq) > 0 && board[sq - 1] === "p") || (col(sq) < 7 && board[sq + 1] === "p")) {
      out.push("ch-en-passant");
      break;
    }
  }
  return out;
}

/**
 * Everything about a position: its problems, every legal move, the mating
 * moves (with their notation and target square), and the checking moves.
 */
export function analyse(fen) {
  const pos = parseFen(fen);
  if (!pos) return { problems: ["ch-bad-fen"], warnings: [], mates: [], checks: [], moves: [] };
  const { board, white } = pos;
  const problems = positionProblems(board, white);
  if (problems.length) return { problems, warnings: [], board, white, mates: [], checks: [], moves: [] };
  const warnings = ruleWarnings(board);
  const moves = legalMoves(board, white);
  const mates = [];
  const checks = [];
  for (const m of moves) {
    const after = play(board, m);
    if (!inCheck(after, !white)) continue;
    const info = { ...m, san: san(board, m, moves), square: squareName(m.to), rank: rankOf(m.to), file: fileOf(m.to) };
    checks.push(info);
    if (legalMoves(after, !white).length === 0) mates.push(info);
  }
  return { problems, warnings, board, white, moves, mates, checks };
}

/** The answer a mating move gives: its rank (1–8), its file (a–h) or the square. */
export const answerOf = (mate, by) => (by === "file" ? mate.file : by === "square" ? mate.square : String(mate.rank));

/** Different mates that give the same answer don't make the puzzle ambiguous. */
export function answersOf(mates, by) {
  return [...new Set(mates.map((m) => answerOf(m, by)))];
}

// ---------------------------------------------------------------------------
// Generating puzzles

const LEVELS = {
  // pieces beside the kings, and how many checks (besides the mate) to tempt with
  easy: { white: [1, 2], black: [1, 2], checks: [1, 3] },
  medium: { white: [2, 3], black: [2, 3], checks: [2, 5] },
  hard: { white: [3, 4], black: [2, 4], checks: [3, 99] },
};
export const LEVEL_NAMES = Object.keys(LEVELS);

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const between = (rng, [a, b]) => a + Math.floor(rng() * (b - a + 1));

/** One random attempt: a black king boxed in near an edge, and white attackers. */
function randomPosition(rng, level) {
  const L = LEVELS[level] || LEVELS.medium;
  const board = new Array(64).fill("");
  const free = (sq) => sq >= 0 && !board[sq];
  // The black king near an edge or corner, where mates live.
  const edgeRow = rng() < 0.75 ? pick(rng, [0, 0, 0, 1, 2]) : between(rng, [0, 7]);
  const bk = edgeRow * 8 + between(rng, [0, 7]);
  board[bk] = "k";
  // Its own pawns in front of it, and maybe another black piece.
  const nb = between(rng, L.black);
  for (let i = 0; i < nb * 4 && board.filter((p) => p && !isWhite(p)).length < nb + 1; i++) {
    const near = rng() < 0.7;
    const sq = near ? step(bk, between(rng, [1, 2]), between(rng, [-1, 1])) : Math.floor(rng() * 64);
    if (!free(sq)) continue;
    const p = near || rng() < 0.6 ? "p" : pick(rng, "rbnq");
    if (p === "p" && (row(sq) === 0 || row(sq) === 7)) continue;
    board[sq] = p;
  }
  // The white king somewhere not touching the black one.
  for (let i = 0; i < 50; i++) {
    const sq = Math.floor(rng() * 64);
    if (free(sq) && (Math.abs(row(sq) - row(bk)) > 1 || Math.abs(col(sq) - col(bk)) > 1)) {
      board[sq] = "K";
      break;
    }
  }
  if (board.indexOf("K") < 0) return null;
  const nw = between(rng, L.white);
  for (let i = 0, put = 0; i < nw * 6 && put < nw; i++) {
    const sq = Math.floor(rng() * 64);
    if (!free(sq)) continue;
    const p = pick(rng, "QRRBNNPP");
    if (p === "P" && (row(sq) === 0 || row(sq) === 7)) continue;
    board[sq] = p;
    put++;
  }
  return board;
}

/** Turn the board around left to right: the ranks stay, the files mirror. */
const mirror = (board) => board.map((_, sq) => board[row(sq) * 8 + (7 - col(sq))]);

/**
 * A position, white to move, with exactly one answer: every mating move gives
 * the wanted rank (or file). Returns { fen, mate, checks } or null.
 */
export function generateMate({ want, by = "rank", level = "medium", seed = 1, budget = 60000 } = {}) {
  const rng = mulberry32(seed * 7919 + String(want).charCodeAt(0));
  const L = LEVELS[level] || LEVELS.medium;
  for (let i = 0; i < budget; i++) {
    let board = randomPosition(rng, level);
    if (!board) continue;
    // For a file answer, a mirrored board doubles the chances.
    for (const b of by === "file" ? [board, mirror(board)] : [board]) {
      if (positionProblems(b, true).length || ruleWarnings(b).length) continue;
      const fen = toFen(b, true);
      const a = analyse(fen);
      if (a.mates.length !== 1) continue;
      if (answerOf(a.mates[0], by) !== String(want)) continue;
      const extra = a.checks.length - 1;
      if (extra < L.checks[0] - 1 || extra > L.checks[1]) continue;
      return { fen, mate: a.mates[0], checks: a.checks.length, tries: i + 1 };
    }
    board = null;
  }
  return null;
}

/** The answer characters a code can be made of. */
export function codeChars(code, by) {
  const chars = [...String(code).toLowerCase().replace(/\s+/g, "")];
  const ok = by === "file" ? /^[a-h]$/ : /^[1-8]$/;
  return { chars, bad: chars.filter((c) => !ok.test(c)) };
}
