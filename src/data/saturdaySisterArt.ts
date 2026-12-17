// Ported and theme-harmonized SVG card & mascot art from Saturday Sister (78-card Tarot)
// Scoped <defs> IDs per instance avoid DOM SVG filter/clipPath collisions in React.

const S = '#4A3A2E';

const P = (d: string, f: string, o = '', htId = 'ht') =>
  `<path d="${d}" fill="${f}" stroke="${S}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${o}/><path d="${d}" fill="url(#${htId})" opacity=".22"/>`;

const C = (x: number, y: number, r: number, f: string, o = '', htId = 'ht') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${S}" stroke-width="2" ${o}/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${htId})" opacity=".22"/>`;

const Lp = (d: string, o = '') =>
  `<path d="${d}" fill="none" stroke="${S}" stroke-width="2" stroke-linecap="round" ${o}/>`;

const T = (x: number, y: number, s: number, c: string, r: number | string = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${c}</g>`;

const face = (x: number, y: number, k = 1) =>
  [-1, 1]
    .map(
      (s) =>
        `<circle cx="${x + s * 7 * k}" cy="${y - 2 * k}" r="${2 * k}" fill="${S}"/><circle cx="${x + s * 12 * k}" cy="${y + 3 * k}" r="${4 * k}" fill="#ff8fa3" opacity=".55"/>`
    )
    .join('') + Lp(`M${x - 4 * k} ${y + 4 * k}Q${x} ${y + 8 * k} ${x + 4 * k} ${y + 4 * k}`);

const star = (x: number, y: number, r: number, f = '#ffd54a', n = 5) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const R = i % 2 ? r * 0.45 : r;
    d += (i ? 'L' : 'M') + (x + R * Math.cos(a)).toFixed(1) + ' ' + (y + R * Math.sin(a)).toFixed(1);
  }
  return P(d + 'Z', f);
};

const sun = (x: number, y: number, r: number) =>
  star(x, y, r * 1.45, '#ffe27a', 12) + C(x, y, r, '#ffd24a') + face(x, y, r / 20);

const moon = (x: number, y: number, r: number, f = '#fff2a8') =>
  P(`M${x} ${y - r}A${r} ${r} 0 1 0 ${x} ${y + r}A${r * 0.7} ${r} 0 1 1 ${x} ${y - r}Z`, f);

const cloud = (x: number, y: number, s = 1) =>
  T(x, y, s, P('M-34 12a16 16 0 0 1 4-30a22 22 0 0 1 42-4a18 18 0 0 1 22 34z', '#fff'));

const mount = (x: number, y: number, w: number, h: number, f: string) =>
  P(`M${x - w / 2} ${y}L${x} ${y - h}L${x + w / 2} ${y}Z`, f) +
  P(
    `M${x - w * 0.14} ${y - h * 0.72}L${x} ${y - h}L${x + w * 0.14} ${y - h * 0.72}L${x + w * 0.05} ${y - h * 0.78}L${x} ${y - h * 0.7}L${x - w * 0.06} ${y - h * 0.78}Z`,
    '#fff'
  );

const hill = (y: number, f: string) => P(`M18 ${y}Q150 ${y - 44} 282 ${y}V400H18Z`, f);

const bg = (a: string, b: string, g: string) =>
  `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect x="18" y="18" width="264" height="382" fill="url(#bg)"/>` +
  (g ? hill(330, g) : '');

const wave = (y: number, c: string) =>
  P(`M18 ${y}q22-14 44 0t44 0t44 0t44 0t44 0t44 0V400H18Z`, c);

const flower = (x: number, y: number, c = '#ff8fa3') => C(x, y, 7, c) + C(x, y, 3, '#ffd54a');

const wings = (x: number, y: number, s: number, c = '#fff') =>
  T(x, y, s, P('M0 0Q-70-50-84 18Q-50 8 0 26Z', c) + P('M0 0Q70-50 84 18Q50 8 0 26Z', c));

const hats: Record<string, string> = {
  crown: P('M-14-98L-16-116L-7-107L0-118L7-107L16-116L14-98Z', '#ffd54a'),
  hat: P('M-30-97Q0-108 30-97Q14-100 8-132Q-2-124-8-100Q-14-100-30-97Z', '#e86f8f'),
  hood: P('M-25-76Q-29-116 0-114Q29-116 25-76Q14-97 0-97Q-14-97-25-76Z', '#9a9cb8'),
  halo: '<ellipse cx="0" cy="-116" rx="18" ry="5" fill="none" stroke="#ffc400" stroke-width="3"/>',
  wreath: [-16, -8, 0, 8, 16].map((i) => C(i, -102 + Math.abs(i) / 4, 4.5, '#7bc96f')).join(''),
  helm:
    P('M-23-90Q-23-114 0-114Q23-114 23-90Z', '#cfd8e3') +
    P('M0-114Q10-134 26-126Q14-120 8-112Z', '#e86f8f'),
  mitre: P('M-16-98L0-140L16-98Z', '#fff') + P('M-16-98H16V-92H-16Z', '#ffd54a'),
  band: P('M-22-94Q0-100 22-94V-88Q0-94-22-88Z', '#e86f8f'),
};

const fig = (
  x: number,
  y: number,
  s: number,
  rb: string,
  hat = '',
  hr = '#8b5a3c',
  held = '',
  r: number | string = 0
) =>
  T(
    x,
    y,
    s,
    P('M-26 0Q-32-44-15-62H15Q32-44 26 0Z', rb) +
      P('M-9-60H9L0-48Z', '#fff') +
      C(0, -80, 21, '#ffe2cd') +
      P('M-23-80Q-24-106 0-104Q24-106 23-80Q12-92 0-90Q-12-92-23-80Z', hr) +
      face(0, -76) +
      (hats[hat] || '') +
      held,
    r
  );

const cup = (x: number, y: number, s = 1, f = '#ffd54a') =>
  T(
    x,
    y,
    s,
    P('M-15-24H15Q15 4 0 6Q-15 4-15-24Z', f) +
      P('M-3 6H3V16H-3Z', f) +
      P('M-12 16H12V22H-12Z', f)
  );

const wand = (x: number, y: number, s = 1, r = 0) =>
  T(
    x,
    y,
    s,
    P('M-5-42H5L7 42H-7Z', '#c8894f') +
      P('M0-32Q-18-36-16-50Q-2-46 0-32Z', '#7bc96f') +
      P('M0-18Q18-22 16-36Q2-32 0-18Z', '#7bc96f'),
    r
  );

const sword = (x: number, y: number, s = 1, r = 0) =>
  T(
    x,
    y,
    s,
    P('M-5-70L0-92L5-70V6H-5Z', '#e4ebf2') +
      P('M-18 6H18V12H-18Z', '#ffd54a') +
      P('M-3 12H3V30H-3Z', '#8b5a3c') +
      C(0, 33, 5, '#ffd54a'),
    r
  );

const coin = (x: number, y: number, s = 1, r = 0) =>
  T(x, y, s, C(0, 0, 22, '#ffd54a') + C(0, 0, 15, '#ffe27a') + star(0, 0, 11, '#ff9f43'), r);

const item = (su: number, x: number, y: number, s = 1, r = 0) => {
  if (su === 0) return cup(x, y, s);
  if (su === 1) return wand(x, y, s, r);
  if (su === 2) return sword(x, y, s, r);
  return coin(x, y, s, r);
};

const horse = (x: number, y: number, s: number, c = '#fff') =>
  T(
    x,
    y,
    s,
    [-38, -14, 14, 30].map((i) => P(`M${i} -20H${i + 12}V12H${i}Z`, c)).join('') +
      P('M-44-50Q-44-84 0-84Q44-84 44-50V-20H-44Z', c) +
      P('M28-72L48-112Q72-116 76-94L62-84L46-58Z', c) +
      C(62, -98, 2, S) +
      P('M30-74Q26-102 46-114Q40-94 48-82Z', '#8b5a3c') +
      P('M-44-64Q-72-60-66-20Q-58-46-42-50Z', '#8b5a3c')
  );

const lion = (x: number, y: number, s: number) =>
  T(
    x,
    y,
    s,
    P('M-34 0Q-36-40 0-44Q36-40 34 0Z', '#ffc36b') +
      C(0, -52, 36, '#ff9f43') +
      C(0, -50, 25, '#ffd48a') +
      C(-22, -78, 8, '#ff9f43') +
      C(22, -78, 8, '#ff9f43') +
      face(0, -50, 1.1) +
      P('M-5-46H5L0-40Z', '#e86f8f')
  );

const pillar = (x: number, y: number, w: number, h: number, f: string) =>
  P(`M${x - w / 2} ${y}V${y - h}H${x + w / 2}V${y}Z`, f) +
  P(`M${x - w / 2 - 6} ${y - h}H${x + w / 2 + 6}V${y - h - 12}H${x - w / 2 - 6}Z`, f) +
  P(`M${x - w / 2 - 6} ${y}H${x + w / 2 + 6}V${y - 10}H${x - w / 2 - 6}Z`, f);

const tower = (x: number, y: number, s: number) =>
  T(
    x,
    y,
    s,
    P('M-30 0L-24-150H24L30 0Z', '#c4b29b') +
      [-100, -60, -25].map((i) => Lp(`M-26 ${i}H26`, 'opacity=".5"')).join('') +
      P('M-8-120H8V-96H-8Z', '#ffe27a') +
      P('M-34-150H34L26-178L12-160L0-186L-12-160L-26-178Z', '#ffd54a')
  );

const rain = (n: number, c = '#fff') =>
  Array.from({ length: n }, (_, i) =>
    Lp(`M${30 + ((i * 37) % 240)} ${30 + ((i * 53) % 300)}l-6 16`, `stroke="${c}" opacity=".7"`)
  ).join('');

const stars = (n: number, c = '#fff') =>
  Array.from({ length: n }, (_, i) => star(30 + ((i * 61) % 240), 30 + ((i * 47) % 200), 4 + (i % 3), c)).join('');

const inf = (x: number, y: number) =>
  Lp(
    `M${x} ${y}c-10-16-40-16-40 0s30 16 40 0 40-16 40 0-30 16-40 0`,
    'stroke-width="3.5" stroke="#8d6fd6"'
  );

const dog = (x: number, y: number, s = 1) =>
  T(
    x,
    y,
    s,
    P('M-24-22Q-24-36 0-36Q24-36 24-22V0H-24Z', '#fff') +
      C(28, -38, 12, '#fff') +
      P('M34-54L40-42L28-44Z', '#fff') +
      C(31, -40, 1.8, S) +
      P('M-24-30Q-40-34-38-50Q-30-40-22-38Z', '#fff')
  );

const wheel = (x: number, y: number, r: number) =>
  C(x, y, r, '#ffe9a8') +
  C(x, y, r * 0.55, '#fff3c9') +
  [0, 1, 2, 3, 4, 5, 6, 7]
    .map((i) => Lp(`M${x} ${y}L${x + r * Math.cos((i * Math.PI) / 4)} ${y + r * Math.sin((i * Math.PI) / 4)}`))
    .join('') +
  C(x, y, 9, '#ff8fa3');

const throne = (x: number, y: number, w: number, h: number, f: string) =>
  P(`M${x - w / 2} ${y}V${y - h}Q${x} ${y - h - 26} ${x + w / 2} ${y - h}V${y}Z`, f);

const tx = (x: number, y: number, t: string, z = 12, c = S) =>
  `<text x="${x}" y="${y}" font-size="${z}" text-anchor="middle" fill="${c}" font-family="IBM Plex Sans Thai, sans-serif" font-weight="700">${t}</text>`;

const ring = (x: number, y: number, rx: number, ry: number, c: string, w: number) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="${c}" stroke-width="${w}"/>`;

const tree = (x: number, y: number, s: number, lf: string, tr = '#a0703c') =>
  T(x, y, s, P('M-6 0H6V-80H-6Z', tr) + C(0, -104, 32, lf) + C(-22, -84, 22, lf) + C(22, -84, 22, lf));

const cr = (x: number, y: number, k: number) =>
  wings(x, y - 6, 0.3, '#fff') +
  C(x, y + 4, 11, ['#ffe2cd', '#e8d9b8', '#d9a066', '#ffb04a'][k]) +
  face(x, y + 4, 0.55) +
  (k === 0
    ? Lp(`M${x - 9} ${y - 10}h18`, 'stroke="#ffc400" stroke-width="3"')
    : k === 1
    ? P(`M${x - 3} ${y + 8}h6l-3 8z`, '#ff9f43')
    : k === 2
    ? Lp(`M${x - 11} ${y - 2}q2-14 8-6M${x + 11} ${y - 2}q-2-14-8-6`, 'stroke-width="3"')
    : ring(x, y + 4, 15, 15, '#e08a2a', 4));

const four = () =>
  [
    [44, 52],
    [256, 52],
    [44, 176],
    [256, 176],
  ]
    .map(([x, y], i) => cr(x, y, i))
    .join('');

const sph = (x: number, y: number, s: number, col: string) =>
  T(
    x,
    y,
    s,
    P('M-38 0Q-38-36 0-36Q38-36 38 0Z', col) +
      P('M-28-50Q-12-74 6-54L2-36H-26Z', col) +
      C(-14, -50, 15, '#ffe2cd') +
      face(-14, -48, 0.9) +
      P('M20-30Q40-40 44-20', col)
  );

const bat = (x: number, y: number, s: number, c: string) =>
  T(
    x,
    y,
    s,
    P('M0 0Q-60-70-90-20Q-70-30-60-10Q-40-30 0 20Z', c) +
      P('M0 0Q60-70 90-20Q70-30 60-10Q40-30 0 20Z', c)
  );

const ram = (x: number, y: number) =>
  C(x, y, 10, '#fff') + Lp(`M${x - 9} ${y - 3}q-14 4-8 16M${x + 9} ${y - 3}q14 4 8 16`, 'stroke-width="3"');

const flame = (x: number, y: number, s = 1) =>
  T(
    x,
    y,
    s,
    P('M0 0Q-14-14-4-30Q0-22 6-34Q18-14 0 0Z', '#ff9f43') +
      P('M0 0Q-6-8-1-16Q8-8 0 0Z', '#ffe27a')
  );

const M: Record<number, () => string> = {
  0: () =>
    bg('#ffe9a0', '#fff6d6', '') +
    star(236, 76, 40, '#fff', 12) +
    C(236, 76, 24, '#fff') +
    face(236, 76, 1.1) +
    mount(60, 336, 150, 160, '#fff') +
    mount(230, 336, 150, 180, '#eef2fb') +
    P('M18 332H198L184 400H18Z', '#f0d5a8') +
    Lp('M70 360H170M100 380H180', 'opacity=".4"') +
    T(96, 308, 1, dog(0, 0, 1), -14) +
    fig(
      150,
      332,
      1.25,
      '#ffd54a',
      'band',
      '#8b5a3c',
      P('M6-100Q22-132 38-124Q26-112 12-98Z', '#e8453c') +
        star(0, -30, 6, '#e8453c') +
        C(-12, -18, 3, '#e8453c') +
        C(12, -18, 3, '#e8453c') +
        wand(40, -74, 0.85, 35) +
        C(64, -104, 13, '#e86f8f') +
        C(-34, -44, 6, '#fff')
    ) +
    flower(40, 376, '#fff'),
  1: () =>
    bg('#ffe27a', '#fff1b0', '#bfe8a8') +
    inf(150, 58) +
    [40, 80, 220, 260].map((x) => flower(x, 32, '#e8453c')).join('') +
    fig(
      150,
      340,
      1.25,
      '#fff',
      '',
      '#8b5a3c',
      P('M-30 0Q-42-50-16-64L-16 0Z', '#e8453c') +
        P('M30 0Q42-50 16-64L16 0Z', '#e8453c') +
        Lp('M-24-26Q0-16 24-26', 'stroke="#7bc96f" stroke-width="4"') +
        wand(40, -110, 0.8, 8) +
        Lp('M-24-50L-44-18', 'stroke-width="5"')
    ) +
    P('M52 338H248V356H52Z', '#c8894f') +
    P('M64 356H76V392H64ZM224 356H236V392H224Z', '#c8894f') +
    cup(92, 322, 0.7) +
    wand(130, 316, 0.65, 60) +
    sword(172, 328, 0.5, 90) +
    coin(212, 320, 0.7) +
    [30, 60, 90, 210, 240, 270].map((x, i) => flower(x, 378 + (i % 2) * 8, i % 2 ? '#fff' : '#e8453c')).join(''),
  2: () =>
    bg('#cfe3ff', '#dcd2ff', '#9ec3ff') +
    P('M70 40H230V360H70Z', '#6a8fe0') +
    [0, 1, 2, 3, 4]
      .map((r) => [0, 1, 2].map((c) => C(100 + c * 50 + (r % 2) * 22, 90 + r * 50, 8, '#ff6b81')).join(''))
      .join('') +
    pillar(52, 360, 38, 320, '#3b3b52') +
    pillar(248, 360, 38, 320, '#fff') +
    tx(52, 200, 'B', 20, '#fff') +
    tx(248, 200, 'J', 20) +
    wave(372, '#9fd8ff') +
    moon(116, 356, 20) +
    fig(
      150,
      372,
      1.3,
      '#4a72d8',
      '',
      '#3b3b52',
      C(0, -114, 8, '#fff2a8') +
        T(-14, -110, 1, moon(0, 0, 9), 0) +
        T(14, -110, -1, moon(0, 0, 9), 0) +
        Lp('M0-56V-38M-8-48H8', 'stroke="#fff" stroke-width="3"') +
        P('M-14-34H14V-14H-14Z', '#fff') +
        tx(0, -20, 'TORA', 7)
    ),
  3: () =>
    bg('#bfe8a8', '#fff7c4', '#7bc96f') +
    [30, 266].map((x) => tree(x, 330, 1.1, '#4f9e55')).join('') +
    P('M60 120Q80 200 70 330H50Q60 200 40 120Z', '#bfe6ff') +
    [60, 90, 200, 230, 260]
      .map((x) => Lp(`M${x} 396Q${x - 4} 360 ${x + 2} 340`, 'stroke="#c99a2e" stroke-width="3"'))
      .join('') +
    throne(150, 370, 150, 210, '#ff9fb8') +
    P('M70 334H230V374H70Z', '#e8453c') +
    fig(
      150,
      356,
      1.3,
      '#fff0f4',
      'wreath',
      '#e0a14a',
      Array.from({ length: 12 }, (_, k) => {
        const a = Math.PI * (1 + k / 11);
        return star(32 * Math.cos(a), -104 + 24 * Math.sin(a), 3.6, '#ffd54a');
      }).join('') +
        [-14, 0, 14].map((i) => C(i, -28, 4, '#e8453c')).join('') +
        Lp('M38-20V-100', 'stroke-width="4"') +
        C(38, -108, 8, '#ffd54a') +
        P('M-60-4C-82-24-72-44-58-36C-44-44-34-24-58-4Z', '#ff6b81') +
        Lp('M-58-4V14M-66 6H-50')
    ),
  4: () =>
    bg('#ffd6b0', '#ff9f6a', '#e0805a') +
    mount(50, 340, 150, 190, '#c4624a') +
    mount(250, 340, 150, 160, '#d9775a') +
    throne(150, 376, 150, 250, '#b8553d') +
    ram(100, 150) +
    ram(200, 150) +
    ram(88, 250) +
    ram(212, 250) +
    fig(
      150,
      376,
      1.35,
      '#e8453c',
      'crown',
      '#cfcfcf',
      P('M-26-34H26V0H-26Z', '#aab4c8') +
        P('M-16-70Q0-34 16-70Z', '#fff') +
        Lp('M-42-30V-100', 'stroke-width="4"') +
        ring(-42, -108, 8, 10, S, 3) +
        Lp('M-50-92H-34') +
        C(40, -34, 10, '#ffd54a') +
        Lp('M40-44V-24M30-34H50')
    ),
  5: () =>
    bg('#e5d8ff', '#fff', '#c9b6f2') +
    pillar(50, 350, 36, 320, '#cfcfd8') +
    pillar(250, 350, 36, 320, '#cfcfd8') +
    fig(
      150,
      340,
      1.35,
      '#e8453c',
      'mitre',
      '#cfcfcf',
      P('M-12-110L0-148L12-110Z', '#ffd54a') +
        P('M-26-40H26L30 0H-30Z', '#fff') +
        Lp('M-42-20V-140M-50-130H-34M-48-116H-36M-46-102H-38', 'stroke-width="3"') +
        Lp('M26-50L46-82', 'stroke-width="7" stroke="#ffe2cd"') +
        C(46, -86, 5, '#ffe2cd')
    ) +
    Lp('M118 372L160 396', 'stroke="#ffd54a" stroke-width="5"') +
    Lp('M162 372L120 396', 'stroke="#aab4c8" stroke-width="5"') +
    C(118, 372, 5, '#ffd54a') +
    C(162, 372, 5, '#aab4c8') +
    fig(86, 398, 0.55, '#fff', 'band', '#8b5a3c') +
    fig(214, 398, 0.55, '#ff8fa3', 'band', '#8b5a3c'),
  6: () =>
    bg('#cfeaff', '#fff6d6', '#a8d98b') +
    sun(150, 92, 46) +
    wings(150, 114, 1.7, '#b98cf0') +
    fig(150, 170, 0.9, '#e8453c', 'halo', '#e8453c', Lp('M-26-50L-50-80M26-50L50-80', 'stroke-width="5"')) +
    mount(150, 370, 120, 210, '#b3a0d9') +
    tree(40, 360, 1, '#ff9f43') +
    [0, 1, 2].map((i) => flame(14 + i * 18, 230 + (i % 2) * 12, 0.9)).join('') +
    tree(260, 360, 1, '#5fae5a') +
    [0, 1, 2, 3].map((i) => C(246 + i * 10, 258 + (i % 2) * 16, 5, '#e8453c')).join('') +
    Lp('M262 340Q244 310 270 290', 'stroke="#4f9e55" stroke-width="5"') +
    fig(82, 392, 1, '#ffd9bf', '', '#8b5a3c', P('M-8-20H8L0-6Z', '#7bc96f')) +
    fig(218, 392, 1, '#ffd9bf', '', '#e8a04a', P('M-8-20H8L0-6Z', '#7bc96f')),
  7: () =>
    bg('#1f2a6b', '#5a6fd8', '#8fa4e8') +
    stars(10, '#ffe27a') +
    P('M18 250H282V332H18Z', '#aab4c8') +
    [30, 70, 110, 190, 230, 270].map((x) => P(`M${x - 8} 250V236H${x + 8}V250Z`, '#aab4c8')).join('') +
    wave(336, '#6ea8e8') +
    P('M52 120H248V160H52Z', '#2a3a8a') +
    [70, 110, 150, 190, 230].map((x) => star(x, 140, 8, '#ffd54a')).join('') +
    Lp('M60 160V330M240 160V330') +
    P('M70 300H230V384H70Z', '#e8d9b8') +
    wings(150, 350, 0.5, '#e8453c') +
    C(150, 350, 10, '#ffd54a') +
    fig(
      150,
      316,
      1.15,
      '#cfd8e3',
      'helm',
      '#8b5a3c',
      star(0, -124, 5, '#ffd54a') +
        C(-30, -52, 8, '#ffd54a') +
        C(30, -52, 8, '#ffd54a') +
        wand(40, -44, 0.7, 0)
    ) +
    sph(84, 396, 0.62, '#3b3b4a') +
    sph(216, 396, 0.62, '#fff'),
  8: () =>
    bg('#ffe27a', '#fff1b0', '#8fd08a') +
    mount(60, 332, 130, 150, '#8fb4ff') +
    inf(130, 60) +
    lion(214, 392, 1.4) +
    Lp('M246 360Q276 340 268 320', 'stroke-width="5"') +
    fig(
      110,
      392,
      1.4,
      '#fff',
      'wreath',
      '#e0a14a',
      [-20, -6, 10].map((x, i) => flower(x, -30 + i * 8, '#e8453c')).join('') +
        Lp('M24-46L62-34', 'stroke="#ffe2cd" stroke-width="7"')
    ) +
    flower(190, 356, '#e8453c') +
    flower(240, 350, '#fff'),
  9: () =>
    bg('#aeb9d6', '#d8deee', '') +
    stars(7, '#fff') +
    mount(70, 400, 200, 230, '#e8edf7') +
    mount(240, 400, 220, 170, '#cfd8ea') +
    mount(150, 400, 160, 300, '#fff') +
    fig(
      150,
      300,
      1.35,
      '#8a8a9a',
      'hood',
      '#e8e8ee',
      P('M-12-68Q0-36 12-68Z', '#eee') +
        Lp('M44-130V8', 'stroke-width="4"') +
        P('M-56-46H-40V-22H-56Z', '#ffd54a') +
        star(-48, -34, 8, '#fff', 6) +
        Lp('M-48-46V-60')
    ),
  10: () =>
    bg('#6ea8ff', '#cfe8ff', '') +
    cloud(60, 60) +
    cloud(240, 260, 1.1) +
    wheel(150, 215, 76) +
    ring(150, 215, 76, 76, S, 3) +
    ['T', 'O', 'R', 'A'].map((t, i) => tx(150 + [0, 50, 0, -50][i], 215 + [-50, 6, 62, 6][i], t, 14)).join('') +
    ['☿', '☾', '♄', '♀'].map((t, i) => tx(150 + [0, 100, 0, -100][i], 212 + [-92, 8, 108, 8][i], t, 12)).join('') +
    sph(150, 142, 0.5, '#f2d9a0') +
    sword(168, 122, 0.4, 0) +
    Lp('M60 210Q40 260 80 300Q90 330 70 340', 'stroke="#4f9e55" stroke-width="7"') +
    C(240, 300, 13, '#c8894f') +
    P('M232 292L236 276L242 290Z', '#c8894f') +
    P('M226 360Q240 310 256 360Z', '#e8453c') +
    four(),
  11: () =>
    bg('#ffe9b8', '#fff3d0', '') +
    P('M60 18H240V400H60Z', '#9a6ad6') +
    pillar(48, 380, 34, 340, '#cfcfd8') +
    pillar(252, 380, 34, 340, '#cfcfd8') +
    P('M80 360H220V400H80Z', '#8a6a3c') +
    fig(
      150,
      376,
      1.4,
      '#e8453c',
      'crown',
      '#8b5a3c',
      P('M-30 0Q-40-50-16-64L-16 0Z', '#7bc96f') +
        P('M-6-60H6V-50H-6Z', '#ffd54a') +
        sword(40, -70, 1.2, 0) +
        Lp('M-52-96H-20M-36-96V-62', 'stroke-width="3"') +
        P('M-60-62Q-52-48-44-62Z', '#ffd54a') +
        P('M-28-62Q-20-48-12-62Z', '#ffd54a')
    ),
  12: () =>
    bg('#bfe9e0', '#e9fbf5', '#9ed9c0') +
    P('M50 70H250V96H50Z', '#8b5a3c') +
    P('M50 70V400H72V70ZM228 70V400H250V70Z', '#8b5a3c') +
    [60, 100, 140, 180, 220, 240].map((x) => C(x, 66, 12, '#5fae5a')).join('') +
    Lp('M150 96V120', 'stroke-width="4"') +
    fig(150, 128, 1.1, '#3b7ae0', 'halo', '#e8a04a', P('M-26-4L-14 20L0-4Z', '#e8453c'), 180) +
    P('M130 112L170 112L150 140Z', '#e8453c') +
    Lp('M138 120L162 134', 'stroke-width="5"'),
  13: () =>
    bg('#fff3d6', '#ffd8c8', '#e8c9a0') +
    wave(392, '#9fd8ff') +
    P('M60 330V170L80 150L100 170V330ZM200 330V170L220 150L240 170V330Z', '#c4b29b') +
    sun(150, 300, 34) +
    horse(120, 372, 1.45, '#fff') +
    T(
      150,
      250,
      1,
      P('M-26 0H26V-80H-26Z', '#2d2d3f') +
        C(0, -98, 22, '#fff') +
        [-8, 8].map((x) => `<circle cx="${x}" cy="-100" r="4" fill="#222"/>`).join('') +
        Lp('M-10-86H10M-5-90V-82M5-90V-82') +
        P('M-26-80Q0-130 26-80Z', '#2d2d3f')
    ) +
    Lp('M214 130V260', 'stroke-width="4"') +
    P('M214 130H272V186H214Z', '#222') +
    flower(243, 158, '#fff') +
    fig(236, 396, 0.55, '#fff', 'mitre', '#cfcfcf') +
    fig(56, 398, 0.5, '#e8453c', 'crown', '#cfcfcf', '', 80) +
    fig(190, 398, 0.4, '#ffd0b8', '', '#e0a14a'),
  14: () =>
    bg('#d6ecff', '#fff6dc', '#a8d98b') +
    mount(150, 300, 170, 110, '#c9b6f2') +
    ring(150, 196, 26, 18, '#ffd54a', 4) +
    star(150, 196, 9, '#ffd54a') +
    Lp('M146 332Q120 318 150 296Q176 276 150 262', 'stroke="#e8d9b8" stroke-width="12"') +
    wave(364, '#9fd8ff') +
    wings(150, 214, 1.4, '#ffb27a') +
    fig(
      150,
      330,
      1.2,
      '#fff',
      'halo',
      '#e0a14a',
      P('M-9-48L0-30L9-48Z', '#e8453c') +
        cup(-38, -34, 0.6) +
        cup(40, -14, 0.6) +
        Lp('M-38-14Q0-50 40 2', 'stroke="#6ec6ff" stroke-width="4"')
    ) +
    [40, 70, 236, 264].map((x) => flower(x, 386, '#8d6fd6')).join(''),
  15: () =>
    bg('#1f1830', '#3a2a4a', '#2a2038') +
    bat(150, 200, 1.3, '#4a2f5a') +
    T(150, 86, 1, star(0, 0, 26, '#ffd54a'), 180) +
    ring(150, 86, 26, 26, '#ffd54a', 3) +
    P('M70 306H230V356H70Z', '#5a4a6a') +
    P('M118 206H182V306H118Z', '#7a5a8a') +
    C(150, 176, 34, '#7a5a8a') +
    P('M120 160L96 112L134 144ZM180 160L204 112L166 144Z', '#e8d9b8') +
    face(150, 178, 1.1) +
    P('M144 190H156V204H144Z', '#fff') +
    Lp('M184 224L214 200', 'stroke="#7a5a8a" stroke-width="8"') +
    wand(112, 260, 0.7, -20) +
    flame(104, 222, 1.1) +
    fig(94, 396, 0.6, '#ffd9bf', '', '#8b5a3c', P('M-18-72L-12-90L-4-74Z', '#e8453c')) +
    fig(206, 396, 0.6, '#ffd9bf', '', '#e8a04a', P('M-18-72L-12-90L-4-74Z', '#e8453c')) +
    Lp('M110 350Q150 380 190 350', 'stroke="#aab4c8" stroke-width="3"'),
  16: () =>
    bg('#161a3c', '#2a2f5c', '') +
    mount(150, 400, 260, 150, '#4a4a6a') +
    tower(150, 372, 1.5) +
    P('M178 120L130 220H160L120 330L200 200H168L214 120Z', '#fff35c') +
    T(214, 150, 1, P('M-30 0L-24-34L-10-14L0-40L10-14L24-34L30 0Z', '#ffd54a'), 28) +
    [0, 1, 2].map((i) => flame(130 + i * 22, 200 + i * 6, 1.1)).join('') +
    Array.from({ length: 22 }, (_, i) => C(30 + ((i * 53) % 240), 40 + ((i * 97) % 330), 3, '#ffe27a')).join('') +
    fig(62, 250, 0.55, '#e8453c', 'crown', '#e0a14a', '', 140) +
    fig(246, 310, 0.55, '#3b7ae0', '', '#8b5a3c', '', -40),
  17: () =>
    bg('#2a3f8f', '#b8c8f5', '#b9d8a8') +
    star(150, 72, 38, '#ffe27a', 8) +
    [
      [60, 50],
      [240, 50],
      [40, 110],
      [260, 110],
      [70, 160],
      [230, 160],
      [150, 150],
    ]
      .map(([x, y]) => star(x, y, 11, '#ffe27a', 8))
      .join('') +
    wave(352, '#7fb0ff') +
    tree(244, 336, 0.8, '#5fae5a') +
    C(236, 236, 6, '#fff') +
    P('M232 238L222 244L234 244Z', '#fff') +
    fig(
      130,
      372,
      1.2,
      '#ffd9bf',
      '',
      '#e0a14a',
      P('M-40-20H-28V-4H-40Z', '#e8d9b8') +
        P('M28-20H40V-4H28Z', '#e8d9b8') +
        Lp('M-34-4Q-44 20-40 40', 'stroke="#bfe6ff" stroke-width="4"') +
        [0, 1, 2, 3, 4]
          .map((i) => Lp(`M34 -4q${10 + i * 8} 14 ${16 + i * 10} 34`, 'stroke="#bfe6ff" stroke-width="3"'))
          .join('')
    ),
  18: () =>
    bg('#2a3a7a', '#7a7ad0', '#4a4a8a') +
    mount(60, 300, 140, 100, '#6a6aa8') +
    mount(240, 300, 140, 100, '#6a6aa8') +
    C(150, 100, 48, '#ffe27a') +
    moon(150, 100, 34, '#fff') +
    face(158, 104, 1.2) +
    Array.from({ length: 12 }, (_, i) => Lp(`M${60 + i * 16} ${164 + (i % 3) * 10}v10`, 'stroke="#ffe27a" stroke-width="3"')).join('') +
    P('M40 330V190H80V330ZM220 330V190H260V330Z', '#c4b29b') +
    P('M30 190H90V176H30ZM210 190H270V176H210Z', '#c4b29b') +
    Lp('M150 400Q110 360 170 330Q200 300 150 270Q130 250 150 236', 'stroke="#e8d9b8" stroke-width="16"') +
    dog(70, 352, 0.8) +
    T(232, 352, 0.8, dog(0, 0, 1)) +
    wave(396, '#6aa0e0') +
    C(150, 384, 9, '#ff9f43') +
    Lp('M138 380q-8-10-2-14M162 380q8-10 2-14'),
  19: () =>
    bg('#bde9ff', '#fff2a8', '#8fd08a') +
    sun(150, 86, 42) +
    P('M18 240H282V320H18Z', '#e8d9b8') +
    [258, 280, 300].map((y) => Lp(`M18 ${y - 18}H282`, 'opacity=".4"')).join('') +
    [40, 100, 200, 260]
      .map((x) => C(x, 236, 18, '#ffd54a') + C(x, 236, 8, '#8b5a3c') + Lp(`M${x} 254V320`, 'stroke="#4f9e55" stroke-width="4"'))
      .join('') +
    horse(150, 396, 1.45, '#fff') +
    fig(
      150,
      300,
      0.8,
      '#ffd9bf',
      'wreath',
      '#e0a14a',
      P('M0-100Q10-126 26-118L12-98Z', '#e8453c') +
        Lp('M-24-50L-58-76M24-50L50-84', 'stroke="#ffe2cd" stroke-width="6"') +
        Lp('M50-84V-130', 'stroke-width="3"') +
        P('M50-130H96V-108H50Z', '#e8453c')
    ),
  20: () =>
    bg('#aab8ee', '#dfe8ff', '') +
    cloud(60, 80) +
    cloud(240, 60) +
    mount(40, 340, 140, 110, '#fff') +
    mount(260, 340, 150, 130, '#eef2fb') +
    wave(336, '#6ea8e8') +
    wings(150, 106, 1.6, '#fff') +
    fig(
      150,
      172,
      0.95,
      '#fff',
      'halo',
      '#e0a14a',
      P('M24-60L86-84L88-48Z', '#ffd54a') +
        P('M90-90H138V-58H90Z', '#fff') +
        Lp('M114-86V-62M102-74H126', 'stroke="#e8453c" stroke-width="3"')
    ) +
    [66, 150, 234]
      .map(
        (x, i) =>
          P(`M${x - 28} 392H${x + 28}V362H${x - 28}Z`, '#c8894f') +
          fig(
            x,
            370,
            0.6,
            ['#ffe2cd', '#ffd9bf', '#ffe2cd'][i],
            '',
            '#8b5a3c',
            Lp('M-22-50L-36-84M22-50L36-84', 'stroke="#ffe2cd" stroke-width="6"')
          )
      )
      .join(''),
  21: () =>
    bg('#e2f4d8', '#fff6d0', '') +
    four() +
    ring(150, 214, 88, 134, '#5aa85a', 14) +
    Array.from({ length: 16 }, (_, i) =>
      C(150 + 88 * Math.sin((i * Math.PI) / 8), 214 - 134 * Math.cos((i * Math.PI) / 8), 5, '#e8453c')
    ).join('') +
    P('M126 76Q150 58 174 76Q150 96 126 76Z', '#e8453c') +
    P('M126 352Q150 334 174 352Q150 372 126 352Z', '#e8453c') +
    fig(
      150,
      320,
      1.1,
      '#ffd6e8',
      'wreath',
      '#e0a14a',
      P('M-34-62Q-60-30-30-10Q-10-30 34-60Q60-20 24 0Z', '#8d6fd6') +
        wand(-46, -72, 0.6, 30) +
        wand(46, -84, 0.6, -30)
    ),
};

const SU = [
  ['#bfe6ff', '#e9f8ff', '#8fd0e8', '#8ec5ff'],
  ['#ffe3b8', '#fff5d6', '#e8c27a', '#ff9f43'],
  ['#c9cfe8', '#eef0fa', '#aab4d6', '#c7c9e6'],
  ['#d9f2c8', '#fff7d6', '#8fd08a', '#7bc96f'],
];
const ROWS: Record<number, number[]> = {
  2: [2],
  3: [1, 2],
  4: [2, 2],
  5: [2, 1, 2],
  6: [3, 3],
  7: [3, 1, 3],
  8: [3, 2, 3],
  9: [3, 3, 3],
  10: [3, 2, 2, 3],
};
const cf = (x: number, y: number, s: number) => cup(x, y, s) + flower(x, y - 26 * s, '#fff');
const hand = (x: number, y: number, s = 1) => T(x, y, s, P('M-10 0H10V30H-10Z', '#ffe2cd') + C(0, 34, 10, '#ffe2cd'));
const sea = () => bg('#bfe6ff', '#e9f8ff', '');

const CU: Record<number, () => string> = {
  1: () =>
    sea() +
    mount(60, 310, 140, 100, '#c9d6f2') +
    mount(250, 310, 120, 90, '#dce4f7') +
    wave(312, '#8fd0e8') +
    [60, 110, 200, 240].map((x, i) => C(x, 346 + (i % 2) * 14, 13, '#7bc96f') + flower(x, 346 + (i % 2) * 14, '#fff')).join('') +
    [0, 1, 2, 3, 4].map((i) => Lp(`M${118 + i * 16} 222Q${108 + i * 20} 270 ${112 + i * 19} 318`, 'stroke="#6ec6ff" stroke-width="4"')).join('') +
    cloud(150, 50, 1.5) +
    hand(150, 72) +
    cup(150, 172, 2.2) +
    P('M126 104Q150 80 174 104Q150 114 126 104Z', '#fff') +
    C(176, 98, 6, '#fff') +
    C(150, 122, 7, '#ffe27a') +
    Lp('M150 117V127M145 122H155') +
    star(70, 150, 8, '#fff') +
    star(238, 170, 7, '#fff'),
  2: () =>
    bg('#d9f2c8', '#fff6d6', '#7bc96f') +
    P('M190 270H262V312H190Z', '#e8d9b8') +
    P('M184 270L226 238L268 270Z', '#c4624a') +
    Lp('M150 52V196', 'stroke-width="4"') +
    wings(150, 92, 0.9, '#fff') +
    C(150, 150, 17, '#ffb04a') +
    face(150, 152, 0.8) +
    Lp('M150 196Q126 176 150 156Q174 136 150 116', 'stroke="#4f9e55" stroke-width="3"') +
    fig(92, 380, 1.2, '#e8453c', 'wreath', '#8b5a3c') +
    fig(208, 380, 1.2, '#fff', 'wreath', '#e0a14a') +
    cup(128, 326, 0.8) +
    cup(172, 326, 0.8),
  3: () =>
    bg('#fff3c4', '#d9f2c8', '#7bc96f') +
    tree(36, 340, 1, '#5fae5a') +
    tree(266, 340, 1, '#5fae5a') +
    [60, 150, 236].map((x) => C(x, 392, 13, '#ff9f43') + Lp(`M${x} 380v-6`, 'stroke="#4f9e55" stroke-width="3"')).join('') +
    [0, 1, 2, 3].map((i) => C(110 + i * 26, 394, 6, '#8d6fd6')).join('') +
    ['#ff8fa3', '#8ec5ff', '#ffd54a']
      .map((c, i) =>
        fig(
          76 + i * 74,
          372,
          1.05,
          c,
          'wreath',
          '#8b5a3c',
          cup(i === 1 ? 0 : i ? -22 : 22, -130, 0.6) +
            Lp(i === 1 ? 'M-22-52L-8-100' : 'M22-52L12-100', 'stroke="#ffe2cd" stroke-width="6"')
        )
      )
      .join(''),
  4: () =>
    bg('#d9f2c8', '#fff6d6', '#a8d98b') +
    tree(70, 350, 1.6, '#4f9e55') +
    fig(118, 374, 1.2, '#3b7ae0', 'band', '#8b5a3c', Lp('M-24-40Q0-28 24-40', 'stroke="#ffe2cd" stroke-width="7"')) +
    cup(196, 382, 0.7) +
    cup(226, 382, 0.7) +
    cup(211, 356, 0.7) +
    cloud(240, 84, 1.2) +
    hand(242, 104, 0.9) +
    cup(242, 182, 0.9),
  5: () =>
    bg('#aeb9d6', '#d8deee', '#8fa0b8') +
    mount(60, 300, 130, 100, '#aab4c8') +
    P('M230 300V210H246V196H258V210H274V300Z', '#c4b29b') +
    wave(318, '#6ea8e8') +
    P('M18 300H282V318H18Z', '#8b6a4c') +
    cup(206, 350, 0.8) +
    cup(238, 350, 0.8) +
    fig(150, 384, 1.3, '#2d2d3f', 'hood', '#2d2d3f') +
    T(56, 366, 0.8, cup(0, 0, 1), 75) +
    T(98, 376, 0.8, cup(0, 0, 1), -80) +
    T(30, 380, 0.8, cup(0, 0, 1), 80) +
    [0, 1, 2].map((i) => Lp(`M${42 + i * 30} 384q6 6 14 4`, 'stroke="#e8453c" stroke-width="4"')).join(''),
  6: () =>
    bg('#ffe9b8', '#fff6d6', '#a8d98b') +
    P('M170 230H274V316H170Z', '#e8d9b8') +
    P('M160 230L222 190L284 230Z', '#c4624a') +
    fig(250, 316, 0.42, '#8b5a3c', 'helm') +
    P('M18 316H282V336H18Z', '#c4b29b') +
    [50, 95, 140, 185, 230].map((x) => cf(x, 306, 0.7)).join('') +
    fig(96, 392, 0.9, '#ffd54a', 'band', '#8b5a3c', cf(34, -30, 0.5)) +
    fig(190, 396, 0.65, '#ff8fa3', 'band', '#e0a14a'),
  7: () =>
    bg('#7a6aa8', '#c9b6f2', '') +
    stars(8, '#fff') +
    ([
      [150, 70, '#ffe2cd'],
      [232, 84, '#fff'],
      [90, 150, '#4f9e55'],
      [190, 160, '#c4b29b'],
      [262, 176, '#ff6b81'],
      [130, 250, '#7bc96f'],
      [222, 262, '#e8453c'],
    ] as [number, number, string][])
      .map(([x, y, c]) => cloud(x, y + 26, 0.8) + cup(x, y, 0.8) + C(x, y - 20, 7, c))
      .join('') +
    T(70, 396, 1.3, P('M-26 0Q-32-44-15-62H15Q32-44 26 0Z', '#2d2d3f') + C(0, -80, 21, '#2d2d3f')),
  8: () =>
    bg('#2a3a7a', '#7a7ad0', '#6a6aa8') +
    C(150, 82, 34, '#2a2a4a') +
    ring(150, 82, 40, 40, '#ffe27a', 5) +
    mount(60, 330, 130, 130, '#5a5a98') +
    mount(240, 330, 140, 150, '#6a6aa8') +
    wave(344, '#6a8fe0') +
    [50, 90, 130, 170, 210].map((x) => cup(x, 360, 0.6)).join('') +
    [70, 110, 150].map((x) => cup(x, 322, 0.6)).join('') +
    fig(240, 380, 1.05, '#e8453c', 'hood', '#8b5a3c', Lp('M34-130V8', 'stroke-width="4"')) +
    stars(6, '#fff'),
  9: () =>
    bg('#fff3c4', '#ffe9a8', '') +
    P('M30 150H270V280H30Z', '#6a8fe0') +
    P('M30 150Q150 100 270 150Z', '#6a8fe0') +
    Array.from({ length: 9 }, (_, i) => cup(50 + i * 25, 216 + (i - 4) * (i - 4) * 4, 0.7)).join('') +
    P('M24 290H276V310H24Z', '#8d6fd6') +
    fig(
      150,
      392,
      1.5,
      '#e8453c',
      '',
      '#8b5a3c',
      P('M-18-98H18L12-118H-12Z', '#e8453c') +
        P('M-14-70Q0-44 14-70Z', '#8b5a3c') +
        Lp('M-26-38H26', 'stroke="#ffe2cd" stroke-width="8"')
    ),
  10: () =>
    bg('#cfeaff', '#fff6d6', '#8fd08a') +
    [0, 1, 2, 3]
      .map(
        (i) =>
          `<path d="M${34 + i * 9} 270A${116 - i * 9} ${116 - i * 9} 0 0 1 ${266 - i * 9} 270" stroke="${
            ['#ff8fa3', '#ffd54a', '#7bc96f', '#6ec6ff'][i]
          }" stroke-width="8" fill="none" opacity=".7"/>`
      )
      .join('') +
    Array.from({ length: 10 }, (_, i) =>
      cup(150 + 106 * Math.cos(Math.PI * (1 + i / 9)), 250 + 106 * Math.sin(Math.PI * (1 + i / 9)), 0.45)
    ).join('') +
    P('M218 320H276V356H218Z', '#e8d9b8') +
    P('M212 320L247 296L282 320Z', '#c4624a') +
    wave(392, '#8fd0e8') +
    fig(112, 384, 0.95, '#e8453c', '', '#8b5a3c', Lp('M-22-50L-36-86M30-50L50-80', 'stroke="#ffe2cd" stroke-width="6"')) +
    fig(184, 384, 0.95, '#3b7ae0', '', '#e0a14a', Lp('M-30-50L-50-80M22-50L36-86', 'stroke="#ffe2cd" stroke-width="6"')) +
    fig(66, 398, 0.45, '#ffd54a', 'band') +
    fig(232, 398, 0.45, '#ff8fa3', 'band'),
  11: () =>
    sea() +
    wave(300, '#6ea8e8') +
    hill(352, '#a8d98b') +
    fig(
      150,
      384,
      1.45,
      '#8ec5ff',
      'hat',
      '#8b5a3c',
      [-18, -4, 12].map((x, i) => flower(x, -30 + i * 7, '#fff')).join('') +
        P('M26-46H34V-36H26Z', '#ffe2cd') +
        cup(40, -62, 0.75) +
        P('M32-92Q44-110 58-94Q46-86 32-92Z', '#ff9f43')
    ),
  12: () =>
    bg('#d9f2c8', '#fff6d6', '#a8d98b') +
    mount(240, 310, 120, 90, '#c9d6f2') +
    wave(340, '#8fd0e8') +
    horse(130, 388, 1.6, '#fff') +
    wings(120, 198, 0.3, '#fff') +
    fig(122, 308, 0.9, '#cfd8e3', 'helm', '#8b5a3c', P('M-22-60H22V-8H-22Z', '#e8453c') + flower(0, -34, '#ffd54a')) +
    cup(196, 248, 1.1),
  13: () =>
    sea() +
    wave(318, '#6ea8e8') +
    P('M18 340H282V400H18Z', '#e8d9b8') +
    Array.from({ length: 14 }, (_, i) => C(30 + i * 18, 350 + (i % 3) * 14, 6, '#aab4c8')).join('') +
    throne(150, 384, 150, 270, '#e8d9b8') +
    C(96, 204, 10, '#fff') +
    C(204, 204, 10, '#fff') +
    fig(
      150,
      384,
      1.4,
      '#6ec6ff',
      'crown',
      '#e0a14a',
      cup(38, -58, 0.9) + wings(38, -76, 0.28, '#fff') + Lp('M24-44L34-62', 'stroke="#ffe2cd" stroke-width="6"')
    ),
  14: () =>
    sea() +
    wave(240, '#6ea8e8') +
    P('M48 200Q62 184 78 200Q62 212 48 200Z', '#ff9f43') +
    P('M214 224H262L254 242H222Z', '#8b5a3c') +
    P('M238 190V224L258 218Z', '#fff') +
    P('M70 340H230V400H70Z', '#8fd0e8') +
    throne(150, 376, 130, 220, '#e8d9b8') +
    fig(
      150,
      376,
      1.4,
      '#3b7ae0',
      'crown',
      '#cfcfcf',
      P('M-14-70Q0-42 14-70Z', '#eee') +
        Lp('M-46-40V-112', 'stroke-width="4"') +
        C(-46, -118, 6, '#ffd54a') +
        cup(42, -54, 0.8) +
        P('M-8-54H8L0-40Z', '#ff9f43')
    ),
};

const des = () =>
  bg('#ffe9b8', '#ffd88a', '#e8c27a') +
  [
    [60, 330, 110],
    [230, 330, 150],
    [150, 330, 70],
  ]
    .map(([x, y, w]) => P(`M${x - w / 2} ${y}L${x} ${y - w * 0.8}L${x + w / 2} ${y}Z`, '#e0b36a'))
    .join('') +
  C(236, 64, 18, '#fff2a8');

const cat = (x: number, y: number, s: number) =>
  T(
    x,
    y,
    s,
    P('M-18-4Q-18-24 0-24Q18-24 18-4Z', '#2d2d3f') +
      C(10, -32, 9, '#2d2d3f') +
      P('M4-39L7-31L10-41Z', '#2d2d3f') +
      P('M-18-6Q-34-10-30-26', '#2d2d3f')
  );

const WA: Record<number, () => string> = {
  1: () =>
    bg('#d9f2c8', '#fff3c4', '#8fd08a') +
    mount(60, 320, 130, 120, '#c9d6f2') +
    P('M196 250H264V300H196Z', '#c4b29b') +
    P('M192 250H208V230H222V250H240V230H254V250H268V300H192Z', '#c4b29b') +
    hill(310, '#8fd08a') +
    wave(350, '#8fd0e8') +
    cloud(150, 50, 1.5) +
    hand(150, 72) +
    wand(150, 176, 2.4, 0) +
    Array.from({ length: 14 }, (_, i) =>
      P(`M${50 + ((i * 47) % 210)} ${120 + ((i * 61) % 200)}q6-8 12 0q-6 8-12 0z`, '#7bc96f')
    ).join(''),
  2: () =>
    bg('#bfe6ff', '#ffe9b8', '') +
    wave(250, '#8fd0e8') +
    hill(270, '#8fd08a') +
    P('M18 300H282V400H18Z', '#c4b29b') +
    [28, 78, 128, 178, 228, 276].map((x) => P(`M${x - 14} 300V280H${x + 14}V300Z`, '#c4b29b')).join('') +
    wand(52, 330, 1.6, 0) +
    fig(
      190,
      300,
      1.3,
      '#e8453c',
      'band',
      '#8b5a3c',
      C(-42, -40, 12, '#6ec6ff') + Lp('M-54-40H-30', 'stroke-width="2"') + wand(42, -40, 1, 0)
    ),
  3: () =>
    bg('#ffd9a8', '#ffe9c8', '') +
    mount(60, 300, 130, 100, '#e8b66a') +
    mount(240, 300, 120, 90, '#e8b66a') +
    wave(310, '#8fd0e8') +
    [208, 100]
      .map((x) => P(`M${x - 16} 290H${x + 16}L${x + 10} 302H${x - 10}Z`, '#8b5a3c') + P(`M${x} 262V290L${x + 16} 284Z`, '#fff'))
      .join('') +
    P('M18 340H282V400H18Z', '#c8894f') +
    wand(50, 372, 1.5, 0) +
    wand(250, 372, 1.5, 0) +
    T(
      150,
      392,
      1.4,
      P('M-26 0Q-32-44-15-62H15Q32-44 26 0Z', '#e8453c') +
        C(0, -80, 21, '#ffe2cd') +
        P('M-23-80Q-24-108 0-106Q24-108 23-80Q12-90 0-88Q-12-90-23-80Z', '#8b5a3c') +
        wand(30, -40, 1, 0)
    ),
  4: () =>
    bg('#bfe6ff', '#fff3c4', '#8fd08a') +
    P('M104 200H196V310H104Z', '#c4b29b') +
    P('M98 200H110V182H122V200H132V182H144V200H156V182H168V200H180V182H192V200H204V310H98Z', '#c4b29b') +
    [50, 110, 190, 250].map((x) => wand(x, 300, 2.3, 0)).join('') +
    Lp('M50 170Q80 230 110 170Q150 240 190 170Q220 230 250 170', 'stroke="#4f9e55" stroke-width="7"') +
    [50, 80, 110, 150, 190, 220, 250].map((x, i) => flower(x, i % 2 ? 206 : 176, ['#e8453c', '#ffd54a', '#fff'][i % 3])).join('') +
    fig(112, 392, 1, '#fff', 'wreath', '#8b5a3c', flower(30, -100, '#ff6b81') + Lp('M18-50L30-96', 'stroke="#ffe2cd" stroke-width="6"')) +
    fig(188, 392, 1, '#e8453c', 'wreath', '#e0a14a', flower(-30, -100, '#ffd54a') + Lp('M-18-50L-30-96', 'stroke="#ffe2cd" stroke-width="6"')),
  5: () =>
    bg('#bfe6ff', '#fff3c4', '#e0c07a') +
    (
      [
        ['#e8453c', 30],
        ['#3b7ae0', -20],
        ['#7bc96f', 10],
        ['#ffd54a', -35],
        ['#8d6fd6', 25],
      ] as [string, number][]
    )
      .map(([c, r], i) =>
        fig(
          46 + i * 52,
          388,
          0.85,
          c,
          ['band', 'wreath', 'hat', 'band', 'wreath'][i],
          ['#8b5a3c', '#e0a14a', '#5a3a2c'][i % 3],
          wand(30, -96, 1, r)
        )
      )
      .join(''),
  6: () =>
    bg('#bfe6ff', '#fff3c4', '#a8d98b') +
    [22, 58, 96, 244, 280]
      .map(
        (x, i) =>
          fig(x, 398, 0.5, ['#ff8fa3', '#3b7ae0', '#8d6fd6', '#7bc96f', '#ffd54a'][i], 'band') +
          wand(x + 8, 350, 0.8, [10, -10, 6, 8, -12][i])
      )
      .join('') +
    horse(150, 372, 1.6, '#fff') +
    fig(
      142,
      292,
      0.9,
      '#7bc96f',
      'wreath',
      '#8b5a3c',
      P('M-30 0Q-40-50-16-64L-16 0Z', '#e8453c') + wand(42, -70, 1.3, 0) + ring(48, -130, 9, 9, '#4f9e55', 5)
    ),
  7: () =>
    bg('#d9f2c8', '#fff3c4', '#8fd08a') +
    P('M18 400V240Q150 190 282 270V400Z', '#8fd08a') +
    [
      [40, 396, -8],
      [88, 400, 5],
      [130, 400, -4],
      [200, 402, 6],
      [245, 398, -6],
      [278, 402, 4],
    ]
      .map(([x, y, r]) => wand(x, y, 1.8, r))
      .join('') +
    fig(168, 256, 1.15, '#7bc96f', 'band', '#8b5a3c', wand(36, -60, 1.2, -8)),
  8: () =>
    bg('#6ea8ff', '#cfe8ff', '#a8d98b') +
    cloud(70, 60) +
    wave(352, '#8fd0e8') +
    P('M220 330H270V366H220Z', '#e8d9b8') +
    P('M214 330L245 306L276 330Z', '#c4624a') +
    Array.from({ length: 8 }, (_, i) => wand(40 + i * 26, 100 + i * 22, 1.6, 62)).join(''),
  9: () =>
    bg('#bfd2e8', '#e8eef7', '#9ab59a') +
    Array.from({ length: 8 }, (_, i) => wand(36 + i * 30, 336, 1.8, 0)).join('') +
    fig(
      150,
      396,
      1.45,
      '#e8a04a',
      '',
      '#8b5a3c',
      P('M-23-104H23V-94H-23Z', '#fff') +
        P('M-12-78Q0-60 12-78Z', '#fff') +
        Lp('M-24-40H24', 'stroke="#ffe2cd" stroke-width="7"') +
        wand(46, -80, 1.9, 0)
    ),
  10: () =>
    bg('#ffe9b8', '#fff3c4', '#8fd08a') +
    [
      [210, 330],
      [246, 320],
      [270, 336],
    ]
      .map(([x, y]) => P(`M${x - 18} ${y}H${x + 18}V${y + 34}H${x - 18}Z`, '#e8d9b8') + P(`M${x - 22} ${y}L${x} ${y - 20}L${x + 22} ${y}Z`, '#c4624a'))
      .join('') +
    Array.from({ length: 10 }, (_, i) => wand(70 + i * 9, 310 + i * 2, 1.7, -14)).join('') +
    fig(100, 396, 1.3, '#e8a04a', 'band', '#8b5a3c', Lp('M24-46L52-20', 'stroke="#ffe2cd" stroke-width="7"')),
  11: () =>
    des() +
    fig(
      150,
      384,
      1.45,
      '#ffd54a',
      'band',
      '#8b5a3c',
      P('M6-100Q22-130 40-120Q28-110 12-98Z', '#e8453c') +
        flame(0, -26, 0.9) +
        flame(-14, -12, 0.6) +
        flame(14, -12, 0.6) +
        wand(38, -84, 1.3, 0)
    ),
  12: () =>
    des() +
    T(150, 382, 1.7, horse(0, 0, 1, '#b8683c'), -18) +
    fig(132, 296, 0.9, '#cfd8e3', 'helm', '#8b5a3c', P('M-22-60H22V-8H-22Z', '#ffd54a') + flame(0, -34, 0.9)) +
    wand(206, 250, 1.7, 14),
  13: () =>
    des() +
    throne(150, 384, 150, 280, '#ffd54a') +
    lion(84, 236, 0.5) +
    lion(216, 236, 0.5) +
    cat(76, 396, 0.8) +
    fig(
      150,
      384,
      1.4,
      '#ffd54a',
      'crown',
      '#8b5a3c',
      C(-40, -66, 10, '#ffd54a') + C(-40, -66, 4, '#8b5a3c') + wand(44, -70, 1.2, 0)
    ),
  14: () =>
    des() +
    throne(150, 384, 150, 290, '#e8453c') +
    lion(82, 236, 0.5) +
    lion(218, 236, 0.5) +
    flame(64, 394, 1.6) +
    fig(
      150,
      384,
      1.45,
      '#e8453c',
      'crown',
      '#8b5a3c',
      P('M-14-70Q0-44 14-70Z', '#8b5a3c') + P('M-30 0Q-40-50-16-64L-16 0Z', '#ff9f43') + wand(-46, -60, 1.4, 0)
    ),
};

const sk = () => bg('#9fd8ff', '#e8f6ff', '#8fd08a') + cloud(60, 80, 1.2) + cloud(250, 130);
const dk = () => bg('#6a7090', '#c9cfe8', '') + cloud(70, 60, 1.5) + cloud(230, 90, 1.6);

const SWD: Record<number, () => string> = {
  1: () =>
    bg('#c9cfe8', '#eef0fa', '') +
    mount(60, 330, 140, 140, '#aab4c8') +
    mount(240, 330, 150, 170, '#b8c2d8') +
    cloud(150, 376, 1.7) +
    sword(150, 318, 1.6, 0) +
    T(150, 356, 1, P('M-10 0H10V30H-10Z', '#ffe2cd') + C(0, 34, 10, '#ffe2cd'), 180) +
    T(150, 164, 1, P('M-18 8L-20-10L-9-2L0-14L9-2L20-10L18 8Z', '#ffd54a')) +
    Lp('M128 190Q112 160 126 136M172 190Q188 160 174 136', 'stroke="#4f9e55" stroke-width="4"') +
    Array.from({ length: 6 }, (_, i) => C(60 + ((i * 43) % 190), 110 + ((i * 37) % 90), 3.5, '#ffe27a')).join(''),
  2: () =>
    bg('#c9cfe8', '#eef0fa', '') +
    wave(300, '#9fb8e8') +
    [
      [50, 300, 60, 36],
      [250, 310, 70, 44],
      [200, 330, 40, 24],
    ]
      .map(([x, y, w, h]) => P(`M${x - w / 2} ${y}L${x} ${y - h}L${x + w / 2} ${y}Z`, '#8a8a9a'))
      .join('') +
    moon(232, 74, 22) +
    P('M84 344H216V362H84Z', '#c4b29b') +
    fig(150, 346, 1.25, '#fff', '', '#8b5a3c', P('M-22-84H22V-72H-22Z', '#fff') + Lp('M-24-40H24', 'stroke="#ffe2cd" stroke-width="7"')) +
    sword(112, 300, 1.3, 62) +
    sword(188, 300, 1.3, -62),
  3: () =>
    dk() +
    rain(18) +
    P('M150 290C90 232 80 160 126 134Q150 124 150 156Q150 124 174 134C220 160 210 232 150 290Z', '#ff6b81') +
    sword(150, 170, 1.6, 0) +
    sword(108, 184, 1.4, -30) +
    sword(192, 184, 1.4, 30),
  4: () =>
    bg('#e8d9b8', '#d9c7a0', '') +
    P('M96 40H204V190Q150 150 96 190Z', '#8d6fd6') +
    (
      [
        [120, 70, '#ffd54a'],
        [180, 70, '#e8453c'],
        [150, 110, '#6ec6ff'],
        [150, 150, '#7bc96f'],
      ] as [number, number, string][]
    )
      .map(([x, y, c]) => C(x, y, 12, c))
      .join('') +
    [0, 1, 2].map((i) => sword(110 + i * 40, 240, 0.8, 180)).join('') +
    P('M36 308H264V366H36Z', '#cfcfd8') +
    P('M56 290H244V310H56Z', '#aab4c8') +
    C(70, 280, 11, '#ffe2cd') +
    Lp('M118 284h24', 'stroke-width="4"') +
    sword(150, 380, 0.9, 90),
  5: () =>
    dk() +
    wave(318, '#7a90b8') +
    hill(350, '#8fd08a') +
    sword(190, 392, 0.8, 80) +
    sword(222, 396, 0.8, 100) +
    fig(
      100,
      380,
      1.4,
      '#8d6fd6',
      'band',
      '#8b5a3c',
      sword(40, -70, 0.9, 0) + sword(54, -44, 0.8, 12) + sword(-38, -66, 0.8, -14) + P('M-6-62Q4-54 12-62', '#8d6fd6')
    ) +
    fig(232, 326, 0.65, '#3b7ae0', 'hood') +
    fig(264, 334, 0.5, '#7bc96f', 'hood'),
  6: () =>
    bg('#9fb8e8', '#c9cfe8', '') +
    wave(300, '#6a8fe0') +
    P('M150 300H282V400H150Z', '#bfe6ff') +
    fig(124, 370, 0.9, '#8d6fd6', 'hood') +
    fig(160, 376, 0.55, '#8d6fd6', 'hood') +
    fig(224, 356, 0.9, '#4a4a6a', 'hood', '#2d2d3f', Lp('M36-100L70 30', 'stroke-width="4"')) +
    P('M52 358H252L226 396H80Z', '#8b5a3c') +
    [96, 118, 140, 162, 184, 206].map((x) => sword(x, 364, 0.7, 0)).join(''),
  7: () =>
    bg('#ffe9b8', '#fff3c4', '#e0c07a') +
    P('M26 300L72 240L118 300Z', '#e8453c') +
    P('M70 300L118 252L166 300Z', '#fff') +
    fig(40, 330, 0.45, '#3b7ae0', 'helm') +
    fig(150, 320, 0.45, '#7bc96f', 'helm') +
    sword(96, 392, 1.1, 0) +
    sword(66, 396, 1.1, 0) +
    fig(
      214,
      384,
      1.35,
      '#e8a04a',
      'band',
      '#8b5a3c',
      [
        [-30, -70, -12],
        [-16, -76, 0],
        [0, -72, 8],
        [20, -66, 16],
        [34, -60, 24],
      ]
        .map(([x, y, r]) => sword(x, y, 0.65, r))
        .join('')
    ),
  8: () =>
    bg('#c9cfe8', '#eef0fa', '') +
    mount(240, 300, 150, 120, '#aab4c8') +
    P('M214 210H266V300H214Z', '#c4b29b') +
    wave(318, '#9fb8e8') +
    hill(354, '#c4b29b') +
    fig(
      150,
      388,
      1.3,
      '#e8453c',
      '',
      '#8b5a3c',
      P('M-22-84H22V-72H-22Z', '#fff') + Lp('M-26-34H26M-24-18H24', 'stroke="#c8894f" stroke-width="4"')
    ) +
    [
      [60, 392],
      [96, 384],
      [204, 384],
      [240, 392],
      [44, 350],
      [256, 350],
      [124, 398],
      [176, 398],
    ]
      .map(([x, y]) => sword(x, y, 1.2, 0))
      .join(''),
  9: () =>
    bg('#1f1830', '#3a2a4a', '') +
    stars(8, '#ffe27a') +
    Array.from({ length: 9 }, (_, i) => sword(40 + i * 27, 128, 0.75, 0)).join('') +
    P('M40 330H260V392H40Z', '#8d6fd6') +
    [70, 120, 170, 220].map((x, i) => flower(x, 360, ['#e8453c', '#ffd54a'][i % 2])).join('') +
    fig(118, 340, 1.3, '#fff', '', '#8b5a3c', Lp('M-24-50L-12-72M24-50L12-72', 'stroke="#ffe2cd" stroke-width="7"')),
  10: () =>
    bg('#1f1830', '#2a2f5c', '') +
    P('M18 330H282V400H18Z', '#6a7ab8') +
    P('M18 322H282V334H18Z', '#ffd54a') +
    sun(150, 332, 32) +
    P('M18 370H282V400H18Z', '#4a5a8a') +
    P('M50 372Q150 344 250 372V392H50Z', '#e8453c') +
    P('M50 380Q150 362 250 380V392H50Z', '#ffd54a') +
    C(266, 380, 13, '#ffe2cd') +
    P('M255 372Q268 360 280 374Z', '#8b5a3c') +
    Array.from({ length: 10 }, (_, i) => sword(70 + i * 18, 372 - Math.abs(i - 4.5) * 2, 0.9, (i - 4.5) * 3)).join(''),
  11: () =>
    sk() +
    tree(246, 332, 0.8, '#5fae5a') +
    P('M70 140Q82 126 94 140Q82 136 70 140Z', '#fff') +
    P('M196 100Q206 88 218 100Q206 96 196 100Z', '#fff') +
    fig(150, 384, 1.45, '#8ec5ff', 'hat', '#8b5a3c', sword(40, -62, 1.3, 0)),
  12: () =>
    sk() +
    Lp('M240 330Q250 280 220 250', 'stroke="#4f9e55" stroke-width="8"') +
    T(130, 388, 1.6, horse(0, 0, 1, '#fff'), -10) +
    fig(130, 300, 0.9, '#cfd8e3', 'helm', '#8b5a3c', P('M-22-60H22V-8H-22Z', '#e8453c')) +
    sword(206, 242, 1.7, 10),
  13: () =>
    sk() +
    throne(150, 384, 150, 270, '#e8d9b8') +
    wings(96, 230, 0.25, '#8ec5ff') +
    wings(204, 230, 0.25, '#ffb27a') +
    fig(150, 384, 1.4, '#6ec6ff', 'crown', '#8b5a3c', sword(42, -70, 1.3, 0) + Lp('M-24-44L-44-80', 'stroke="#ffe2cd" stroke-width="6"')),
  14: () =>
    sk() +
    throne(150, 384, 150, 280, '#e8d9b8') +
    wings(92, 236, 0.25, '#8ec5ff') +
    wings(208, 236, 0.25, '#ffb27a') +
    fig(
      150,
      384,
      1.45,
      '#3b7ae0',
      'crown',
      '#8b5a3c',
      P('M-14-70Q0-44 14-70Z', '#eee') + P('M-30 0Q-40-50-16-64L-16 0Z', '#e8453c') + sword(44, -70, 1.35, 0)
    ),
};

const gd = () =>
  bg('#d9f2c8', '#fff7d6', '#8fd08a') + mount(70, 300, 130, 100, '#c9d6f2') + mount(240, 300, 120, 90, '#dce4f7');

const PEN: Record<number, () => string> = {
  1: () =>
    gd() +
    P('M40 400V230Q150 90 260 230V400H220V240Q150 140 80 240V400Z', '#4f9e55') +
    [60, 90, 210, 240, 70, 230].map((x, i) => flower(x, 260 + i * 18, ['#fff', '#ff6b81'][i % 2])).join('') +
    Lp('M120 400Q150 340 130 300', 'stroke="#e8d9b8" stroke-width="14"') +
    cloud(150, 48, 1.4) +
    hand(150, 70) +
    coin(150, 172, 2.4) +
    [60, 100, 200, 240].map((x, i) => flower(x, 388, i % 2 ? '#fff' : '#e8453c')).join(''),
  2: () =>
    bg('#bfe6ff', '#e9f8ff', '') +
    wave(270, '#6ea8e8') +
    wave(300, '#8fd0e8') +
    P('M40 250H80L74 264H46Z', '#8b5a3c') +
    P('M60 226V250L78 244Z', '#fff') +
    P('M220 240H264L258 254H226Z', '#8b5a3c') +
    P('M240 214V240L258 234Z', '#fff') +
    hill(380, '#8fd08a') +
    Lp('M80 315C110 270 190 330 220 276', 'stroke="#e8453c" stroke-width="4"') +
    fig(150, 384, 1.3, '#e8453c', 'hat', '#8b5a3c', coin(-54, -50, 0.7) + coin(54, -80, 0.7)),
  3: () =>
    bg('#c9cfe8', '#e8e2d0', '') +
    P('M40 400V200Q150 30 260 200V400Z', '#d9d2c0') +
    coin(150, 100, 0.6) +
    coin(100, 150, 0.5) +
    coin(200, 150, 0.5) +
    P('M30 336H270V356H30Z', '#c8894f') +
    fig(150, 336, 1.15, '#3b7ae0', 'band', '#8b5a3c', Lp('M28-40L48-62', 'stroke-width="5"')) +
    fig(62, 396, 0.8, '#8a6a5c', 'hood', '#8b5a3c', P('M20-44H44V-18H20Z', '#fff')) +
    fig(240, 396, 0.8, '#e8453c', 'crown', '#8b5a3c'),
  4: () =>
    bg('#bfe6ff', '#e9f8ff', '#8fd08a') +
    [
      [30, 280, 40, 60],
      [78, 250, 40, 90],
      [210, 260, 44, 80],
      [256, 276, 36, 64],
    ]
      .map(([x, y, w, h]) => P(`M${x} ${y + h}V${y}H${x + w}V${y + h}Z`, '#c4b29b'))
      .join('') +
    P('M92 346H208V376H92Z', '#c8894f') +
    coin(150, 196, 0.6) +
    coin(116, 396, 0.7) +
    coin(184, 396, 0.7) +
    fig(150, 372, 1.35, '#e8453c', 'crown', '#8b5a3c', coin(0, -26, 0.8)),
  5: () =>
    bg('#2a3a7a', '#8a90b8', '#e8eefc') +
    P('M50 30H250V260H50Z', '#c4b29b') +
    P('M96 54H204V220Q150 190 96 220Z', '#ffd54a') +
    [
      [150, 92],
      [122, 130],
      [178, 130],
      [134, 168],
      [166, 168],
    ]
      .map(([x, y]) => coin(x, y, 0.4))
      .join('') +
    stars(10, '#fff') +
    P('M18 330H282V400H18Z', '#e8eefc') +
    fig(
      100,
      386,
      1.15,
      '#8a6a5c',
      'hood',
      '#8b5a3c',
      Lp('M-36-70L-44 0', 'stroke-width="4"') + P('M-23-104H23V-94H-23Z', '#fff')
    ) +
    fig(196, 392, 0.95, '#6a5a7a', 'hood'),
  6: () =>
    bg('#ffe9b8', '#fff3c4', '#c8b090') +
    [
      [90, 60],
      [150, 60],
      [210, 60],
      [110, 110],
      [190, 110],
    ]
      .map(([x, y]) => coin(x, y, 0.55))
      .join('') +
    fig(
      150,
      356,
      1.4,
      '#8d6fd6',
      'band',
      '#8b5a3c',
      coin(-40, -30, 0.4) +
        Lp('M30-90H72M51-90V-50') +
        P('M24-50Q32-38 40-50Z', '#ffd54a') +
        P('M62-50Q70-38 78-50Z', '#ffd54a')
    ) +
    fig(66, 396, 0.6, '#8a6a5c', 'hood') +
    fig(236, 396, 0.6, '#6a5a7a', 'hood'),
  7: () =>
    gd() +
    C(210, 300, 52, '#4f9e55') +
    [
      [176, 268],
      [210, 244],
      [244, 276],
      [196, 300],
      [232, 322],
      [178, 324],
      [252, 236],
    ]
      .map(([x, y]) => coin(x, y, 0.45))
      .join('') +
    fig(84, 392, 1.3, '#7bc96f', 'band', '#8b5a3c', Lp('M36-120L66 0', 'stroke-width="5"') + P('M60-4H82L74 6H64Z', '#aab4c8')),
  8: () =>
    bg('#ffe9b8', '#fff3c4', '#c8b090') +
    P('M200 250H270V300H200Z', '#c4b29b') +
    P('M196 250L235 222L274 250Z', '#c4624a') +
    P('M226 90H244V340H226Z', '#8b5a3c') +
    [
      [235, 110],
      [235, 150],
      [235, 190],
      [235, 230],
      [235, 270],
      [235, 310],
    ]
      .map(([x, y]) => coin(x, y, 0.42))
      .join('') +
    P('M30 340H200V360H30Z', '#c8894f') +
    coin(70, 326, 0.5) +
    coin(150, 322, 0.6) +
    fig(112, 340, 1.15, '#e8a04a', 'band', '#8b5a3c', Lp('M30-40L50-60', 'stroke-width="5"')),
  9: () =>
    gd() +
    P('M170 150H250V230H170Z', '#c4b29b') +
    P('M164 150L210 118L256 150Z', '#c4624a') +
    [0, 1, 2]
      .map((r) =>
        Array.from(
          { length: 3 },
          (_, c) => coin(50 + c * 80 + r * 10, 130 + r * 60, 0.42) + C(70 + c * 80 + r * 10, 150 + r * 60, 5, '#8d6fd6')
        ).join('')
      )
      .join('') +
    C(228, 396, 6, '#c8894f') +
    fig(
      140,
      386,
      1.4,
      '#ffd54a',
      'band',
      '#e0a14a',
      C(46, -60, 8, '#8b5a3c') +
        P('M40-70Q46-84 54-70Z', '#e8453c') +
        Lp('M24-50L44-62', 'stroke="#ffe2cd" stroke-width="6"') +
        P('M-23-104H23V-92H-23Z', '#fff')
    ),
  10: () =>
    bg('#bfe6ff', '#fff3c4', '#8fd08a') +
    P('M30 400V210Q150 60 270 210V400H240V220Q150 100 60 220V400Z', '#c4b29b') +
    [
      [150, 48],
      [104, 88],
      [196, 88],
      [104, 138],
      [196, 138],
      [150, 110],
      [150, 160],
      [70, 180],
      [230, 180],
      [150, 210],
    ]
      .map(([x, y]) => coin(x, y, 0.42))
      .join('') +
    fig(76, 384, 1.25, '#8d6fd6', 'hood', '#eee') +
    dog(132, 396, 0.7) +
    fig(204, 384, 1, '#e8453c', 'band') +
    fig(244, 384, 1, '#3b7ae0', 'band') +
    fig(176, 398, 0.5, '#ffd54a', 'band'),
  11: () =>
    gd() +
    [0, 1, 2, 3, 4].map((i) => Lp(`M18 ${330 + i * 14}Q150 ${316 + i * 14} 282 ${330 + i * 14}`, 'stroke="#a07040" stroke-width="3"')).join('') +
    tree(240, 330, 0.8, '#5fae5a') +
    [50, 90, 220].map((x) => flower(x, 380, '#fff')).join('') +
    fig(150, 380, 1.4, '#e8453c', 'band', '#8b5a3c', Lp('M-24-50L-8-100M24-50L8-100', 'stroke="#ffe2cd" stroke-width="6"') + coin(0, -130, 0.7)),
  12: () =>
    gd() +
    [0, 1, 2, 3].map((i) => Lp(`M18 ${340 + i * 16}Q150 ${326 + i * 16} 282 ${340 + i * 16}`, 'stroke="#a07040" stroke-width="3"')).join('') +
    horse(130, 388, 1.6, '#2d2d3f') +
    fig(130, 300, 0.9, '#2d2d3f', 'helm', '#8b5a3c') +
    coin(206, 252, 1.05),
  13: () =>
    gd() +
    [30, 70, 110, 150, 190, 230, 270].map((x, i) => flower(x, 60 + (i % 2) * 30, '#e8453c')).join('') +
    throne(150, 384, 150, 270, '#e8d9b8') +
    C(150, 220, 11, '#c8b090') +
    fig(150, 384, 1.4, '#e8453c', 'crown', '#8b5a3c', coin(0, -18, 0.85)) +
    T(
      230,
      396,
      0.8,
      P('M-14-4Q-14-20 0-20Q14-20 14-4Z', '#fff') + C(10, -24, 7, '#fff') + Lp('M8-30V-46M14-30V-44')
    ) +
    flower(60, 390, '#e8453c'),
  14: () =>
    gd() +
    P('M40 150H120V290H40Z', '#c4b29b') +
    P('M34 150L80 116L126 150Z', '#c4624a') +
    throne(150, 384, 150, 290, '#e8d9b8') +
    ram(92, 236) +
    ram(208, 236) +
    fig(
      150,
      384,
      1.45,
      '#8d6fd6',
      'crown',
      '#8b5a3c',
      [-16, 0, 16].map((x, i) => C(x, -30 + i * 4, 4, '#4f9e55')).join('') +
        P('M-14-70Q0-44 14-70Z', '#8b5a3c') +
        Lp('M-46-40V-110', 'stroke-width="4"') +
        C(-46, -116, 7, '#ffd54a') +
        coin(40, -36, 0.7)
    ),
};

const minor = (su: number, r: number): string => {
  if (su === 3 && PEN[r]) return PEN[r]();
  if (su === 2 && SWD[r]) return SWD[r]();
  if (su === 1 && WA[r]) return WA[r]();
  if (su === 0 && CU[r]) return CU[r]();
  const [a, b, g, rb] = SU[su];
  let o = bg(a, b, g);
  o += [
    wave(340, g),
    mount(60, 330, 100, 100, '#e0b36a') + mount(245, 330, 120, 130, '#e0b36a'),
    cloud(80, 70) + cloud(220, 100, 1.2),
    Lp('M18 250Q150 190 282 250', 'stroke-width="6" stroke="#6bbf6a"'),
  ][su];
  if (r === 1) {
    o +=
      cloud(150, 70, 1.5) +
      C(150, 118, 16, '#ffe2cd') +
      item(su, 150, 190, 2.3) +
      star(70, 150, 9, '#fff') +
      star(235, 170, 8, '#fff') +
      star(90, 260, 6, '#ffd54a') +
      (su === 0
        ? [0, 1, 2].map((i) => Lp(`M${130 + i * 20} 280v20`, 'stroke="#6ec6ff" stroke-width="4"')).join('')
        : flower(150, 372, '#fff'));
    return o;
  }
  if (r > 10) {
    const k = r - 10;
    const h = ['hat', 'hat', 'crown', 'crown'][k - 1];
    const it = item(su, 225, k === 2 ? 240 : 310, 1.25, k === 2 ? -10 : 0);
    if (k === 2) {
      return o + horse(150, 385, 1.5, su === 2 ? '#cfd8e3' : '#fff') + fig(135, 300, 0.85, rb, 'helm', '#8b5a3c') + it;
    }
    return o + (k > 2 ? throne(150, 375, 130, k === 4 ? 250 : 220, rb) : '') + fig(150, 378, 1 + k * 0.1, rb, h, '#8b5a3c', item(su, 36, -40, 0.7));
  }
  if (su === 2 && r === 3) {
    return (
      o +
      rain(14) +
      P('M150 270C95 215 85 150 128 126Q150 118 150 148Q150 118 172 126C215 150 205 215 150 270Z', '#ff6b81') +
      sword(150, 160, 1.4) +
      sword(112, 170, 1.2, -28) +
      sword(188, 170, 1.2, 28)
    );
  }
  const rs = ROWS[r] || [1];
  rs.forEach((n, j) => {
    for (let i = 0; i < n; i++) {
      const x = 150 + (i - (n - 1) / 2) * (n === 2 ? 90 : 70);
      o += item(su, x, 70 + j * (r > 8 ? 50 : 58), r > 8 ? 0.62 : 0.78);
    }
  });
  if (r === 10 && su === 0) {
    o += [0, 1, 2, 3]
      .map(
        (i) =>
          `<path d="M${40 + i * 9} 290A${110 - i * 9} ${110 - i * 9} 0 0 1 ${260 - i * 9} 290" stroke="${
            ['#ff8fa3', '#ffd54a', '#7bc96f', '#6ec6ff'][i]
          }" stroke-width="8" fill="none" opacity=".6"/>`
      )
      .join('');
  }
  const nf = su === 0 && [2, 3, 10, 6].includes(r) ? (r === 3 ? 3 : r === 10 ? 3 : 2) : su === 3 && r === 6 ? 2 : 1;
  if (su === 2 && r === 10) {
    return o + fig(150, 360, 1.1, rb, '', '#8b5a3c', '', '-90').replace('rotate(0)', 'rotate(-90)');
  }
  for (let i = 0; i < nf; i++) {
    o += fig(
      150 + (i - (nf - 1) / 2) * (nf === 3 ? 75 : 100),
      378,
      nf > 2 ? 0.9 : 1.1,
      [rb, '#ff8fa3', '#ffd54a'][i % 3],
      su === 0 && r === 5 ? 'hood' : i ? 'wreath' : 'band',
      '#8b5a3c',
      su === 0 ? cup(34, -20, 0.6) : ''
    );
  }
  return o;
};

const ROMAN_NAMES = [
  '0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI',
];

const art = (i: number) => (i < 22 ? M[i]() : minor(Math.floor((i - 22) / 14), ((i - 22) % 14) + 1));

const fixAttrs = (s: string) =>
  s.replace(/<([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")+)\s*(\/?)>/g, (_m, tag, attrs, sl) => {
    const seen = new Set<string>();
    return (
      '<' +
      tag +
      attrs.replace(/\s+([\w:-]+)="[^"]*"/g, (a: string, n: string) => (seen.has(n) ? '' : (seen.add(n), a))) +
      sl +
      '>'
    );
  });

const scopeIds = (svgContent: string, uid: string) =>
  svgContent
    .replace(/id="bg"/g, `id="bg-${uid}"`)
    .replace(/url\(#bg\)/g, `url(#bg-${uid})`)
    .replace(/url\(#ht\)/g, `url(#ht-${uid})`);

function escapeSvgText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getTarotCardSvg(cardIndex: number, cardName: string, uid = `c${cardIndex}`): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeCardName = escapeSvgText(String(cardName || ''));
  const artwork = scopeIds(fixAttrs(art(cardIndex)), safeUid);
  const fontSize = safeCardName.length > 17 ? 18 : 22;

  return `<svg viewBox="0 0 300 480" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <clipPath id="ca-${safeUid}"><rect x="18" y="18" width="264" height="382" rx="14"/></clipPath>
      <pattern id="ht-${safeUid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
        <line x1="0" y1="0" x2="0" y2="5" stroke="${S}" stroke-width="1"/>
      </pattern>
      <filter id="pen-${safeUid}" x="-3%" y="-3%" width="106%" height="106%">
        <feTurbulence type="fractalNoise" baseFrequency=".025" numOctaves="2" seed="4" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/>
      </filter>
    </defs>
    <rect x="2" y="2" width="296" height="476" rx="22" fill="#FAF6EC" stroke="${S}" stroke-width="2.5"/>
    <g clip-path="url(#ca-${safeUid})">
      <g filter="url(#pen-${safeUid})">${artwork}</g>
    </g>
    <rect x="18" y="18" width="264" height="382" rx="14" fill="none" stroke="${S}" stroke-width="2.2"/>
    <text x="150" y="424" text-anchor="middle" font-size="11.5" fill="#7D6A58" font-family="Fraunces, Georgia, serif" letter-spacing="1.5">${
      cardIndex < 22 ? ROMAN_NAMES[cardIndex] : 'ARCANA'
    }</text>
    <text x="150" y="452" text-anchor="middle" font-size="${fontSize}" font-weight="600" fill="#1A2620" font-family="Fraunces, IBM Plex Sans Thai, serif">${safeCardName}</text>
  </svg>`;
}

export function getTarotBackSvg(uid = 'back'): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  return `<svg viewBox="0 0 300 480" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bkgrad-${safeUid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2F6B4F"/>
        <stop offset="55%" stop-color="#244F3D"/>
        <stop offset="100%" stop-color="#1A382B"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="296" height="476" rx="22" fill="#FAF6EC" stroke="${S}" stroke-width="2.5"/>
    <rect x="16" y="16" width="268" height="448" rx="15" fill="url(#bkgrad-${safeUid})" stroke="#D8C287" stroke-width="1.8"/>
    <rect x="24" y="24" width="252" height="432" rx="11" fill="none" stroke="#D8C287" stroke-width="1" stroke-dasharray="4 4" opacity="0.65"/>
    ${stars(14, '#FAF3DD')}
    ${moon(150, 184, 50, '#F5D57A')}
    ${star(150, 316, 28, '#FFE27A', 8)}
    ${star(72, 316, 9, '#FAF3DD')}
    ${star(228, 316, 9, '#FAF3DD')}
    ${star(62, 86, 9, '#FFE27A')}
    ${star(238, 92, 9, '#FFE27A')}
    <text x="150" y="422" text-anchor="middle" font-size="18" font-weight="600" fill="#FAF6EC" font-family="Fraunces, serif" letter-spacing="0.5">Saturday Sister</text>
    <text x="150" y="442" text-anchor="middle" font-size="11" fill="#D8C287" font-family="IBM Plex Sans Thai, sans-serif">Cattery Journal Tarot</text>
  </svg>`;
}

export function getSisterCatSvg(uid = 'sistercat'): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  const eye = (x: number) =>
    P(`M${x - 15} 80Q${x} 69 ${x + 15} 80Q${x} 91 ${x - 15} 80Z`, '#fff') +
    `<ellipse cx="${x}" cy="80" rx="4" ry="8" fill="#1A2620"/>` +
    [-10, -5, 0, 5, 10].map((i) => Lp(`M${x + i} ${73 - Math.abs(i) / 5}l${i / 3} -6`)).join('');
  const be = (x: number, y: number) =>
    `<ellipse cx="${x}" cy="${y}" rx="11" ry="6" fill="none" stroke="#85A996" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="2.8" fill="none" stroke="#85A996" stroke-width="1.5"/>`;
  const cd = (x: number, y: number, r: number) =>
    T(
      x,
      y,
      1,
      P('M-17-25H17V25H-17Z', '#2F6B4F') +
        `<ellipse rx="9" ry="5" fill="#FAF6EC" stroke="${S}" stroke-width="1.6"/>` +
        C(0, 0, 3, '#F2C138'),
      r
    );
  return `<svg viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg">
    <defs><clipPath id="cc-${safeUid}"><rect width="200" height="220" rx="26"/></clipPath></defs>
    <g clip-path="url(#cc-${safeUid})">
      <rect width="200" height="220" fill="#E6EFEA"/>
      ${[
        [22, 22],
        [100, 12],
        [178, 22],
        [14, 84],
        [186, 84],
        [22, 146],
        [178, 146],
        [22, 206],
        [178, 206],
      ]
        .map(([x, y]) => be(x, y))
        .join('')}
      ${P('M46 220Q50 128 78 116H122Q150 128 154 220Z', '#3F4A44')}
      ${P('M52 66L52 20L88 48Z', '#fff')}
      ${P('M58 56L58 34L74 48Z', '#F5BAC4')}
      ${P('M148 66L148 20L112 48Z', '#fff')}
      ${P('M142 56L142 34L126 48Z', '#F5BAC4')}
      ${P('M46 52Q100 38 154 52Q162 92 140 118Q100 134 60 118Q38 92 46 52Z', '#fff')}
      ${eye(76)}
      ${eye(124)}
      ${P('M94 96H106L100 103Z', '#E88B9C')}
      ${Lp('M100 103V108M100 108Q94 114 89 108M100 108Q106 114 111 108')}
      ${cd(80, 176, -18)}
      ${cd(100, 170, 0)}
      ${cd(120, 176, 18)}
      ${C(100, 196, 15, '#FAF8F4')}
      ${[-8, 0, 8].map((i) => C(100 + i, 184 - Math.abs(i) / 3, 4, '#FAF8F4')).join('')}
    </g>
  </svg>`;
}
