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
  // Each rider's die-cut emblem appears on the race bib and both deck
  // faces. Paths are in local coordinates so thumbnails reuse the print.
  function emblem(c, id, x, y, size, fg, rim) {
    c.save();
    c.translate(x, y);
    c.scale(size / 100, size / 100);
    c.transform(1, 0, -.16, 1, 0, 0);
    c.lineJoin = 'round';
    c.lineWidth = 7;
    c.strokeStyle = rim;
    c.fillStyle = fg;
    function stamp(points) {
      c.beginPath();
      for (let i = 0; i < points.length; i += 2)
        if (i) c.lineTo(points[i], points[i+1]); else c.moveTo(points[i], points[i+1]);
      c.closePath();
      c.stroke();
      c.fill();
    }
    switch (id) {
      case 'nova':
        for (let i = 0; i < 3; i++) {
          stamp([0,-98,21,-23,93,0,21,20,0,98,-21,21,-93,0,-21,-23]);
          c.translate(80,-60); c.scale(.42,.42);
        }
        break;
      case 'jett':
        stamp([-21,-90,78,-90,19,-18,83,-18,-52,99,-15,20,-77,20]);
        break;
      case 'mika':
        stamp([-82,-80,-32,-50,25,-50,84,-84,77,23,0,88,-75,23]);
        c.fillStyle = rim;
        for (const d of [-1,1]) stamp([d*53,-12,d*18,1,d*20,11,d*44,10]);
        stamp([-9,27,9,27,0,34]);
        break;
      case 'rook':
        stamp([-84,-48,0,-93,86,-48,86,43,0,94,-84,43]);
        c.fillStyle = rim;
        stamp([-66,19,-10,-57,22,-8,38,-27,69,19]);
        stamp([-55,39,54,39,0,69]);
        break;
      case 'vesper':
        c.beginPath();
        c.arc(0,0,66,0,tau);
        c.fill(); c.stroke();
        c.beginPath(); c.ellipse(0,0,107,24,-.52,0,tau);
        c.lineWidth=21; c.stroke(); c.strokeStyle=fg; c.lineWidth=8; c.stroke();
        break;
      case 'riff':
        stamp([-6,-42,-43,-77,-73,-67,-90,-17,-72,17,-3,90,-21,9,2,-2,-20,-11]);
        stamp([12,-42,46,-77,80,-64,92,-17,77,13,12,79,10,21,36,-13,7,-22,29,-56]);
        break;
    }
    c.restore();
  }
  function bib(c, id) {
    const r = roster.get(id);
    block(c, ink, 0, 0, 256, 256);
    block(c, r.deck, 6, 6, 244, 244);
    block(c, ink, 9, 9, 238, 238);
    emblem(c, id, 129, 105, 90, r.deck, r.trim);
    block(c, ice, 10, 200, 236, 45);
    type(c, id.toUpperCase() + '  /  ' + r.number, ink, 128, 219, 48, 213, 'center');
  }
  function flash(c, x, y, length, height, tint) {
    c.fillStyle = tint;
    c.beginPath();
    c.moveTo(x,y); c.lineTo(x+length,y); c.lineTo(x+length-height,y+height);
    c.lineTo(x-height*1.4,y+height);
    c.closePath(); c.fill();
  }
  // Full-bleed art, no added meshes or material passes. The entire base
  // reads upside down in a flip, so it has a larger, simpler graphic.
  function deck(c, id, gear, base = false) {
    const n = gear?.board || 0;
    const r = roster.get(id);
    const color = gear?.deck || r.deck;
    const title = gear?.boardName || ['Factory', 'Wildfire', 'Glacier', 'Solar'][n] || id;
    const dark = id === 'riff' ? '#130d1b' : '#060e2a';
    const accent = [r.color, '#ffcc23', '#1966ff', '#ff247d', r.trim, r.deck, '#fff3b3'][n];
    c.save();
    c.beginPath();
    c.rect(0,0,1024,192);
    c.clip();
    block(c, dark, 0,0,1024,192);
    c.save();
    c.transform(1,0,-.29,1,37,0);
    if (n === 0) {
      for (let j=0; j<7; j++) flash(c, 45*j, j*29, 1024-68*j, j%2 ? 9 : 28, j%2 ? accent : color);
    } else if (n === 1) {
      for (let j=0; j<11; j++) {
        c.fillStyle = j%2 ? accent : color;
        c.beginPath(); c.moveTo(j*106-67,197);
        c.quadraticCurveTo(j*106+10,50,j*106+164,-12);
        c.lineTo(j*106+44,116); c.lineTo(j*106+111,76); c.lineTo(j*106+42,200); c.fill();
      }
    } else if (n === 2) {
      for (let j=0; j<10; j++) {
        c.fillStyle = j%2 ? ice : color;
        c.beginPath(); c.moveTo(j*125-156,210); c.lineTo(j*125+76,-45);
        c.lineTo(j*125+34,120); c.lineTo(j*125+119,167); c.fill();
        flash(c, j*125+8,13,62,70,accent);
      }
    } else if (n === 3) {
      for (let i=0;i<2;i++) {
        c.save(); c.translate(125+770*i,96);
        for (let j=0;j<28;j++) {
          c.rotate(tau/28); block(c,j%2 ? accent : color,0,-6,342,12);
        }
        c.restore();
      }
    } else if (n === 4) {
      for (let j=-2;j<25;j++) for(let k=0;k<5;k++)
        if ((j+k)%2) block(c,k===2 ? accent : color,46*j,40*k,46,40);
      flash(c,-20,73,1100,28,ice);
    } else if (n === 5) {
      for(let j=0;j<19;j++) {
        c.beginPath(); c.ellipse(j*62,91,112,41,Math.sin(j*.6),0,tau);
        c.lineWidth = 10; c.strokeStyle = j%3 ? color : accent; c.stroke();
      }
    } else {
      const foil = c.createLinearGradient(0,0,995,192);
      for (const [t, tint] of [[0,accent],[.14,color],[.27,ice],[.47,color],[.57,accent],[.79,color],[.91,ice],[1,accent]])
        foil.addColorStop(t,tint);
      block(c,foil,-55,0,1150,192);
      for (let j=0;j<34;j++) flash(c,35*j-40,j%2?10:142,16,41,dark);
      flash(c,20,64,1050,64,dark);
    }
    c.restore();
    const contrast = n===6 ? '#ffef87' : ice;
    for (const d of [-1,1]) {
      const x = 512 + d*362;
      c.fillStyle = dark; c.beginPath(); c.arc(x,96,82,0,tau); c.fill();
      if (d === -1 || base) emblem(c,id,x,96,76,color,contrast);
      else type(c, r.number, contrast, x, 84,163,135,'center');
    }
    c.save(); c.transform(1,0,-.23,1,23,0);
    flash(c,318,10,526,172,dark);
    type(c,(base ? id : title).toUpperCase(), contrast,512,base ? 82 : 78,base ? 181 : 116,base ? 420 : 268,'center');
    if (!base) type(c, id.toUpperCase() + (n===6 ? '  ★  PRO' : '   /   0'+(n+1)), color,512,150,37,210,'center');
    else flash(c,355,160,324,9,color);
    c.restore();
    for (const y of [0,187]) block(c,color,0,y,1024,5);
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
  // Keep the most recent boards resident. A tour through every locker
  // should not pin 42 pairs of 1024-wide canvases. Share the six bibs.
  const samples = new Map(), bibs = new Map();
  function sample(doc, id, gear) {
    const key = id + ':' + (gear?.board || 0);
    if (!bibs.has(id)) bibs.set(id, canvas(doc, 256, 256, c => bib(c, id)));
    if (!samples.has(key)) {
      if (samples.size >= 10) samples.delete(samples.keys().next().value);
      samples.set(key, {
        bib: bibs.get(id),
        top: canvas(doc, 1024, 192, (c) => deck(c, id, gear)),
        base: canvas(doc, 1024, 192, (c) => deck(c, id, gear, true))
      });
    }
    return samples.get(key);
  }
  return { sign, pylon, bib, deck, emblem, team, canvas, sample };
})();
if (typeof module !== 'undefined') module.exports = FieldPrint;
