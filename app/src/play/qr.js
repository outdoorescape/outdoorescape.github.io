// A QR code as an SVG path (one square per dark module), for crisp printing.
import qrcode from "qrcode-generator";

/** { size, path } for `text`; size counts modules including a 4-module quiet zone. */
export function qrPath(text, level = "M") {
  const qr = qrcode(0, level);
  qr.addData(text, "Byte");
  qr.make();
  const n = qr.getModuleCount();
  let path = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + 4} ${r + 4}h1v1h-1z`;
  }
  return { size: n + 8, modules: n, path };
}
