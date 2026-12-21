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
});
