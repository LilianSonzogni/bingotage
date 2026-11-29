// The icons of the header, drawn as SVG from their shapes (never parsed from text): they take
// the colour of their button and are hidden from screen readers, the button carries the label.

const SVG = "http://www.w3.org/2000/svg";

type Shape = readonly [
  tag: string,
  attributes: Readonly<Record<string, string>>,
];

const SHAPES = {
  sun: [
    ["circle", { cx: "12", cy: "12", r: "4" }],
    [
      "path",
      {
        d: "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
      },
    ],
  ],
  moon: [["path", { d: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" }]],
  user: [
    ["circle", { cx: "12", cy: "8", r: "4" }],
    ["path", { d: "M4 21a8 8 0 0 1 16 0" }],
  ],
} satisfies Record<string, readonly Shape[]>;

export type IconName = keyof typeof SHAPES;

/** The icon `name`, 24 units wide, drawn with the colour of the text around it. */
export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  for (const [key, value] of Object.entries({
    viewBox: "0 0 24 24",
    width: "22",
    height: "22",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    focusable: "false",
  })) {
    svg.setAttribute(key, value);
  }
  for (const [tag, attributes] of SHAPES[name]) {
    const part = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attributes))
      part.setAttribute(key, value);
    svg.append(part);
  }
  svg.dataset.icon = name;
  return svg;
}
