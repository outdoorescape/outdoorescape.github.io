// The map a new route map shows until the organisers choose their own: a
// drawn park, with a route along its paths from the gate to the picnic
// tables, so the page shows what the challenge does. Drawing on it, or
// choosing a map, starts the organisers' own route.

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1300">
<rect width="1000" height="1300" fill="#dfe9c6"/>
<g fill="#d3e0b4"><ellipse cx="230" cy="300" rx="160" ry="110"/><ellipse cx="800" cy="1100" rx="150" ry="90"/><ellipse cx="180" cy="1050" rx="120" ry="80"/></g>
<rect x="30" y="30" width="940" height="1240" rx="40" fill="none" stroke="#7fa35a" stroke-width="16"/>
<path d="M700 760 C820 740 880 820 860 900 C840 990 730 1010 640 980 C560 950 560 860 610 800 C630 778 660 765 700 760Z" fill="#8ec5e0" stroke="#5fa3c4" stroke-width="8"/>
<path d="M650 860 q20 -8 40 0 M720 900 q20 -8 40 0 M690 820 q16 -6 32 0" stroke="#e6f4fb" stroke-width="5" fill="none"/>
<g fill="none" stroke-linecap="round">
<path d="M500 1300 C500 1150 380 1080 360 960 S300 760 420 680 S700 560 690 420 S560 220 500 120 M420 680 C330 650 250 640 170 600 M690 420 C760 400 820 390 900 380" stroke="#cdb98a" stroke-width="44"/>
<path d="M500 1300 C500 1150 380 1080 360 960 S300 760 420 680 S700 560 690 420 S560 220 500 120 M420 680 C330 650 250 640 170 600 M690 420 C760 400 820 390 900 380" stroke="#efe3bf" stroke-width="34"/>
</g>
<rect x="420" y="40" width="160" height="70" fill="#c98a5a" stroke="#8a5a36" stroke-width="6"/><path d="M405 46 L500 0 L595 46Z" fill="#a4553a"/>
<g fill="#9b6a43" stroke="#6e4a2e" stroke-width="4"><rect x="380" y="150" width="70" height="36" rx="4"/><rect x="560" y="150" width="70" height="36" rx="4"/><rect x="470" y="210" width="70" height="36" rx="4"/></g>
<rect x="90" y="540" width="150" height="120" rx="16" fill="#f1dd9e" stroke="#c9ad5e" stroke-width="6"/>
<path d="M110 560 L140 520 L170 560 M140 520 V500 M190 640 a18 18 0 1 0 0.1 0" stroke="#7a5a3a" stroke-width="6" fill="none"/>
<path d="M465 1265 h70 M470 1240 v50 M530 1240 v50" stroke="#555" stroke-width="10"/>
<g fill="#5f8f3f"><circle cx="160" cy="200" r="46"/><circle cx="230" cy="160" r="38"/><circle cx="260" cy="230" r="42"/><circle cx="800" cy="200" r="50"/><circle cx="860" cy="260" r="40"/><circle cx="760" cy="270" r="36"/><circle cx="150" cy="820" r="44"/><circle cx="210" cy="880" r="38"/><circle cx="130" cy="920" r="34"/><circle cx="560" cy="560" r="48"/><circle cx="850" cy="560" r="40"/><circle cx="800" cy="620" r="32"/><circle cx="260" cy="1150" r="40"/><circle cx="740" cy="1190" r="36"/></g>
<g fill="#78a856"><circle cx="150" cy="190" r="22"/><circle cx="790" cy="190" r="24"/><circle cx="145" cy="810" r="20"/><circle cx="550" cy="550" r="22"/><circle cx="845" cy="550" r="18"/></g>
<g fill="#e48aa8"><circle cx="300" cy="420" r="12"/><circle cx="325" cy="440" r="10"/><circle cx="290" cy="450" r="9"/><circle cx="640" cy="1080" r="12"/><circle cx="665" cy="1100" r="10"/><circle cx="625" cy="1105" r="9"/></g>
<g fill="#8a5a36"><rect x="300" y="1010" width="44" height="14" rx="3"/><rect x="430" y="740" width="44" height="14" rx="3"/><rect x="610" y="470" width="44" height="14" rx="3"/></g>
</svg>`;

export const SAMPLE_MAP = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}`;

// Along the paths: the gate, the bend, the fork, the big tree's corner, the picnic tables.
export const SAMPLE_POINTS = [
  { x: 0.5, y: 0.97 },
  { x: 0.362, y: 0.74 },
  { x: 0.42, y: 0.523 },
  { x: 0.69, y: 0.323 },
  { x: 0.505, y: 0.1 },
];
