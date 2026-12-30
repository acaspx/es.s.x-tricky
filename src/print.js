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
    ['WHITEOUT', cyan, ink, '#ff602b'],
    ['TALGAR', '#162662', cyan, '#ffb846'],
    ['EVEREST', '#0b4183', '#acffff', '#ffa330'],
    ['LIWA', '#ff6422', '#181335', '#54fff1']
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
    // Die-cut racing panels use the same top light as the menu keys. The
    // diagonal lettering and finish checks are baked only once per sign.
    block(c,'#ffffff27',0,0,w,.41*h);
    block(c,'#ffffff66',0,0,w,.042*h);
    block(c,'#00062966',0,.93*h,w,.07*h);
    if (label === 'FINISH') {
      for (const x of [0,w-inset]) for (let row=0;row<4;row++) {
        block(c,bg,x+inset*.5*(row%2),row*h*.25,inset*.5,h*.25);
      }
    }
    c.save();
    c.transform(1,0,-.13,1,.065*h,0);
    const width = w - 2*inset - h*.2;
    type(c,label,'#0205266e',w/2,h*.51,h*.83,width,'center');
    type(c,label,tint,w/2,h*.47,h*.83,width,'center');
    c.restore();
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
    if (course === 4) {
      c.save();
      c.translate(96,632);
      c.rotate(Math.PI/4);
      for (const [size,tint] of [[47,accent],[37,ink],[28,cyan],[20,ink],[11,accent]])
        block(c,tint,-size,-size,2*size,2*size);
      c.restore();
    }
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
      case 'cosmo':
        disk(c,0,0,94,fg);
        for(let i=0;i<8;i++) {
          stamp([0,-32, -22,-70, 8,-91, 24,-62]);
          c.rotate(tau/8);
        }
        disk(c,0,0,49,rim);
        disk(c,0,0,34,fg);
        disk(c,0,0,10,rim);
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
      case 'zen':
        disk(c, 0, -44, 42, fg);
        stamp([-94,42,-41,-28,1,17,34,-8,96,42,8,28,-20,50]);
        stamp([-90,57,-20,68,28,47,93,63,23,72,-20,89]);
        break;
      case 'riff':
        stamp([-6,-42,-43,-77,-73,-67,-90,-17,-72,17,-3,90,-21,9,2,-2,-20,-11]);
        stamp([12,-42,46,-77,80,-64,92,-17,77,13,12,79,10,21,36,-13,7,-22,29,-56]);
        break;
    }
    c.restore();
  }
  // One wrap, unbroken under the arms. UV seam at x=0, back at 256,
  // front at 768. Patterns, piping and hardware all mip down together.
  function jersey(c,id,gear) {
    const r=roster.get(id), base=gear?.color || r.color, trim=gear?.trim || r.trim;
    const edition=gear?.coat || 0, edge=edition===6 ? '#ffcf44' : r.deck;
    const pearl='#fff7e8', dark='#12162e';
    block(c,base,0,0,1024,512);
    function panel(fill,...coords) {
      c.fillStyle=fill;
      c.beginPath();
      c.moveTo(coords[0],coords[1]);
      for(let i=2;i<coords.length;i+=2) c.lineTo(coords[i],coords[i+1]);
      c.closePath();
      c.fill();
    }
    function sweep(tint,w,start,end,curve) {
      c.beginPath();
      c.moveTo(0,start);
      c.bezierCurveTo(68,start,curve,250,208,end);
      c.lineWidth=w;
      c.strokeStyle=tint;
      c.stroke();
    }
    for (const x of [256,768]) {
      for (const d of [-1,1]) {
        c.save();
        c.translate(x,0);
        c.scale(d,1);
        panel(trim,120,504,158,305,193,129,257,88,257,504);
        if (id==='nova') {
          sweep(pearl,44,128,399,126);
          sweep('#60ffdc',16,126,366,142);
          sweep(trim,6,157,429,117);
        } else if (id==='jett') {
          panel(dark,0,122,221,67,202,185,112,176,163,314,0,202);
          panel(edge,51,123,178,99,93,145,127,202);
          for(let i=0;i<3;i++) flash(c,120+i*12,375-i*29,86,12,ice);
        } else if (id==='mika') {
          panel(ice,0,70,210,70,160,224,114,151,0,194);
          panel(edge,10,210,122,161,151,221,114,186);
          panel(dark,0,409,165,358,203,511,0,511);
        } else if (id==='rook') {
          panel(dark,0,110,250,110,211,206,0,163);
          panel(pearl,0,84,250,75,240,130,0,119);
          block(c,trim,118,284,76,120);
          block(c,base,121,287,70,111);
          block(c,dark,116,282,78,32);
          block(c,edge,146,303,12,6);
        } else if (id==='vesper') {
          sweep(ice,65,346,87,203);
          sweep(edge,8,395,102,187);
          sweep(trim,9,288,76,187);
        } else if (id==='riff') {
          panel(trim,0,71,256,77,256,173,116,145,0,202);
          for (let j=0;j<11;j++) for (let k=0;k<2;k++)
            block(c,(k+j)%2 ? dark : ice,142+k*22-j*3,168+j*22,22,22);
        } else if (id==='zen') {
          for (let i=0;i<3;i++)
            panel([pearl,trim,edge][i],0,316+i*24,206,192+i*24,206,212+i*24,0,336+i*24);
          for(let n=0;n<6;n++) {
            const u=n*34;
            panel(pearl,u,133,u+17,113,u+34,133,u+17,153);
            panel(trim,u+7,133,u+17,121,u+27,133,u+17,145);
          }
        } else {
          const rays=[trim,'#ff8b17','#ffe052','#51ffed',dark];
          rays.forEach((color,i)=>sweep(color,27,410-i*24,243-i*37,115+i*17));
        }
        // Reflective side seam and pocket openings.
        panel('#ffffff80',205,128,209,128,154,428,149,428);
        if (x===768 && id!=='rook') {
          panel(dark,80,408,87,412,126,320,119,316);
          block(c,ice,112,325,7,22);
        }
        c.restore();
      }
    }
    // Each unlocked jacket keeps its palette and finish across all riders.
    const neck = edition===7 || id==='rook' ? pearl : trim;
    block(c,neck,0,0,1024,86);
    block(c,edge,0,80,1024,6);
    block(c,dark,0,456,1024,56);
    block(c,edition===6 ? edge : trim,0,456,1024,11);
    for(let i=0;i<1024;i+=8) block(c,'#ffffff63',i,469,5,2);
    if (edition===8 || edition===4) {
      for(const x of [256,768]) for(const d of [-1,1])
        for (let i=0;i<3;i++) block(c,i===1 ? edge : ice,x+d*(99+i*11)-4,88,8,85);
    }
    block(c,dark,759,0,18,469);
    for(let y=0;y<469;y+=6) block(c,'#adbed2',763,y,10,2);
    block(c,ice,762,61,12,36);
    block(c,dark,765,70,6,15);
    emblem(c,id,256,247,90,dark,ice);
    emblem(c,id,256,247,80,ice,dark);
    flash(c,168,351,188,38,dark);
    type(c,r.name.toUpperCase()+'   /   '+r.number,ice,256,367,32,152,'center');
    emblem(c,id,835,201,33,ice,dark);
    if(id==='cosmo' || id==='zen') {
      for(let i=-12;i<=12;i++) disk(c,768+i*8,252-i*i*.97,5,i%3 ? '#ffba35' : pearl);
      disk(c,768,262,23,'#fbb327');
      disk(c,768,262,16,dark);
      disk(c,768,262,10,edge);
    }
  }
  function bib(c, id) {
    const r = roster.get(id);
    // Transparent die-cut print directly on the shell.
    // Tapered reflective screen print sits behind the team insignia.
    for (let i = 0; i < 3; i++) {
      flash(c, 35-i*6, 77+i*19, 176+i*19, 13-i*2, i===1 ? ice : r.deck);
    }
    flash(c, 63, 197, 188, 11, r.deck);
    emblem(c, id, 128, 110, 103, ink, ice);
    emblem(c, id, 128, 110, 89, ice, r.trim);
    flash(c, 38, 205, 196, 44, ink);
    type(c, roster.get(id).name.toUpperCase() + '  /  ' + r.number, ice, 127, 223, 45, 178, 'center');
  }
  function flash(c, x, y, length, height, tint) {
    c.fillStyle = tint;
    c.beginPath();
    c.moveTo(x,y); c.lineTo(x+length,y); c.lineTo(x+length-height,y+height);
    c.lineTo(x-height*1.4,y+height);
    c.closePath(); c.fill();
  }
  function gradient(c, colors, diagonal = false) {
    const paint = c.createLinearGradient(0, 0, diagonal ? 1024 : 0, 192);
    colors.forEach((tint, i) => paint.addColorStop(i / (colors.length - 1), tint));
    return paint;
  }
  function disk(c, x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function range(c, y, height, seed, shade, light) {
    // Deterministic rock facets and snow caps run past the cut edge.
    for (let i = 0; i < 14; i++) {
      const x = i * 96 - 76, peak = y - height * (.72 + .28 * Math.sin(i * 4.7 + seed));
      c.beginPath();
      c.moveTo(x-144, y); c.lineTo(x+3, peak); c.lineTo(x+110, y);
      c.fillStyle = shade; c.fill();
      c.beginPath();
      c.moveTo(x+3, peak); c.lineTo(x-57, peak + (y-peak)*.41);
      c.lineTo(x-18, peak + (y-peak)*.25); c.lineTo(x-49,y);
      c.lineTo(x+8, peak + (y-peak)*.31); c.lineTo(x+29, peak + (y-peak)*.45);
      c.fillStyle = light; c.fill();
    }
  }
  function inserts(c) {
    for (const d of [-1,1]) {
      const x = 512 + d * 176;
      for (const y of [78,114]) for (let j = -2; j <= 2; j++) {
        disk(c, x+j*16, y, 4.2, '#edf2ffbc');
        disk(c, x+j*16, y-.6, 2.9, '#080c21');
      }
      block(c, ice, x-1, 90, 2, 12);
    }
  }
  function foil(c, color) {
    return gradient(c,[ice, color, '#a4a1fe', ice, color, '#fffbb7', '#f46cbb', color,ice],true);
  }
  function basePrint(c, id, n, number, color, dark) {
    const name = roster.get(id).name.toUpperCase();
    switch (n) {
      case 1:
        block(c,gradient(c,['#500626','#ff2e0e','#ffcb1e'],true),0,0,1024,192);
        for (let i=0; i<9; i++) flash(c,280+96*i,0,78,192,dark);
        for (let i=0; i<3; i++) emblem(c,id,680+i*70,96,116,i===2?ice:color,dark);
        flash(c,166,0,420,192,dark);
        c.transform(1,0,-.38,1,36,0);
        type(c,name,'#ffce33',283,93,157,270,'center');
        break;
      case 2:
        block(c,gradient(c,[ice,'#45e3ff','#1271cf']),0,0,1024,192);
        range(c,216,188,3,'#2463b6',ice);
        range(c,215,150,7,dark,'#6faeff');
        disk(c,718,96,82,dark);
        emblem(c,id,718,96,72,ice,dark);
        break;
      case 3:
        block(c,'#ff552a',0,0,1024,192);
        for (let j=0; j<8; j++) block(c,color,0,16+j*13,1024,12-j);
        range(c,210,127,1,dark,'#71302b');
        disk(c,298,96,72,dark);
        emblem(c,id,298,96,67,color,dark);
        break;
      case 4:
        c.transform(1,0,-.4,1,38,0);
        for (let j=-1;j<10;j++) for (let k=0;k<4;k++)
          if ((j+k)%2) block(c,color,j*48,48*k,48,48);
        type(c,number,ice,535,87,181,203,'center');
        block(c,color,660,0,456,192);
        emblem(c,id,797,96,85,dark,color);
        break;
      case 5:
        for (let j=0; j<16; j++) {
          c.beginPath();
          c.ellipse(512,96,188+24*j,31+7*j,-.13,0,tau);
          c.lineWidth = j%3 ? 3 : 7;
          c.strokeStyle = j%5 ? color : ice;
          c.stroke();
        }
        disk(c,512,96,91,dark);
        emblem(c,id,512,96,74,ice,dark);
        break;
      case 6: {
        const prism = foil(c,color);
        block(c,prism,0,0,1024,192);
        for (let j=0;j<5;j++) flash(c,155+183*j,0,96,192,dark);
        flash(c,401,0,443,192,dark);
        emblem(c,id,205,96,70,prism,dark);
        c.transform(1,0,-.27,1,26,0);
        type(c,name,prism,521,89,156,314,'center');
        break;
      }
    }
  }
  // The underside trades the fine print for a single large graphic that
  // reads during a fast rotation. Stance inserts appear only on the top.
  // Rider-specific screen print on both tips. Preserve the binding area
  // and the series artwork through the centre of the board.
  function inlay(c,id,n,base,color,dark) {
    const r = roster.get(id);
    const inks = [color,r.color,ice,r.trim];
    for (const d of [-1,1]) {
      c.save();
      c.translate(d<0 ? 0 : 1024,96);
      c.scale(-d,base ? -1:1);
      const end = 172+9*((n+3*d+3)%5);
      c.beginPath();
      c.moveTo(0,-98); c.lineTo(end+24,-98); c.lineTo(end-12,98); c.lineTo(0,98); c.clip();
      block(c,dark,0,-98,256,196);
      c.translate(114,0);
      const stripe=(i)=>inks[(i+n+(base?1:0))%4];
      if(id==='cosmo') {
        c.scale(1,n%2 ? -1 : 1);
        const swirl=['#fa176b','#5223a5','#ff7c18','#eaff27','#00fadb','#230640'];
        c.rotate(n*.31);
        for(let j=0;j<30;j++) {
          c.beginPath(); c.moveTo(0,0);
          c.bezierCurveTo(87,-25,-9,126,180,108);
          c.lineWidth=6+j%2; c.strokeStyle=swirl[(j+n)%6]; c.stroke();
          c.rotate(tau/30);
        }
        disk(c,0,0,41,dark);disk(c,0,0,33,color);disk(c,0,0,10,dark);
      } else if(id==='jett') {
        for(let i=0;i<28;i++)
          block(c,stripe(i),i*9-125,-98,6,22+133*Math.abs(Math.cos(i*.83+n)));
        for(let j=0;j<10;j++)disk(c,-16,29,71-j*6,j===9?color:j%2?'#23305b':dark);
      } else if(id==='rook') {
        for(let i=0;i<8;i++){
          c.beginPath(); c.moveTo(113-i*26,-96);c.lineTo(63-i*26,0);c.lineTo(113-i*26,96);
          c.strokeStyle=stripe(i); c.lineWidth=16;c.stroke();
        }
      } else if(id==='riff') {
        for(let i=0;i<9;i++)for(let j=0;j<8;j++)
          if((i+j)%2)block(c,stripe(i),-124+28*i,-104+j*26,28,26);
        flash(c,-21,-96,43,192,r.trim);
      } else if(id==='mika') {
        for(let j=0;j<12;j++){
          c.rotate(tau/12);
          disk(c,0,69,28,j%2?color:'#ff86b8');disk(c,0,69,19,r.trim);
          disk(c,0,69,8,ice);
        }
        disk(c,0,0,56,dark);
      } else if(id==='vesper') {
        for(let i=0;i<8;i++){
          disk(c,-65+15*i,-25,100-i*6,stripe(i));
          disk(c,-49+15*i,-18,96-i*6,dark);
        }
      } else if(id==='zen') {
        for(let i=0;i<15;i++){
          c.beginPath();
          for(let x=-125;x<140;x+=4) c.lineTo(x,-108+i*16+22*Math.sin(i*.33+x*.035+n));
          c.strokeStyle=stripe(i);c.lineWidth=8;c.stroke();
        }
      } else {
        for(let i=0;i<24;i++) {
          block(c,stripe(i),-4,23,8,125); c.rotate(tau/24);
        }
      }
      if((d>0 || base) && id!=='cosmo') {
        disk(c,0,0,51,dark);
        emblem(c,id,0,0,43,ice,r.trim);
      }
      c.restore();
    }
  }
  function deck(c, id, gear, base = false) {
    artwork(c,id,gear,base);
    // A translucent laminate over the cached art. Preserve the flat ink in
    // the centre and sharpen the side cuts on the actual mesh.
    c.save();
    block(c,gradient(c,['#060e2c42','#d2f4ff32','#ffffff00','#ffffff00','#09143438']),0,0,1024,192);
    for (const y of [8,181]) {
      block(c,'#dcfcff99',106,y,812,2);
      block(c,'#09224a80',106,y+2,812,2);
    }
    if (!base) for(const x of [336,688]) for(const y of [17,161])
      for(let i=-3;i<=3;i++) block(c,'#f2ffffb0',x+13*i,y,3,i ? 8 : 14);
    c.restore();
  }
  function artwork(c,id,gear,base) {
    const n = gear?.board || 0, r = roster.get(id), color = gear?.deck || r.deck;
    const dark = id === 'riff' ? '#170f20' : '#070f2a';
    const serial = r.number + '  /  ' + lengthCM(id,n) + ' CM';
    const accent = r.color;
    c.save();
    c.beginPath(); c.rect(0,0,1024,192); c.clip();
    block(c, dark, 0,0,1024,192);
    if (n >= 7) {
      // Two exclusive World Tour laminates. Both surfaces
      // are shared by the prize turntable, locker and race renderer.
      const gold = n === 8, highlight = gold ? '#fff4ab' : ice;
      const sky = gold ? ['#4c1445','#b93244','#ffa020','#ffe988'] : ['#131452','#5720bb','#ff499b','#42e9ff'];
      block(c,gradient(c,sky,true),0,0,1024,192);
      for (let i=0;i<64;i++) disk(c, (i*179)%1024,(i*83)%151,i%4 ? 1.2 : 2.5,highlight);
      for (let i=0;i<18;i++) {
        const x = i*68-50, y=18+(i*37)%93;
        c.beginPath(); c.moveTo(x-109,192); c.lineTo(x,y); c.lineTo(x+113,192);
        c.fillStyle = i%2 ? '#120e48aa' : '#180d32b0'; c.fill();
        c.beginPath(); c.moveTo(x-28,y+44); c.lineTo(x,y); c.lineTo(x+22,y+27);
        c.lineTo(x,y+18); c.fillStyle=highlight; c.fill();
      }
      flash(c,base ? 79 : 375,0,base ? 846 : 290,192,dark);
      const name = gold ? 'GOLDWING' : 'NORTHSTAR';
      type(c,name,highlight,512,84,base ? 167 : 64,base ? 688 : 230,'center');
      type(c,r.name.toUpperCase()+'    /    K E S T R E L    01',color,512,base ? 153 : 132,20,203,'center');
      if (!base) {
        for (const x of [150,874]) {
          disk(c,x,96,63,dark); emblem(c,id,x,96,65,highlight,color);
        }
        inserts(c);
      }
      c.restore();
      return;
    }
    if (n === 0) {
      if (id==='zen') marea(c,base);
      else signature(c,r,base);
      c.restore();
      return;
    }
    if (base) {
      c.save();
      basePrint(c, id, n, r.number, color, dark);
      c.restore();
      inlay(c,id,n,true,color,dark);
      c.restore();
      return;
    }
    switch (n) {
      case 1: {
        block(c, gradient(c, ['#340526','#eb2410','#ff812f','#ffde47'], true),0,0,1024,192);
        for (let j=0;j<12;j++) {
          const x = j*100-150, y = 75 + 59*Math.sin(j*8);
          c.beginPath(); c.moveTo(x-90, y+152);
          c.bezierCurveTo(x-19,y+40,x+28,y-52,x+223,y-91);
          c.bezierCurveTo(x+139,y-63,x+47,y+92,x+253,y-16);
          c.lineTo(x+81,y+145); c.closePath();
          c.fillStyle = j%2 ? '#ffbb22' : '#d91826'; c.fill();
        }
        flash(c,426,0,338,192,dark);
        for (let i=0; i<5; i++) emblem(c,id,429+21*i,96,67,i===4 ? ice : i%2 ? '#f60' : '#ec142e',dark);
        for (let x=80;x<240;x+=18) block(c, dark,x,46,8,100);
        break;
      }
      case 2: {
        block(c,gradient(c,['#1b3882','#40dae0','#e3feff']),0,0,1024,192);
        disk(c,695,70,54,ice);
        range(c,198,157,42,'#497fcc','#f6fbff');
        range(c,214,116,11,'#1d3983','#8adaff');
        range(c,201,72,5,dark,'#2160ad');
        disk(c,181,92,55,dark);
        emblem(c,id,181,92,44,color,dark);
        break;
      }
      case 3: {
        // Longitudinal ash veneer with offset walnut stringers.
        block(c,gradient(c,['#8e4c2c','#f3b865','#ffdf9c','#cd793a','#9d5020']),0,0,1024,192);
        for (let j=0;j<96;j++) {
          c.beginPath();
          for (let x=0;x<=1040;x+=16)
            c.lineTo(x,2*j+4*Math.sin(x/93+j/4)+1.9*Math.sin(x/39+j));
          c.strokeStyle = j%5 ? '#490b0e38' : '#ffe29990';
          c.lineWidth = j%4 ? .9 : 2; c.stroke();
        }
        for (const d of [-1,1]) {
          block(c,dark,0,92+d*42,1024,6);
          block(c,ice,0,95+d*36,1024,2);
        }
        disk(c,766,94,76,'#f33d19');
        range(c,198,118,1,'#231727','#773725');
        disk(c,494,91,64,dark); disk(c,494,91,60,color);
        disk(c,494,91,56,dark); emblem(c,id,494,91,48,color,dark);
        break;
      }
      case 4: {
        // Checkered tape over rider-specific street graphics.
        block(c,color,0,0,1024,192);
        c.save(); c.transform(1,0,-.38,1,36,0);
        for (let j=-2;j<29;j++) for(let k=0;k<5;k++)
          if ((j+k)%2) block(c,k===2 ? ice : dark,40*j,40*k,40,40);
        block(c,dark,241,17,546,158);
        block(c,accent,242,24,537,13);
        block(c,color,242,148,537,18);
        type(c,r.number,ice,508,85,149,225,'center');
        c.restore();
        emblem(c,id,850,97,74,ice,dark);
        break;
      }
      case 5: {
        block(c,gradient(c,[r.trim,'#150831','#332574',color],true),0,0,1024,192);
        for(let j=0;j<120;j++) disk(c,j*83%1024,j*67%192,j%4===0?2.2:.87,ice);
        for(let j=0;j<18;j++) {
          c.beginPath();
          for(let x=-20;x<1050;x+=9)
            c.lineTo(x,96+49*Math.sin(.012*x+.16*j)+28*Math.cos(.018*x+.27*j));
          c.lineWidth=j%4===0 ? 3 : 1.3;
          c.strokeStyle=j>11 ? ice : color; c.stroke();
        }
        disk(c,510,96,71,dark);
        emblem(c,id,510,96,65,color,dark);
        for (const d of [-1,1]) for (let j=0; j<3; j++)
          disk(c,510+d*(292+38*j),96,14-5*j,j===1?ice:color);
        break;
      }
      case 6: {
        const prism = foil(c,color);
        block(c,prism,0,0,1024,192);
        for (let j=0; j<17; j++) {
          c.beginPath(); c.ellipse(512,96,132+23*j,52+6*j,-.13,0,tau);
          c.lineWidth = j%5 ? 2 : 7; c.strokeStyle = dark; c.stroke();
        }
        for (const d of [-1,1]) {
          const x = 512 + d*335;
          disk(c,x,96,57,dark); emblem(c,id,x,96,42,ice,dark);
        }
        flash(c,481,3,242,187,dark);
        emblem(c,id,512,91,64,prism,dark);
        type(c,'M A S T E R Y',ice,506,152,17,110,'center');
        break;
      }
    }
    inlay(c,id,n,false,color,dark);
    inserts(c);
    c.save();
    c.translate(265,95); c.rotate(-Math.PI/2);
    block(c,dark,-57,-12,114,24);
    type(c,serial,ice,0,-1,18,97,'center');
    c.restore();
    block(c,gradient(c,['#000a22ad','#ffffff19','#ffffff00','#16142833','#000a22cc']),0,0,1024,192);
    c.restore();
  }


  // Rider editions use the whole laminate, particularly the areas visible
  // outside the bindings. Paint once in deck coordinates for both renderers.
  function signature(c,r,base) {
    const fill = colors => block(c,gradient(c,colors,true),0,0,1024,192);
    function star(x,y,size,color) {
      c.beginPath();
      for(let j=0;j<8;j++) {
        const a=j*tau/8, radius=j%2 ? size*.25 : size;
        c.lineTo(x+radius*Math.cos(a),y+radius*Math.sin(a));
      }
      c.fillStyle=color; c.fill();
    }
    function orbit(x,y,radius,width,color) {
      c.beginPath(); c.arc(x,y,radius,0,tau);
      c.strokeStyle=color; c.lineWidth=width; c.stroke();
    }
    c.save();
    if (base) { c.translate(1024,192); c.rotate(Math.PI); }
    switch(r.id) {
      case 'nova': {
        fill(base ? ['#360b6e','#fc0785','#87155d'] : ['#ec005a','#ff99da','#ff287e']);
        for(const [width,tint] of [[88,'#ae005b'],[75,'#ffecfe'],[54,'#69ffed'],[31,'#005582'],[24,'#ff3583']]) {
          c.beginPath(); c.moveTo(-10,180); c.bezierCurveTo(380,-190,610,390,1040,6);
          c.lineWidth=width; c.strokeStyle=tint; c.stroke();
        }
        for(const x of [144,870]) {
          for(let i=0;i<14;i++) disk(c,x+82*Math.cos(i*.45),96+67*Math.sin(i*.45),i%2?3:5,ice);
          star(x,96,79,'#9e064e'); star(x,96,67,ice); star(x,96,38,'#00e2e0');
          star(x+61,53,24,'#fffdcf'); star(x-63,128,15,ice);
        }
        break;
      }
      case 'jett':
        fill(['#ff4100','#ffb11a','#ff3206']);
        for(const x of [141,883]) {
          disk(c,x,96,121,'#080c23');
          for(let i=53;i<120;i+=7) orbit(x,96,i,2,'#514665');
          disk(c,x,96,45,lime); disk(c,x,96,15,ink);
          orbit(x,96,27,4,'#ff7109');
        }
        for(let i=0;i<55;i++) {
          const h=12+Math.pow(Math.sin(i*.75),2)*71;
          block(c,i%3 ? ink : lime,245+10*i,96-h,7,2*h);
        }
        break;
      case 'mika':
        fill(['#004959','#00bdb4','#083361']);
        for(let i=0;i<13;i++) {
          const x=80*i, y=94+52*Math.sin(i*.85);
          for(const d of [-1,1]) {
            orbit(x,y+116*d,81,3,'#62efdc');
            orbit(x,y+118*d,72,2,'#62efdc');
          }
        }
        for(const [x,y,size] of [[142,90,66],[223,141,30],[63,129,23],[876,101,61],[963,72,29],[789,64,32]]) {
          c.save(); c.translate(x,y); c.rotate(y);
          for(let j=0;j<5;j++) {
            c.rotate(tau/5); c.beginPath(); c.moveTo(0,0);
            c.bezierCurveTo(-size,-size*.64,0,-size*1.32,0,-size*.82);
            c.bezierCurveTo(0,-size*1.32,size,-size*.64,0,0);
            c.fillStyle=j%2 ? '#ff95c5' : '#fff0e1'; c.fill();
          }
          disk(c,0,0,size*.29,'#fc2079'); disk(c,0,0,size*.13,'#ffde6e'); c.restore();
        }
        break;
      case 'rook':
        fill(['#100f17','#553942','#12121c']);
        for(const side of [-1,1]) {
          c.save(); c.translate(512,96); c.scale(side,1);
          for(let i=0;i<6;i++) {
            const x=156+i*66;
            c.beginPath(); c.moveTo(x,-105); c.lineTo(x+91,0); c.lineTo(x,105);
            c.lineWidth=i%3===0?41:24; c.strokeStyle=['#ffbb29','#fff2bf','#dc580a'][i%3]; c.stroke();
            for (const y of [-58,58]) disk(c,x+41,y,5,ink);
          }
          c.restore();
        }
        break;
      case 'vesper':
        fill(['#2e115e','#ae4bde','#111055']);
        for(let i=0;i<120;i++) star((i*177)%1024,(i*i*43)%191,2+i%6,ice);
        for (const x of [161,863]) {
          orbit(x,96,79,2,'#fdc3fe'); orbit(x,96,73,1,ice);
          disk(c,x,96,61,ice); disk(c,x+(x<512?21:-21),80,52,'#5d2498');
          star(x,86,26,'#ffccff');
          for(const d of [-1,1]) disk(c,x+d*106,96,12,'#ed9cff');
        }
        break;
      case 'riff':
        fill(['#080818','#760626','#18051a']);
        c.save(); c.transform(1,-.14,-.34,1,0,95);
        for(let i=0;i<27;i++) for(let j=-4;j<=4;j++)
          if((i+j)%2) block(c,i%4===1?'#bbbad1':ice,i*42,j*42,42,42);
        c.restore();
        for(const x of [164,875]) {
          c.beginPath(); c.moveTo(x,-4); c.lineTo(x+109,-4); c.lineTo(x+11,69);
          c.lineTo(x+84,69); c.lineTo(x-99,198); c.lineTo(x-16,109); c.lineTo(x-102,109);
          c.closePath(); c.lineWidth=17; c.strokeStyle='#120725'; c.stroke();
          c.fillStyle='#ff063b'; c.fill();
        }
        break;
      case 'cosmo': {
        const spectrum=['#610ba6','#ff127a','#ff8817','#ebff26','#16ebd2','#1f3091'];
        fill(spectrum);
        for(const x of [105,917]) for(let j=18;j>=0;j--)
          disk(c,x+27*Math.sin(j*.47),96+21*Math.cos(j*.52),j*15+10,spectrum[j%6]);
        for(const x of [108,900]) {
          star(x,96,57,'#fff8bc'); star(x+85,62,23,ice); star(x-63,121,12,ice);
        }
        break;
      }
    }
    c.restore();
    c.save();
    c.translate(512,96); c.transform(1,0,-.2,1,0,0);
    const w=base ? 422 : 261;
    block(c,ink,-w/2,-60,w,120);
    block(c,r.deck,-w/2,55,w,5);
    type(c,(base?r.name:r.boardName).toUpperCase(),ice,0,base?-6:-12,base?118:63,w-28,'center');
    if(!base) type(c,r.number+'  /  '+lengthCM(r.id)+' CM',r.deck,0,30,21,149,'center');
    c.restore();
    if(!base) inserts(c);
  }

  // A maple stringer, sun disk and three bands of breaking surf. One
  // cached print serves the board browser, both renderers and the locker.
  function marea(c, base) {
    const sea = '#005460', foam = '#fff3d6', sun = '#ff6933';
    block(c, base ? sea : '#f4b658', 0,0,1024,192);
    for (let i = 0; i < 44; i++) {
      const y = i*4.6;
      c.beginPath(); c.moveTo(0,y);
      c.bezierCurveTo(300,y+13*Math.sin(i*.7),600,y-9,1024,y);
      c.lineWidth = i%6 ? 1 : 2;
      c.strokeStyle = base ? '#2ed7ce44' : '#9a4c2460'; c.stroke();
    }
    block(c, foam, 0,92,1024,8);
    block(c, sea, 0,95,1024,2);
    disk(c, 795,84,72,foam);
    disk(c, 795,84,65,sun);
    for (const [i, paint] of [foam, '#00c7bc', sea].entries()) {
      const y = i * 17;
      c.beginPath(); c.moveTo(0,118+y);
      c.bezierCurveTo(228,26+y,438,270+y,650,88+y);
      c.bezierCurveTo(784,-20+y,795,101+y,750,90+y);
      c.bezierCurveTo(790,69+y,705,39+y,722,93+y);
      c.bezierCurveTo(750,167+y,876,120+y,1024,78+y);
      c.lineTo(1024,200); c.lineTo(0,200); c.closePath();
      c.fillStyle = paint; c.fill();
    }
    disk(c, 174,92,68,sea);
    emblem(c,'zen',174,91,63,foam,sea);
    type(c, base ? 'KENNETH' : 'MAREA', base ? foam : sea, 448,93,82,288,'center');
    if (!base) inserts(c);
  }
  const shapes = new Map();
  const shape = (id, board = 0) => shapes.get(id)?.[board] ?? 0;
  const lengths = [];
  const lengthCM = (id,board=0) => lengths[shape(id,board)];
  const span = index => (lengths[index] || 156)/156;
  const outlines = [
    // waist, taper, tail / nose length, end width, curvature, lift
    [.160, 0,    .16, .16, .13, 2,    .095], // round twin
    [.166, 0,    .10, .10, .69, 2,    .072], // blunt park
    [.157, .063, .14, .26, .09, 1.22, .128], // alpine spear
    [.174, .102, .09, .24, .42, 1.74, .142], // setback surf
    [.154, .026, .12, .17, .55, 1,    .083], // beveled race
    [.163, .05,  .24, .24, .08, 2.6,  .115], // elongated oval
    [.162, 0,    .14, .14, .24, 1,    .103], // diamond twin
    [.199, .08,  .28, .51, .05, 1.5,  .10]   // Marea rounded pin
  ];
  // Running length (cm), waist factor, taper, tail, nose, tip and
  // upturn. Series cuts remain distinct within each rider's line.
  const cuts = {
    nova:   [153,1,0,1,1,0,1],
    jett:   [158,1.065,.012,.76,.84,.2,.91],
    mika:   [144,.965,-.019,1.32,1.16,-.09,.87],
    rook:   [162,1.096,-.03,.81,1.06,.13,1.12],
    vesper: [156,.93,.047,1.01,1.38,-.06,1.09],
    riff:   [149,1.045,-.044,.69,.77,.23,.83],
    zen:    [155,1.01,.035,1.23,1.27,-.02,1.06],
    cosmo:  [152,1.062,-.014,1.52,1.31,-.05,1.19]
  };
  for(const [id,[cm,width,bias,back,front,cap,rocker]] of Object.entries(cuts)){
    shapes.set(id,[0,-4,5,3,-2,2,4].map((offset,n)=>{
      const index = id==='nova' ? n : id==='zen' && !n ? 7 : outlines.length;
      lengths[index]=cm+offset;
      if(index===outlines.length) {
        const [w,t,l,r,e,p,h]=outlines[n];
        outlines.push([w*width,t+bias,l*back,r*front,Math.max(.04,Math.min(.92,e+cap)),p,h*rocker]);
      }
      return index;
    }));
  }
  // Keep the original kit indices. A separate end width and curvature
  // at the nose allow directional decks without a second mesh or seam.
  const editions = {
    nova:   [.162, 0,    .28, .28, .10, 1.53, .109],          // star tips
    jett:   [.179, 0,    .12, .12, .82, 2.7,  .080],          // blunt twin
    mika:   [.158,-.047, .29, .16, .14, 2.6,  .089,.55,1],    // fan tail
    rook:   [.181, .102, .11, .34, .84, 1,    .136,.31,1.7],  // square tail, shovel nose
    vesper: [.151, .083, .22, .43, .45, 1.76, .128,.05,1],    // lance
    riff:   [.171,-.064, .21, .25, .77, 1,    .095,.08,1],    // chisel
    zen:    outlines[7],
    cosmo:  [.176, .016, .38, .38, .07, 2.03, .121]           // capsule
  };
  for (const [id,boards] of shapes) {
    const cut=editions[id];
    outlines[boards[0]]=cut;
    const [w,t,l,r,e,p,h]=cut;
    // Northstar and Goldwing inherit the rider's running length and
    // taper. Their upturns and tip widths differ from the badge boards.
    for(const [offset,profile] of [
      [4,[w*.98,t*.5,l*.8,r*.77,.18,1,h*.91,.12,1]],
      [-2,[w*.97,t+.016,l*.65,r*.9,Math.max(.35,e),p,h*.86,.47,1.25]]
    ]) {
      boards.push(outlines.length);
      lengths.push(lengths[boards[0]]+offset);
      outlines.push(profile);
    }
  }
  function section(board, x) {
    const [waist, taper, tail, nose, end, curve, lift, front=end, arc=curve] = outlines[board] || outlines[0];
    const tip=x<0 ? end : front, power=x<0 ? curve : arc;
    const u = Math.abs(x), l = x < 0 ? tail : nose;
    const k = Math.max(0, (u - 1 + l) / l);
    const w = (waist + (board === 7 ? -.018 : .036) * u * u) * (1 + taper * x);
    const radius = power === 1 ? 1 - k : Math.sqrt(Math.max(0, 1 - k ** power));
    return { half: Math.min(w,.216) * (tip + (1 - tip) * radius), rise: lift * k * k * (1 + 2 * x * taper) };
  }
  const profiles = outlines.map((_, board) =>
    Array.from({length:49}, (_, i) => {
      // Spend the mesh budget on the tight nose and tail curves.
      const x=-Math.cos(i*Math.PI/48);
      return {x,...section(board,x)};
    }));
  function outline(c, board) {
    c.beginPath();
    for (const sign of [-1, 1]) for (let i = -24; i <= 24; i++) {
      const x = -sign * Math.sin(Math.PI*i/48);
      c.lineTo(512 * (1 + x), 96 + sign * 440 * section(board, x).half);
    }
    c.closePath();
  }
  const rims = outlines.map((_, board) => {
    const points = [];
    for (const side of [-1, 1]) for (const u of [-1,-.998,-.989, -.97, -.92, -.84, -.7, -.36, 0, .36, .7, .84, .92, .97,.989,.998, 1]) {
      const x = -side * u, edge = section(board, x);
      points.push([x * span(board), .048 + edge.rise, side * edge.half]);
    }
    return points;
  });
  function canvas(doc, w, h, paint) {
    const surface = doc.createElement('canvas');
    surface.width = w;
    surface.height = h;
    // These immutable prints feed both the software fallback and GL uploads.
    // Keep their source pixels CPU-backed to avoid reading back a GPU canvas
    // on every board, bib or flag drawn by Classic.
    paint(surface.getContext('2d', { willReadFrequently:true }), w, h);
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
  return { sign, pylon, bib, jersey, deck, emblem, team, canvas, sample, shape, span, lengthCM, section, outline, rims, profiles };
})();
if (typeof module !== 'undefined') module.exports = FieldPrint;
