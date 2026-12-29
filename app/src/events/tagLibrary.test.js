import { beforeEach, describe, expect, it } from "vitest";
import { forgetTag, knownTags, rememberTag, renameTag, tagStore, usesOf } from "./tagLibrary.js";

const events = () => [
  {
    id: "e1",
    stations: [
      { id: "a", nfc: true, nfcTags: [{ key: "tag:01", label: "Black Widow 6b" }] },
      { id: "b", type: "tag-hunt", tagHunt: { pieces: [{ code: "1" }, { code: "2", tags: [{ key: "tag:02", label: "" }, { key: "tag:01", label: "Route" }] }] } },
    ],
  },
  { id: "e2", stations: [{ id: "c" }] },
];

describe("my NFC tags", () => {
  beforeEach(() => {
    tagStore.list = [];
  });
  it("merges the tags read here with those used in events", () => {
    rememberTag({ key: "tag:09", label: "Gate post" });
    rememberTag({ key: "tag:09", label: "ignored: the first name stays" });
    const tags = knownTags(events());
    expect(tags.map((t) => [t.key, t.label, t.uses])).toEqual([
      ["tag:09", "Gate post", 0],
      ["tag:01", "Black Widow 6b", 2],
      ["tag:02", "", 1],
    ]);
  });
  it("finds where a tag is used, and renames it everywhere", () => {
    const evs = events();
    expect(usesOf(evs, "tag:01").map((u) => [u.station.id, u.piece])).toEqual([["a", -1], ["b", 1]]);
    renameTag("tag:01", "Black Widow", evs);
    expect(usesOf(evs, "tag:01").map((u) => u.tag.label)).toEqual(["Black Widow", "Black Widow"]);
    expect(knownTags(evs).find((t) => t.key === "tag:01").label).toBe("Black Widow");
  });
  it("forgets a tag on this device only", () => {
    rememberTag({ key: "tag:01", label: "Here" });
    forgetTag("tag:01");
    expect(tagStore.list).toEqual([]);
    // still known from the event that uses it
    expect(knownTags(events()).find((t) => t.key === "tag:01").uses).toBe(2);
  });
});
