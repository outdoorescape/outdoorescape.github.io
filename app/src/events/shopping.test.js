import { describe, expect, it } from "vitest";
import { shoppingList, shoppingText } from "./shopping.js";

const event = {
  page: { where: "outdoor" },
  stations: [
    { id: "a", type: "guidebook", lockType: "digits", lockDigits: "4" },
    { id: "b", type: "jigsaw" },
    { id: "c", type: "wheel", lockType: "key" },
    { id: "d", type: "scytale" },
    { id: "e", type: "red-filter", lockType: "gps" },
    { id: "f", type: "trick-text" },
  ],
};
const settings = { a: { book: "Park guide" }, d: { rodTemplate: false, rodD: 40 }, f: { mode: "tilt" } };

describe("the shopping list", () => {
  it("gathers what each station's tool needs, once per thing", () => {
    const list = shoppingList(event, (st) => settings[st.id]);
    const line = (id) => list.find((x) => x.id === id);
    expect(line("source").params.name).toBe("Park guide");
    expect(line("scissors").stations).toEqual([2, 3]);
    expect(line("pin").stations).toEqual([3]);
    expect(line("stick").params.d).toBe(40);
    expect(line("cellophane").stations).toEqual([5]);
    expect(line("colour").stations).toEqual([5]);
    expect(line("mirror")).toBeUndefined(); // tilted, not mirrored
    expect(line("boxes").params.n).toBe(2);
    expect(line("phone").stations).toEqual([5]);
    expect(line("cover")).toBeTruthy();
  });

  it("does without the settings, and says each line in the game's language", () => {
    const list = shoppingList(event);
    expect(list.find((x) => x.id === "source")).toBeUndefined(); // no source named: nothing to bring
    expect(list.find((x) => x.id === "tape")).toBeTruthy(); // the scytale's printed roll
    expect(shoppingText(list.find((x) => x.id === "scissors"), "he")).toBe("מספריים · תחנה 2, 3");
    expect(shoppingText({ id: "boxes", params: { n: 2 }, stations: [] }, "en")).toBe("2 boxes or pouches that can be locked");
  });

  it("comes out in Spanish for a Spanish game", () => {
    const list = shoppingList(event, (st) => settings[st.id]);
    expect(shoppingText(list.find((x) => x.id === "scissors"), "es")).toBe("Tijeras · estación 2, 3");
    expect(shoppingText(list.find((x) => x.id === "stick"), "es")).toBe("Un palo, tubo o botella de 40 mm de diámetro · estación 4");
    expect(shoppingText({ id: "boxes", params: { n: 2 }, stations: [] }, "es")).toBe("2 cajas o bolsas que se puedan cerrar con candado");
  });

  it("needs nothing for a game of printed pages only", () => {
    expect(shoppingList({ page: {}, stations: [{ id: "x", type: "chess" }] })).toEqual([]);
  });
});

describe("what a pentomino or slider station needs", () => {
  it("asks for scissors only when pieces or a strip are cut from the page", () => {
    const ev = { page: {}, stations: [{ id: "p", type: "pentomino" }, { id: "s", type: "slider" }] };
    const scissors = (set) => shoppingList(ev, (st) => set[st.id])?.find((x) => x.id === "scissors")?.stations || [];
    expect(scissors({ p: {}, s: {} })).toEqual([1, 2]);
    expect(scissors({ p: { cutout: false }, s: { phone: true } })).toEqual([]);
    expect(scissors({ p: { phone: true }, s: {} })).toEqual([2]);
  });
});
