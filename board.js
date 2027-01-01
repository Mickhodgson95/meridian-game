// Coastlines and inland junctions traced from the supplied board photograph.
// Separate islands use |. Matching edges are subdivided identically on both sides.
const outlines = [
  "31,314 60,294 41,276 30,282 37,258 57,250 42,237 55,217 85,207 135,220 135,278 153,308 93,274 66,299",
  "135,220 198,216 231,226 264,235 283,229 313,187 333,211 318,233 369,220 333,244 296,279 264,279 135,278|193,204 232,175 258,186 267,204 225,198|276,222 284,172 307,188 295,214|313,168 353,127 400,119 413,141 351,169|337,198 368,190 406,218 378,222",
  "350,363 350,319 365,303 354,280 379,264 401,288 417,270 427,309 454,327 422,341 455,350 418,367 395,357 369,382|335,263 364,237 397,233 407,260 375,246 359,267",
  "135,278 264,279 264,346 176,346 153,308",
  "264,279 296,279 300,301 332,312 342,338 350,319 350,363 320,347 291,346 264,346",
  "360,181 393,154 448,136 473,113 523,118 575,140 555,167 562,202 537,234 475,259 456,302 431,275 417,219 394,192",
  "176,346 264,346 291,346 291,399 257,407 246,435 192,435 170,394",
  "291,346 320,347 350,363 369,382 395,357 424,369 397,387 373,392 332,424 333,462 312,436 275,446 246,435 257,407 291,399",
  "192,435 246,435 259,479 293,473 277,497 301,521 294,530 252,496 215,471",
  "294,530 301,521 326,505 348,516 366,507 415,531 429,557 388,568 364,547 326,568 313,556",
  "313,556 326,568 319,590 347,605 382,632 409,677 367,658 338,664 340,641 312,630 281,588 294,548 294,530",
  "326,568 364,547 388,568 429,557 441,570 462,568 491,586 479,622 462,660 436,674 417,722 401,695 409,677 382,632 347,605 319,590",
  "497,258 518,247 538,253 558,246 552,271 528,282 504,275",
  "338,664 367,658 409,677 401,695 417,722 388,742 373,774 359,789 372,814 405,834 366,829 339,803 335,745",
  "516,364 531,346 525,325 542,308 560,316 554,337 572,354 565,370 535,377|499,358 505,335 517,331 514,354",
  "573,300 601,268 620,227 652,211 713,239 707,253 671,244 687,277 675,301 647,307 640,274 622,305 621,326 598,333 600,305 580,316",
  "529,454 535,409 561,407 544,377 565,367 599,384 580,404 574,441 554,458",
  "565,367 590,344 623,341 647,307 675,301 659,347 669,371 638,388 599,384",
  "675,301 687,277 671,244 717,266 745,246 730,235 794,222 807,254 818,342 761,357 756,382 779,411 762,437 731,383 701,381 669,398 669,371 659,347|743,213 757,188 780,183 755,204 765,220",
  "599,384 638,388 669,371 669,398 650,422 671,451 652,455 623,413 606,405 609,429 580,404",
  "504,546 523,498 558,460 610,451 616,503 670,538 664,584 623,614 583,606 553,616 523,594",
  "744,751 752,720 784,693 789,726 763,770 745,765",
  "610,451 636,473 701,479 716,524 670,538 616,503",
  "623,614 664,584 696,611 719,612 695,666 696,692 655,670 630,676 604,639",
  "670,538 716,524 746,576 785,577 740,648 746,684 724,716 695,666 719,612 696,611 664,584",
  "966,225 993,183 1021,196 1056,178 1139,189 1111,227 1121,246 1059,274 1032,259 985,270",
  "630,676 655,670 696,692 695,666 724,716 746,684 745,728 705,796 659,816 636,776 619,720",
  "669,434 703,410 730,428 762,437 779,411 813,440 829,499 790,493 824,531 757,570 717,512 707,456 673,454",
  "818,342 869,327 904,368 863,420 870,435 813,440 779,411 756,382 761,357",
  "846,220 877,190 923,160 973,167 943,193 993,183 966,225 985,270 959,312 922,304 913,338 887,308|866,148 870,128 903,140 918,160",
  "807,254 815,190 832,209 831,240 846,220 887,308 913,338 904,368 869,327 818,342",
  "959,312 985,270 1032,259 1059,274 1064,300 1100,326 1081,349 1044,325 1014,344 951,341 913,338 922,304",
  "1139,189 1186,188 1253,219 1231,231 1213,221 1185,254 1166,282 1171,318 1148,301 1162,246 1137,269 1088,274 1071,294 1107,308 1129,350 1099,376 1081,349 1100,326 1064,300 1059,274 1121,246 1111,227",
  "913,338 951,341 1014,344 1044,325 1081,349 1099,376 1080,401 1100,424 1076,408 1033,406 994,397 951,387 929,362",
  "813,440 870,435 894,461 955,480 970,472 962,511 944,516 912,551 899,599 872,555 866,522 829,499",
  "870,435 863,420 904,368 913,338 929,362 951,387 994,397 1033,406 1076,408 1058,428 1081,454 1072,497 1047,532 1011,518 970,472 955,480 894,461",
  "1105,438 1120,413 1138,402 1139,365 1160,373 1151,416 1124,444|1135,345 1126,318 1142,328 1151,351",
  "970,472 1011,518 1047,532 1025,548 1036,582 1000,558 1017,604 996,588 962,511",
  "1094,696 1129,679 1147,703 1165,664 1184,705 1209,746 1180,815 1132,823 1145,750 1094,750|1137,830 1160,828 1145,846",
  "973,600 998,610 1035,653 1105,663 1071,675 1017,658|1020,629 1050,595 1069,574 1081,607 1061,641 1037,647|1071,555 1066,534 1084,551 1095,591 1080,581|1081,613 1109,605 1090,620 1102,642 1079,646",
  "1105,622 1136,632 1150,620 1201,644 1227,634 1198,658 1201,677 1163,658 1144,645 1101,644",
  "1094,696 1094,750 1145,750 1132,823 1097,780 1058,789 1025,808 1013,746 1027,728 1066,715",
];
function numberInk(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((h) => {
      const v = parseInt(h, 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000" : "#fff";
}
const palette = [
  "#f1d785",
  "#e49aa2",
  "#a7bbe1",
  "#dfa791",
  "#a1cdb0",
  "#c4b0dd",
];
function edge(a, b) {
  if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]))
    return edge(b, a).reverse();
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    length = Math.hypot(dx, dy);
  if (length < 4) return [a, b];
  const n =
    (Math.sin(a[0] * 17 + a[1] * 31 + b[0] * 71 + b[1]) *
      Math.min(2.7, length * 0.15)) /
    length;
  const mid = [(a[0] + b[0]) / 2 - dy * n, (a[1] + b[1]) / 2 + dx * n];
  return [...edge(a, mid).slice(0, -1), ...edge(mid, b)];
}
const paths = outlines.map((s) =>
  s
    .split("|")
    .map((r) => {
      const pts = r.split(" ").map((p) => p.split(",").map(Number));
      return (
        "M" +
        pts
          .flatMap((a, i) => edge(a, pts[(i + 1) % pts.length]).slice(0, -1))
          .map((p) => p.map(Math.round).join(","))
          .join(" ") +
        "Z"
      );
    })
    .join(""),
);
const compass = Array.from(
  { length: 8 },
  (_, k) =>
    `<path transform="rotate(${45 * k})" d="M-6 0L0 -${k % 2 ? 28 : 43}L6 0Z" fill="#563c28"/><path transform="rotate(${45 * k})" d="M0 0V-${k % 2 ? 28 : 43}L6 0Z" fill="#f9e6bb"/>`,
).join("");
export function drawBoard(
  sites,
  g,
  color,
  i,
  j,
  zoom,
  targets,
  watching = false,
) {
  const lands = [],
    routes = [],
    markers = [],
    focus = [];
  sites.forEach(([name, a, b, zone, ...edges], x) => {
    const owner = color(g.o[x]),
      active = x === i || x === j;
    lands.push(
      `<path id="region${x}" d="${paths[x]}" fill="${palette[zone]}" stroke="#493926" stroke-width="1.8"/><clipPath id="clip${x}"><use href="#region${x}"/></clipPath><g class="land" data-x="${x}" clip-path="url(#clip${x})"><use href="#region${x}" style="fill:transparent" pointer-events="all"/><path d="${paths[x]}" fill="url(#wash)" stroke="${g.o[x] < 0 ? "#594736" : owner}" stroke-width="${g.o[x] < 0 ? 2 : 8}"/><path d="${paths[x]}" fill="none" stroke="#40352a" stroke-width="1.6"/></g>`,
    );
    if (watching && active) {
      const ink = x === i ? "#ffbf39" : "#56e6ff";
      focus.push(
        `<g class="battleHighlight" data-battle="${x === i ? "from" : "to"}"><path d="${paths[x]}" fill="none" stroke="#152333" stroke-width="8"/><path d="${paths[x]}" fill="${ink}" fill-opacity=".35" stroke="${ink}" stroke-width="5"/></g>`,
      );
    }
    for (const y of edges) {
      const neighbor = i === x ? y : i === y ? x : null;
      if (targets && neighbor != null && !targets.has(neighbor)) continue;
      const [, c, d] = sites[y],
        path =
          {
            "21-26": "M777 733L677 728",
            "21-24": "M777 733Q793 650 721 569",
            "19-20": "M638 402L590 423L565 535",
            "1-5": "M211 236L482 177",
            "32-36": "M1168 209Q1210 315 1143 398",
            "37-39": "M1001 540L1055 611",
          }[x + "-" + y] ??
          (x === 0 && y === 32
            ? `M${a} ${b}H0 M${c} ${d}H1280`
            : `M${a} ${b}L${c} ${d}`);
      routes.push(
        `<path data-route="${x}-${y}" d="${path}" fill="none" stroke="#483725" stroke-width="2.4" stroke-dasharray="2 4"/>`,
      );
      if (neighbor != null && g.phase !== "Fortify")
        focus.push(
          `<path data-focus="${neighbor}" d="${path}" fill="none" stroke="#172a35" stroke-width="3" stroke-dasharray="4 4"/>`,
        );
    }
    const words = name.split(" "),
      lines =
        name.includes(" ") && name.length > 10
          ? [words[0], words.slice(1).join(" ")]
          : [name];
    markers.push(
      `<g class="node" data-x="${x}" transform="translate(${a} ${b})"><title>${name}</title>${watching && active ? `<circle r="20" fill="${x === i ? "#ffbf39" : "#56e6ff"}" stroke="#152333" stroke-width="2"/>` : active ? '<circle r="20" fill="#ffee6c" stroke="#282016" stroke-width="2"/>' : ""}<circle r="14" fill="${owner}" stroke="#22201d" stroke-width="2"/><text y="5" fill="${numberInk(owner)}" font-size="14" font-weight="800">${g.a[x] ?? "?"}</text>${lines.map((line, k) => `<text y="${27 + k * 13}" font-family="Georgia,serif" font-weight="bold" font-size="13" fill="#241e17" stroke="#fff2ce" stroke-width="2.7" paint-order="stroke">${line}</text>`).join("")}</g>`,
    );
  });
  return `<svg width="${zoom * 100}%" viewBox="0 80 1280 780" text-anchor="middle" stroke-linejoin="round"><defs>
 <radialGradient id="paper"><stop stop-color="#fff5d9"/><stop offset=".82" stop-color="#efdcba"/><stop offset="1" stop-color="#d4b78a"/></radialGradient>
 <linearGradient id="wash" x2=".35" y2="1"><stop stop-color="#fffce5" stop-opacity=".35"/><stop offset="1" stop-color="#6d381e" stop-opacity=".09"/></linearGradient>
 <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M0 64V0H64" stroke="#795c38" stroke-opacity=".24" fill="none"/></pattern>
 <filter id="grain"><feTurbulence baseFrequency=".42" numOctaves="3" stitchTiles="stitch"/></filter></defs>
 <rect y="80" width="1280" height="780" fill="url(#paper)"/><rect y="80" width="1280" height="780" fill="url(#grid)"/>
 <rect x="6" y="86" width="1268" height="768" stroke="#66382c" stroke-width="6" fill="none"/><rect x="13" y="93" width="1254" height="754" stroke="#634a31" fill="none"/>
 <g font-family="Georgia,serif" font-size="19" letter-spacing="3" font-style="italic" fill="#71563b"><text x="146" y="151">Arctic Ocean</text><text x="144" y="565">Pacific Ocean</text><text transform="translate(452 429) rotate(-61)">Atlantic Ocean</text><text x="883" y="668">Indian Ocean</text></g>
 <g transform="translate(1199 139) scale(.75)"><circle r="32" fill="none" stroke="#725433" stroke-width="2"/>${compass}<text y="-46" font-size="12">N</text></g>
 ${routes.join("")}${lands.join("")}
 <rect pointer-events="none" x="0" y="80" width="1280" height="780" filter="url(#grain)" opacity=".18" style="mix-blend-mode:multiply"/>
 <g pointer-events="none">${focus.join("")}</g>${markers.join("")}
 <g transform="translate(66 633)" fill="#392b1f" font-family="Georgia,serif"><rect width="209" height="174" rx="5" stroke="#785434" fill="#faedce"/><text x="104" y="24" font-size="13" letter-spacing="1.5">CONTINENT BONUS</text>${["North America", "South America", "Europe", "Africa", "Asia", "Australia"].map((t, k) => `<rect x="14" y="${37 + k * 22}" width="14" height="14" stroke="#785434" fill="${palette[k]}"/><text x="38" y="${49 + k * 22}" text-anchor="start" font-size="15">${t}</text><text x="182" y="${49 + k * 22}">+${[5, 2, 5, 3, 7, 2][k]}</text>`).join("")}</g></svg>`;
}

// Miniatures use the same contours and continent colours as the board.
const units = [
  '<use href="#reserve-piece" x="9" width="12" height="32"/>',
  '<path d="M4 28h24v3H4zm3-2c1-8 10-9 9-16L8 17l-5-3 7-9 1-5 4 3C27 4 27 19 25 26z"/><circle fill="#edd6a8" cx="12" cy="8" r="1.3"/>',
  '<path d="M2 4l23 8-2 7L0 11zm18 14 12 8v3L16 22z"/><circle cx="11" cy="22" r="8" fill="none" stroke="currentColor" stroke-width="3"/><path d="M10 14h2v16h-2zM3 21h16v2H3z"/>',
];
export function cardArt(x, sites) {
  if (x >= 42)
    return '<svg viewBox="0 0 100 90"><text x="50" y="58" text-anchor="middle" font-size="46" fill="#794523">★</text></svg>';
  const pts = outlines[x].split(/[ |]/).map((p) => p.split(",").map(Number));
  const bounds = [0, 1].map((axis) => pts.map((p) => p[axis]));
  const [l, t] = bounds.map((a) => Math.min(...a) - 4);
  const [w, h] = bounds.map((a, k) => Math.max(...a) - [l, t][k] + 4);
  return `<svg aria-hidden="true" viewBox="0 0 100 90"><svg x="6" y="0" width="88" height="56" viewBox="${l} ${t} ${w} ${h}"><path d="${paths[x]}" fill="${palette[sites[x][3]]}" stroke="#57432b" stroke-width="1" vector-effect="non-scaling-stroke"/></svg><g transform="translate(34 58)" fill="currentColor">${units[x % 3]}</g></svg>`;
}
