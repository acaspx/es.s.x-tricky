// The same artwork is used for the locker, Classic sprites and the 3D UV maps.
// Paint only when a course or a kit is built. No canvas painting during a 3D run.
'use strict';
const FieldPrint = (() => {
  const roster = typeof module !== 'undefined' ? require('./roster') : Roster;
  const ink = '#091838',
    ice = '#e6f3ff',
    blue = '#095bea',
    lime = '#e3ff18',
    cyan = '#65ffff';
  const tau = Math.PI * 2;
  const courses = [
    ['KESTREL', blue, ice, lime],
    ['EMBER', '#ff5627', ink, ice],
    ['PRISM', '#fe007f', ink, cyan],
    ['WHITEOUT', cyan, ink, '#ff602b']
  ];
  function block(c, fill, ...rect) {
    c.fillStyle = fill;
    c.fillRect(...rect);
  }
  function type(c, text, fill, x, y, size, width, align = 'left') {
    c.fillStyle = fill;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font = '700 ' + size + 'px Barlow, sans-serif';
    c.fillText(text, x, y, width);
  }
  function rule(c, tint, x, y, w, count, depth) {
    for (let i = 0; i <= count; i++)
      block(c, tint, x + (w * i) / count, y, i % 5 ? 2 : 4, depth * (i % 5 ? 0.44 : 1));
  }
  function compass(c, x, y, radius, tint, accent) {
    c.save();
    c.translate(x, y);
    c.strokeStyle = tint;
    c.lineWidth = 3;
    for (const r of [radius, radius * 0.79, radius * 0.15]) {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.stroke();
    }
    for (let j = 0; j < 32; j++) {
      block(c, tint, -1, -radius, 2, j % 4 ? radius * 0.1 : radius * 0.8);
      c.rotate(tau / 32);
    }
    c.rotate(0.49);
    c.fillStyle = accent;
    c.beginPath();
    c.moveTo(0, -radius);
    c.lineTo(radius * 0.23, 0);
    c.lineTo(0, radius);
    c.lineTo(-radius * 0.23, 0);
    c.fill();
    block(c, tint, -3, -radius, 6, radius * 2);
    c.restore();
  }
  function contour(c, tint, x, y, r) {
    c.strokeStyle = tint;
    c.lineWidth = 3;
    for (let j = 1; j <= 8; j++) {
      c.beginPath();
      for (let i = 0; i <= 84; i++) {
        const a = (tau * i) / 84,
          k = ((r * j) / 8) * (1 + 0.12 * Math.sin(3 * a + j * 0.14) + 0.12 * Math.cos(5 * a));
        c.lineTo(x + 1.55 * k * Math.cos(a), y + k * Math.sin(a));
      }
      c.closePath();
      c.stroke();
    }
  }
  function signal(c, tint, x, y, w, h) {
    for (let i = 0; i < 43; i++) {
      const a = i / 42,
        v = 0.04 + Math.pow(Math.sin(a * Math.PI), 3) * (0.54 + 0.42 * Math.cos(i * 2.98));
      block(c, tint, x + a * w, y - h * v, w / 62, 2 * h * v);
    }
  }
  function sign(c, w, h, label, tint, bg) {
    block(c, bg, 0, 0, w, h);
    const inset = w / h > 3 ? 0.48 * h : 0.16 * h;
    for (const x of [0, w - inset]) {
      block(c, tint, x, 0, inset, h);
      for (let i = 1; i <= 9; i++) block(c, bg, x, (i * h) / 10, inset * (i === 5 ? 0.78 : 0.38), h * 0.022);
    }
    type(c, label, tint, w / 2, h * 0.48, h * 0.88, w - inset * 2 - h * 0.15, 'center');
  }
  function pylon(c, course) {
    const [name, base, fg, accent] = courses[course];
    c.save();
    c.beginPath();
    c.roundRect(0, 0, 192, 704, 21);
    c.clip();
    block(c, base, 0, 0, 192, 704);
    block(c, accent, 0, 0, 192, 143);
    type(c, '0' + (course + 1), ink, 96, 64, 166, 157, 'center');
    c.save();
    c.translate(0, 704);
    c.rotate(-Math.PI / 2);
    type(c, name, fg, 15, 74, 147, 529);
    block(c, fg, 0, 143, 561, 4);
    rule(c, fg, 15, 148, 526, 45, 34);
    c.restore();
    block(c, ink, 0, 561, 192, 143);
    if (course === 3) contour(c, accent, 96, 632, 58);
    if (course === 0) compass(c, 96, 632, 60, ice, lime);
    if (course === 1) signal(c, base, 15, 632, 157, 61);
    if (course === 2)
      for (let i = 0; i < 12; i++)
        block(c, i < 6 ? accent : base, 18 + i * 13, 682, 10, -26 - ((i * 37) % 82));
    c.restore();
  }
  function bib(c, id) {
    const accent = roster.get(id).deck;
    block(c, ink, 0, 0, 256, 256);
    block(c, ice, 9, 9, 238, 238);
    block(c, ink, 10, 10, 236, 42);
    type(c, id.toUpperCase() + '   //   SSX', accent, 128, 29, 42, 217, 'center');
    type(c, roster.get(id).number, ink, 126, 132, 222, 198, 'center');
    block(c, accent, 10, 213, 236, 33);
    rule(c, ink, 15, 214, 222, 25, 29);
  }
  // A 1024 x 192 plate fits each face. Keep the centre legible between boots.
  function deck(c, id, gear, base = false) {
    const n = gear?.board || 0;
    const color = gear?.deck || roster.get(id).deck;
    const fg = base ? color : ink,
      bg = base ? ink : color;
    const accent = n === 1 ? lime : n === 2 ? blue : n === 3 ? '#ff5726' : roster.get(id).color;
    c.save();
    c.beginPath();
    c.rect(0, 0, 1024, 192);
    c.clip();
    block(c, bg, 0, 0, 1024, 192);
    block(c, fg, 0, 0, 1024, 6);
    block(c, fg, 0, 186, 1024, 6);
    c.save();
    c.beginPath();
    c.rect(0, 6, base ? 284 : 265, 180);
    c.clip();
    if (n === 6) {
      // Mastery editions carry a foiled orbital rosette around the rider number.
      c.translate(133, 96);
      const count = 9 + Number(roster.get(id).number);
      for (let i = 0; i < count; i++) {
        c.rotate(tau / count);
        c.beginPath();
        c.ellipse(56, 0, 46, 19, 0.47, 0, tau);
        c.strokeStyle = i % 2 ? accent : fg;
        c.lineWidth = 5;
        c.stroke();
      }
      type(c, roster.get(id).number, fg, 0, 0, 53, 47, 'center');
    } else if (n >= 4) {
      // Individual nose marks, mirrored on the Freestyle edition.
      c.translate(145, 96);
      c.rotate(n === 4 ? -0.22 : 0.28);
      if (id === 'nova') {
        for (let j = 0; j < 8; j++) {
          c.rotate(tau / 8);
          block(c, j % 2 ? accent : fg, 22, -7, j % 2 ? 54 : 85, 14);
        }
      } else if (id === 'mika') {
        for (let j = 0; j < 5; j++) {
          c.rotate(tau / 5);
          c.beginPath();
          c.ellipse(48, 0, 46, 19, 0, 0, tau);
          c.fillStyle = j % 2 ? accent : fg;
          c.fill();
        }
      } else if (id === 'jett') {
        for (let j = -2; j <= 2; j++)
          block(c, j === 0 ? accent : fg, -128 + j * 13, j * 29 - 9, 205 - Math.abs(j) * 22, 17);
      } else if (id === 'rook') {
        for (let j = 0; j < 4; j++) {
          c.strokeStyle = j % 2 ? accent : fg;
          c.lineWidth = 10;
          c.strokeRect(-84 + j * 19, -84 + j * 19, 168 - j * 38, 168 - j * 38);
        }
      } else {
        for (let j = -1; j <= 1; j++) {
          c.beginPath();
          c.ellipse(0, 0, 115, 36, j * 0.78, 0, tau);
          c.strokeStyle = j ? fg : accent;
          c.lineWidth = 10;
          c.stroke();
        }
      }
    } else if (n === 0 && id === 'vesper') {
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.arc(137 + i * 8, 96, 82 - i * 8, 0, tau);
        c.strokeStyle = i === 0 ? fg : accent;
        c.lineWidth = 6;
        c.stroke();
      }
    } else if (n === 0 && id === 'rook') {
      for (let i = 0; i < 4; i++) block(c, i === 1 ? fg : accent, 58 + i * 48, 25 + i * 12, 34, 147 - i * 24);
    } else if (n === 0 && id === 'jett') signal(c, fg, 26, 96, 260, 86);
    else if (n === 0 && id === 'mika') compass(c, 155, 96, 88, fg, accent);
    else if (n === 0) {
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.moveTo(27 + i * 28, 173);
        c.lineTo(106 + i * 28, 24);
        c.lineTo(190 + i * 28, 173);
        c.strokeStyle = i === 2 ? accent : fg;
        c.lineWidth = 14;
        c.stroke();
      }
    } else if (n === 1) signal(c, fg, 26, 96, 261, 86);
    else if (n === 2) contour(c, fg, 155, 96, 85);
    else compass(c, 155, 96, 88, fg, accent);
    c.restore();
    if (base) {
      type(c, n >= 4 ? gear.boardName.toUpperCase() : 'SKYSHREDX', fg, 523, 84, 192, 442, 'center');
      rule(c, ice, 302, 164, 440, 40, 19);
    } else {
      block(c, ink, 265, 7, 494, 178);
      block(c, accent, 270, 7, 28, 178);
      block(c, accent, 726, 7, 28, 178);
      rule(c, ice, 345, 10, 334, 30, 26);
      type(
        c,
        n >= 4 ? gear.boardName.toUpperCase() : ['FACTORY', 'WILDFIRE', 'GLACIER', 'SOLAR'][n],
        color,
        512,
        86,
        112,
        228,
        'center'
      );
      type(c, 'SSX  //  0' + (n + 1) + '    ' + id.toUpperCase(), ice, 512, 158, 37, 210, 'center');
    }
    block(c, accent, 762, 6, 37, 180);
    type(c, roster.get(id).number, fg, 891, 82, 178, 156, 'center');
    rule(c, fg, 820, 151, 133, 15, 23);
    c.restore();
  }
  function canvas(doc, w, h, paint) {
    const surface = doc.createElement('canvas');
    surface.width = w;
    surface.height = h;
    paint(surface.getContext('2d'), w, h);
    return surface;
  }
  // A single monochrome print lets the five rival boards share one material.
  function team(c) {
    block(c, ice, 0, 0, 1024, 384);
    for (const y of [0, 192]) {
      block(c, ink, 260, y, 504, 192);
      signal(c, ice, 278, y + 96, 454, 84);
      for (const x of [64, 792]) {
        block(c, ink, x, y + 14, 29, 164);
        rule(c, ink, x + 42, y + 18, 114, 10, 152);
      }
    }
    block(c, ink, 0, 384, 1024, 32);
  }
  const samples = new Map();
  function sample(doc, id, gear) {
    const key = id + ':' + (gear?.board || 0);
    if (!samples.has(key))
      samples.set(key, {
        bib: canvas(doc, 256, 256, (c) => bib(c, id)),
        top: canvas(doc, 1024, 192, (c) => deck(c, id, gear)),
        base: canvas(doc, 1024, 192, (c) => deck(c, id, gear, true))
      });
    return samples.get(key);
  }
  return { sign, pylon, bib, deck, team, canvas, sample };
})();
if (typeof module !== 'undefined') module.exports = FieldPrint;
