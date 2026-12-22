import { describe, expect, it } from "vitest";
import { sheetDoc } from "./sheets.js";
import { clean } from "../events/capture.js";

describe("puzzle pages on the phone", () => {
  it("allows only styles, pictures and its own printing script", () => {
    const doc = sheetDoc([{ html: "<section class='sheet'>x</section>", w: 100, h: 100 }], ".a{}</style><script>alert(1)</script>", "rtl");
    const policy = doc.match(/content="([^"]+)"/)[1];
    expect(policy).toContain("default-src 'none'");
    const nonce = policy.match(/'nonce-([0-9a-f]+)'/)[1];
    expect(doc).toContain(`<script nonce="${nonce}">`);
    // The styles can't close their tag and start a script of their own.
    expect(doc).not.toContain("</style><script>alert");
    expect(doc).toContain('<html dir="rtl">');
    expect(sheetDoc([], "", "evil\"><x")).toContain('<html dir="rtl">');
    expect(sheetDoc([], "", "ltr")).toContain('<html dir="ltr">');
  });

  it("shrinks the pages to the frame on screen, not on paper", () => {
    const doc = sheetDoc([{ html: "<section class='sheet'>x</section>", w: 400, h: 500 }, { html: "", w: 600, h: 300 }], "", "rtl", 10);
    expect(doc).toContain("innerWidth/620");
    expect(doc).toContain("@media screen{html{zoom:var(--fit,1);}}");
  });

  it("copies pages without scripts or handlers", () => {
    expect(clean('<div onclick="x()" class="a"><script>y()</script><!-- c --><img onerror=z src="data:,"></div>')).toBe('<div class="a"><img src="data:,"></div>');
  });

  it("lets in a game's photos from our server, and nothing else from outside", () => {
    const doc = sheetDoc([], "", "rtl", 16, "https://api.example.dev");
    expect(doc).toContain("img-src data: https://api.example.dev/photos/;");
    expect(sheetDoc([], "", "rtl", 16, "")).toContain("img-src data:;");
    expect(sheetDoc([], "", "rtl", 16, "javascript:alert(1)")).toContain("img-src data:;");
  });
});

describe("a phone card's drawing", () => {
  it("is shown alone, at the card's scale, locked down with no scripts at all", async () => {
    const { figureDoc } = await import("./sheets.js");
    const css = "@font-face{font-family:X;src:url(data:font/woff2;base64,AAAA)} .a{}</style><script>x</script>";
    const doc = figureDoc({ html: "<svg class='board'></svg>", w: 500, h: 500 }, css, "ltr", 0.6, "https://api.example.dev");
    expect(doc).toContain("img-src data: https://api.example.dev/photos/;");
    expect(doc).not.toContain("script-src");
    expect(doc).toContain("<\\/style><script>x</script>"); // the styles can't close their tag
    expect(doc).not.toContain("@font-face");
    expect(doc).toContain("html{zoom:0.6;}");
    expect(doc).toContain('<div class="fig"><svg class=\'board\'></svg></div>');
    expect(figureDoc({ html: "", w: 10, h: 10 }, "", "rtl", 7)).toContain("html{zoom:1;}");
  });
});
