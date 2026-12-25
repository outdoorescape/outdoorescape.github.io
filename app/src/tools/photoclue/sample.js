// The picture a new photo clue shows until the organisers choose their own:
// a drawn lane with a blue door, so the page and its clue (the round window,
// inside the starting crop) show what the challenge does.

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ecbed"/><stop offset="1" stop-color="#e3f3fb"/></linearGradient>
<linearGradient id="paving" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cdb48c"/><stop offset="1" stop-color="#a98e66"/></linearGradient>
<linearGradient id="door" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1f5d9e"/><stop offset="1" stop-color="#2f7bc4"/></linearGradient>
</defs>
<rect width="1200" height="900" fill="url(#sky)"/>
<path d="M0 260 Q180 210 330 250 T640 230 T1200 240 V720 H0Z" fill="#b9c7a3"/>
<rect x="0" y="120" width="430" height="620" fill="#e2c99e"/>
<rect x="0" y="100" width="450" height="30" fill="#c9ad80"/>
<g fill="#cdb187" opacity=".55"><rect x="30" y="170" width="90" height="34"/><rect x="200" y="230" width="120" height="30"/><rect x="60" y="520" width="110" height="36"/><rect x="250" y="600" width="90" height="30"/><rect x="330" y="160" width="70" height="28"/></g>
<rect x="70" y="270" width="110" height="150" fill="#3b2f26"/><rect x="40" y="265" width="34" height="160" fill="#4f8a5b"/><rect x="176" y="265" width="34" height="160" fill="#4f8a5b"/>
<rect x="250" y="270" width="110" height="150" fill="#3b2f26"/><rect x="220" y="265" width="34" height="160" fill="#4f8a5b"/><rect x="356" y="265" width="34" height="160" fill="#4f8a5b"/>
<path d="M50 440 H390 V456 H50Z M70 456 V500 M130 456 V500 M190 456 V500 M250 456 V500 M310 456 V500 M370 456 V500 M50 500 H390" stroke="#2b2b2b" stroke-width="6" fill="none"/>
<rect x="420" y="170" width="370" height="570" fill="#ead6ad"/>
<g fill="#d3ba8e" opacity=".6"><rect x="440" y="200" width="80" height="30"/><rect x="690" y="240" width="80" height="28"/><rect x="450" y="640" width="60" height="30"/><rect x="700" y="610" width="70" height="30"/></g>
<path d="M495 740 V420 A95 95 0 0 1 685 420 V740Z" fill="#a8885f"/>
<path d="M510 740 V425 A80 80 0 0 1 670 425 V740Z" fill="url(#door)"/>
<g stroke="#174a7e" stroke-width="4"><path d="M550 400 V740 M590 345 V740 M630 400 V740"/></g>
<circle cx="590" cy="420" r="34" fill="#f2d58a" stroke="#174a7e" stroke-width="8"/>
<path d="M590 386 V454 M556 420 H624" stroke="#174a7e" stroke-width="5"/>
<circle cx="645" cy="590" r="10" fill="#e0b44c"/><circle cx="590" cy="500" r="14" fill="none" stroke="#e0b44c" stroke-width="6"/>
<path d="M455 300 h20 v-40 h-20z" fill="#3a3a3a"/><path d="M445 300 h40 l-8 40 h-24z" fill="#ffe39a" stroke="#3a3a3a" stroke-width="5"/>
<g fill="#c94f8a"><circle cx="720" cy="230" r="34"/><circle cx="765" cy="270" r="30"/><circle cx="700" cy="285" r="26"/><circle cx="760" cy="215" r="24"/></g>
<g fill="#e27bb0"><circle cx="735" cy="250" r="16"/><circle cx="780" cy="240" r="12"/><circle cx="712" cy="262" r="10"/></g>
<path d="M710 300 Q690 380 700 470" stroke="#5c7a3a" stroke-width="6" fill="none"/>
<path d="M440 700 h50 l-8 40 h-34z M690 700 h50 l-8 40 h-34z" fill="#b5532e"/>
<g fill="#4f8a3f"><circle cx="452" cy="688" r="16"/><circle cx="476" cy="680" r="18"/><circle cx="465" cy="665" r="14"/><circle cx="702" cy="688" r="16"/><circle cx="726" cy="680" r="18"/><circle cx="715" cy="665" r="14"/></g>
<rect x="790" y="140" width="410" height="600" fill="#dcc193"/>
<rect x="860" y="230" width="120" height="160" fill="#3b2f26"/><path d="M860 230 h120 v-30 a60 60 0 0 0 -120 0z" fill="#3b2f26"/>
<rect x="1040" y="250" width="110" height="140" fill="#3b2f26"/>
<path d="M1010 740 Q1000 560 1040 470" stroke="#6b4a2e" stroke-width="26" fill="none"/>
<g fill="#7f9b55"><circle cx="1040" cy="440" r="80"/><circle cx="1110" cy="470" r="70"/><circle cx="980" cy="480" r="60"/><circle cx="1070" cy="380" r="60"/></g>
<g fill="#93ae68"><circle cx="1015" cy="420" r="34"/><circle cx="1090" cy="430" r="30"/></g>
<path d="M0 740 H1200 V900 H0Z" fill="url(#paving)"/>
<g stroke="#957a54" stroke-width="3" opacity=".7" fill="none"><path d="M0 790 H1200 M0 850 H1200 M150 740 L60 900 M400 740 L360 900 M600 740 V900 M800 740 L840 900 M1050 740 L1140 900"/></g>
<rect x="830" y="660" width="170" height="16" fill="#7a5233"/><rect x="830" y="630" width="170" height="14" fill="#7a5233"/><path d="M845 676 v60 M985 676 v60" stroke="#3a3a3a" stroke-width="8"/>
<path d="M420 740 L560 900 H760 L790 740Z" fill="#000" opacity=".08"/>
</svg>`;

export const SAMPLE_PHOTO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG)}`;
