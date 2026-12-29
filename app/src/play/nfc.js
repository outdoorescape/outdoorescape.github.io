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

/** The hash part of a link ("#open=…"), or "". */
export const hashOf = (link) => {
  const at = String(link || "").indexOf("#");
  return at < 0 ? "" : link.slice(at);
};

/**
 * Listen for tags until the signal aborts. Each tag read calls onLinks with
 * its links (an empty list for a tag with none). Resolves once listening;
 * rejects if the person refuses, or the phone's NFC is off.
 */
export async function listenForTags(onLinks, signal) {
  const reader = new globalThis.NDEFReader();
  reader.addEventListener("reading", (e) => onLinks(linksOf(e.message)));
  await reader.scan({ signal });
}

/** Write a link to the next tag held to the phone. */
export async function writeTag(link, signal) {
  const writer = new globalThis.NDEFReader();
  await writer.write({ records: [{ recordType: "url", data: link }] }, { overwrite: true, signal });
}
