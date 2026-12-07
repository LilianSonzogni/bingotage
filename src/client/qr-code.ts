// The QR code of the link of the players, drawn in the page from the link alone: no image asked
// from elsewhere (R31). Black modules on a white ground with the quiet zone of the standard,
// whatever the theme, so that the camera of any phone reads it, on a screen or projected.
import { encode } from "uqr";

const SVG = "http://www.w3.org/2000/svg";
/** The margin around the code, in modules: 4 by the standard. */
export const QUIET_ZONE = 4;

/** An SVG image of the QR code of `text`, named `label` for screen readers. */
export function qrCode(text: string, label: string): SVGSVGElement {
  // Level M: the code stays readable with 15 % of it lost (a reflection, a crease).
  const { data, size } = encode(text, { ecc: "M", border: 0 });
  const side = size + 2 * QUIET_ZONE;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "qr-code");
  svg.setAttribute("viewBox", `0 0 ${side} ${side}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);
  svg.setAttribute("shape-rendering", "crispEdges");
  const ground = document.createElementNS(SVG, "rect");
  ground.setAttribute("width", String(side));
  ground.setAttribute("height", String(side));
  ground.setAttribute("fill", "#fff");
  // One square of one module per dark module, all in a single path.
  let modules = "";
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) modules += `M${x + QUIET_ZONE} ${y + QUIET_ZONE}h1v1h-1z`;
    });
  });
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", modules);
  path.setAttribute("fill", "#000");
  svg.append(ground, path);
  return svg;
}
