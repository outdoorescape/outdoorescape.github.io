// NFC tags, for stations that open when the players touch a hidden tag.
//
// A tag holds one thing: the station's opening link (#open=…), the same as
// its QR card. Any phone that reads tags (iPhone XS and newer, most Android
// phones) opens that link with no app. Chrome on Android can also read the
// tag from inside the game page (Web NFC), so the game stays on screen and
// the station opens in place.

/** Whether this browser can read (and write) tags from a page. */
export const canNfc = () => typeof globalThis.NDEFReader === "function";

const dec = new TextDecoder();

/** The links in a tag's message (its url records, and text records that are links). */
export function linksOf(message) {
  const out = [];
  for (const r of message?.records || []) {
    if (!r?.data || (r.recordType !== "url" && r.recordType !== "absolute-url" && r.recordType !== "text")) continue;
    const view = r.data instanceof DataView ? r.data : new DataView(r.data.buffer || r.data);
    const text = dec.decode(view).trim();
    if (/^https?:\/\//i.test(text)) out.push(text);
  }
  return out;
}

/** The words in a tag's text records (not links). */
export function textsOf(message) {
  const out = [];
  for (const r of message?.records || []) {
    if (r?.recordType !== "text" || !r.data) continue;
    const view = r.data instanceof DataView ? r.data : new DataView(r.data.buffer || r.data);
    const text = dec.decode(view).trim();
    if (text && !/^https?:\/\//i.test(text)) out.push(text);
  }
  return out;
}

/**
 * The secret a tag that's already in place (one we didn't write, such as a
 * crag's tag at the foot of a route) opens a station with: its serial
 * number, which no one can change. Only Chrome on Android reads it.
 */
export const tagKey = (serial) => {
  const hex = String(serial || "").toLowerCase().replace(/[^0-9a-f]/g, "");
  return hex ? `tag:${hex}` : "";
};

/** A short name for a tag: what it holds, else its serial number. */
export function tagLabel({ links = [], texts = [], serial = "" }) {
  if (texts[0]) return texts[0].slice(0, 60);
  if (links[0]) return links[0].replace(/^https?:\/\/(www\.)?/i, "").slice(0, 60);
  return serial ? `#${String(serial).toUpperCase()}` : "";
}

/** The hash part of a link ("#open=…"), or "". */
export const hashOf = (link) => {
  const at = String(link || "").indexOf("#");
  return at < 0 ? "" : link.slice(at);
};

/**
 * Listen for tags until the signal aborts. Each tag read calls onLinks with
 * its links (an empty list for a tag with none), its serial number and its
 * text records; a tag a page can't read calls onUnreadable. Resolves once listening;
 * rejects if the person refuses, or the phone's NFC is off.
 */
export async function listenForTags(onLinks, signal, onUnreadable = () => {}) {
  const reader = new globalThis.NDEFReader();
  reader.addEventListener("reading", (e) => onLinks(linksOf(e.message), e.serialNumber || "", textsOf(e.message)));
  // A tag Chrome won't open to a page (not in the standard NDEF format: a
  // bank, bus or hotel card, say).
  reader.addEventListener("readingerror", () => onUnreadable());
  await reader.scan({ signal });
}

/** Write a link to the next tag held to the phone. */
export async function writeTag(link, signal) {
  const writer = new globalThis.NDEFReader();
  await writer.write({ records: [{ recordType: "url", data: link }] }, { overwrite: true, signal });
}

/** Read the next tag held to the phone: { links, texts, serial }. Rejects with "unreadable" for a tag a page can't read. */
export async function readTag(signal) {
  const ctl = new AbortController();
  signal?.addEventListener("abort", () => ctl.abort());
  return new Promise((resolve, reject) => {
    listenForTags(
      (links, serial, texts) => {
        ctl.abort();
        resolve({ links, texts, serial });
      },
      ctl.signal,
      () => {
        ctl.abort();
        reject(new Error("unreadable"));
      },
    ).catch(reject);
  });
}
