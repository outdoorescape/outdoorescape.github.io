import { describe, expect, it } from "vitest";
import { seal, sealedDataOf, sealedPage, unseal } from "./seal.js";

describe("sealing", () => {
  it("opens with the right passphrase only", async () => {
    const html = "<p>הקוד: 1234 · the code</p>";
    const sealed = await seal(html, "timna13", 1000);
    expect(await unseal(sealed, "timna13")).toBe(html);
    await expect(unseal(sealed, "wrong")).rejects.toThrow();
  });

  it("builds a page that holds no plain text of the original", async () => {
    const page = await sealedPage("<p>SECRET-ANSWER</p>", "pass", "Organisers <&>", { iter: 1000 });
    expect(page).not.toContain("SECRET-ANSWER");
    expect(page).toContain("<title>Organisers &lt;&amp;&gt;</title>");
    expect(await unseal(sealedDataOf(page), "pass")).toBe("<p>SECRET-ANSWER</p>");
  });

  it("handles large pages", async () => {
    const big = "א".repeat(200000);
    expect(await unseal(await seal(big, "x", 1000), "x")).toBe(big);
  });
});
