'use strict';

function mountain(canvas, slowDevice=false, preview=false) {
  // The Classic path issues hundreds of small shapes per frame. Keep its
  // canvases together after a WebGL overload to avoid cross-device copies.
  const context=(surface,alpha=true)=>surface.getContext('2d',slowDevice ? {alpha,willReadFrequently:true} : {alpha});
  const c = context(canvas,false);
  const dunes=Ride.course===6,canyon=dunes||Ride.course===1,city=Ride.course===2,everest=Ride.course===5,storm=everest||Ride.course===3,talgar=Ride.course===4,trail=Ride.courses[Ride.course];
  const lightKey=Festival.lighting[Ride.course];
  const shadeInk='#'+lightKey.shade.toString(16).padStart(6,'0');
  // A cold start should only request the selected light and mountain.
  const skies = new Map();
  let night=false, lane=0;
  const { clamp, rise, length } = Ride, pi = Math.PI;
  const bend = z => trail.sweep * Ride.bend(z);
  let W, H, F, horizon, eye, camX, camZ, angle, ground, now;
  let quality = 1;
  let ratio = 1, panorama, source;

  function resize() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    const pixels = slowDevice && !quality ? Math.sqrt(355000/(W*H)) : 1.5;
    const r = Math.min(window.devicePixelRatio || 1, pixels, (800+800*quality) / Math.max(W, H));
    ratio = r;
    const width=Math.round(W*r), height=Math.round(H*r);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    c.setTransform(r, 0, 0, r, 0, 0);
  }

  // The camera rolls and zooms slightly. Keep a margin for the corners.
  function outside(x,y,rx,ry) {
    const margin = Math.max(W,H) * .08;
    return x+rx < -margin || x-rx > W+margin || y+ry < -margin || y-ry > H+margin;
  }
  function poly(p, color, line, w) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < p.length; i++) i ? c.lineTo(p[i][0], p[i][1]) : c.moveTo(p[i][0], p[i][1]);
    c.closePath();
    c.fill();
    if (line) {
      c.strokeStyle = line;
      c.lineWidth = w || 1;
      c.stroke();
    }
  }

  function stroke(a, b, width, color) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }

  function ellipse(x, y, rx, ry, color) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, pi * 2);
    c.fillStyle = color;
    c.fill();
  }

  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }

  function txt(a, x, y, size, col = 'white', align = 'center') {
    c.font = 'bold ' + size + 'px Barlow, sans-serif';
    c.fillStyle = col;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(a, x, y);
  }

  function rand(n) {
    let a = Math.sin(n * 132.31 + 12.983) * 12201.193;
    return a - Math.floor(a);
  }

  // Immutable seeds are independent of frame rate, viewport and exposure.
  const climate = trail.climate;
  const flakes = Array.from({length: storm ? 300 : 96}, (_, j) => ({
    x: rand(j), y: rand(-j), vx: (14+j%27)*trail.wind/6,
    vy: (43+j%64)*Math.sqrt(climate.fall/2),
    radius: climate.size*(.63+.45*(j%3))*(.69+.55*rand(j+172))
  }));

  // Most points on a cross section share the same centre and horizon.
  const sections = new Map();
  const points = [], rows = [];
  let cursor = 0;

  function point(x, z, y = 0) {
    let sample = sections.get(z);
    if (!sample) {
      const k = F / Math.max(1, z - camZ);
      sample = rows[sections.size] ??= [0,0,0];
      sample[0] = W * 0.5 + (bend(z) - camX - (z - ground) * angle) * k;
      sample[1] = horizon + (eye - rise(z)) * k;
      sample[2] = k;
      sections.set(z, sample);
    }
    const out = points[cursor++] ??= [0,0,0];
    out[0] = sample[0] + (Ride.spread(x,z) + Ride.offset(x,z)) * sample[2];
    out[1] = sample[1] - (y + Ride.surface(x,z)) * sample[2];
    out[2] = sample[2];
    return out;
  }
  const white = '#fbfeff', ink = '#081939', blue = '#1046ac', lime = '#e1ff18', red = '#ff4c1d';

  // Snow-covered evergreens are cached from simple ink and snow shapes.
  const trees = Array.from({ length: 5 }, (_, i) => {
    const tr = document.createElement('canvas');
    tr.width = 224;
    tr.height = 420;
    const b = context(tr);

    function fill(p, color) {
      b.beginPath();
      for (const a of p) b.lineTo(...a);
      b.closePath();
      b.fillStyle = color;
      b.fill();
    }
    b.fillStyle = ink;
    b.fillRect(107, 170, 12, 242);
    for (let j = 6; j >= 0; j--) {
      const w = 22 + j * 12 + rand(i * 8 + j) * 9, y = 6 + j * 42, bot = y + 92 + j * 5;
      const edge = [];
      for (let p = 0; p < 9; p++) {
        const xx = p / 4 - 1;
        edge.push([112 + xx * w, bot - 20 * xx * xx - rand(j * 93 + i * 8 + p) * 23]);
      }
      fill([[111, y], ...edge], ['#0d2950', '#122f5b', '#061e3e', '#123769', '#0c2345'][i]);
      fill([[111, y], ...edge.slice(0, 5).map(([a, h]) => [a + (112 - a) * 0.08, h - 7])], '#184481');
      fill([[112, y - 5], ...edge.map(([a, h]) => [112 + (a - 112) * 0.84, h - 25])], '#7faedf');
      fill([[111, y - 5], ...edge.slice(0, 6).map(([a, h]) => [112 + (a - 112) * 0.77, h - 30])], '#ecfaff');
    }
    // Raised snow ridges on the drooping needle clusters.
    for(let k=0;k<32;k++) {
      const d=k%2?1:-1, h=71+Math.floor(k/2)*18, u=112+d*(.12+rand(i*21+k)*.12)*h;
      fill([[u,h],[u-13*d,h-14],[u+5*d,h+2],[u+2*d,h+6]],'#e8f6ff');
    }
    return tr;
  });

  function pine(x, z, height, seed, padded = false) {
    const [px, py, k] = point(x, z), h = height * k, w = h * 0.52;
    if (px + w * 0.55 < 0 || px - w * 0.55 > W || py - h > H || h > H * 4) return;
    if (padded && dunes) {
      poly([[px-k*.64,py],[px-.46*k,py-h],[px+.24*k,py-.9*h],[px+.72*k,py]],'#8a3d32');
      rect(px-.45*k,py-.65*h,.9*k,.25*k,'#68fffa');
      return;
    }
    if (padded) {
      c.drawImage(trees[seed], px - w / 2, py - h, w, h - k);
      rect(px - 0.39*k, py - 1.36*k, 0.78*k, 1.36*k, '#ff6123');
      for (const band of [0.38, 1.07]) rect(px - 0.4*k, py - band*k, 0.8*k, 0.11*k, white);
      return;
    }
    if(storm){
      const r=h*.28;
      for(let i=0;i<3;i++){
        const u=px+(i-1)*r*.8,tip=py-h*(1.06+.65*rand(seed+i)),slant=r*(rand(seed-i)-.5);
        const a=u+slant;
        poly([[u-r,py],[a-.54*r,tip],[a+.4*r,tip+.15*r],[u+r,py]],['#3a758d','#498fa4','#559faf'][i]);
        poly([[u-.18*r,py],[a-.18*r,tip],[a+.4*r,tip+.15*r],[u+r,py]],'#8cd1e8');
        poly([[a-.54*r,tip],[a,tip-r*.36],[a+.4*r,tip+.15*r],[a-.18*r,tip+.4*r]],'#dffbff');
      }
      return;
    }
    if(city||canyon){
      const width=x===0?5*k:Math.min(k*(Math.abs(x)-10.8)*1.4,8*k), top=py-h*1.75;
      if(city){
        rect(px-width/2,top,width,py-top,'#182754');
        rect(px-width/2,top,width,.31*k,seed%2?'#ff46ab':'#00ffff');
        rect(px-width*.46,top,width*.033,py-top,seed%2?'#ff46ab':'#00ffff');
        for(let j=1;j<=7;j++) {
          const y=top+h*.19*j;
          rect(px-width*.37,y,width*.74,k*.66,(j+seed)%3?'#80cafa':'#ffd279');
          if(quality && width>35) rect(px+((seed+j)%4-2)*width*.14,y,width*.14,k*.72,'#182754');
        }
      }else{
        for(const [i,col] of [dunes?'#ffbf72':'#fcfbff','#ffad74','#f87642','#b44343','#ff925b','#9c3f44','#723750'].entries()){
          const radius=width*(.28+i*.038), y=top+(i===0?0:(i-1)*h*.29+.04*h);
          rect(px-radius,y,radius*2,h*(i===0?.05:.31),col);
          rect(px+.26*radius,y,radius*.74,h*(i===0?.05:.31),'#31103955');
        }
      }
      return;
    }
    c.drawImage(trees[seed], px - w / 2, py - h, w, h);
  }

  function strip(a, b, u, v, col, h = 0) {
    poly([point(u, a, h), point(v, a, h), point(v, b, h), point(u, b, h)], col);
  }

  const marks=[[],[]];
  function snow(z, d) {
    const a = Math.max(z, camZ + 1), b = z + d;
    if (b <= a) return;
    const bridge=Ride.overpass;
    if (bridge && z>=1204 && z<1324) {
      // Painter order cannot interleave coincident decks. Follow the
      // chosen branch only once the rider has committed at the divider.
      for (const side of [-1,1]) {
        if (ground>=1198 && lane!==side) continue;
        const low=side!==bridge.side;
        const sheltered=low && z>=bridge.start && z<bridge.end;
        strip(a,b,.3*side,12*side,sheltered?'#5484ae':dunes?'#ffd496':night?'#91b2ed':'#edf8ff');
        for(const edge of [.52,10.9]) {
          const start=point(side*edge,a,.2), end=point(side*edge,b,.2);
          stroke(start,end,Math.max(1,end[2]*.18),low?'#46ffff':'#ffbc13');
        }
      }
      return;
    }
    const p = point(0, a);
    // Cull whole strips behind the chase camera on large jumps.
    const end = point(0,b);
    if (p[1] - p[2]*10 > H*1.1 && end[1] - end[2]*10 > H*1.1) return;
    const shade = rand(z);
    const band = (l,r,col) => {
      const v=[point(l,a),point(r,a),point(r,b),point(l,b)];
      v[0][1]++;v[1][1]++;v[2][1]--;v[3][1]--;
      const margin = .08 * Math.max(W,H);
      if (Math.max(v[0][0],v[1][0],v[2][0],v[3][0]) < -margin ||
          Math.min(v[0][0],v[1][0],v[2][0],v[3][0]) > W+margin ||
          Math.min(v[0][1],v[1][1],v[2][1],v[3][1]) > H+margin) return;
      poly(v,col);
    };
    const surface=dunes?(night?'#c17369':'#ffbd6e'):talgar?(night?"#778bd0":"#adbff0"):storm?(night?'#84aac5':'#d4eaf6'):canyon?(night?'#c8bcf2':'#fff3df'):city?(night?'#b5a8fc':'#e9f8ff'):night?'#93b4f9':'#f2faff';
    const verge=dunes?(night?'#772e52':'#d46d33'):talgar?"#425895":storm?(night?'#5583a4':'#9ecadd'):night?'#6181bb':'#d1eaff';
    band(-170,-11,verge);
    band(11,170,verge);
    const fork = Ride.forkAt(a) || Ride.forkAt(b);
    const shelf = b >= Ride.shelf.start && a <= Ride.shelf.end;
    // Away from the fork and shelf, join the flat centre on low budgets.
    const bowl = Ride.wallAt((a+b)*.5);
    if (!quality && !fork && !shelf && !bowl) band(-11.2,11.2,surface);
    else for(const d of [-1,1]) {
      if(d===Ride.shelf.side && b>=Ride.shelf.start && a<=Ride.shelf.end){
        band(6*d,7*d,surface);
        band(7*d,8.2*d,night?'#8260ad':'#b399d6');
        band(8.2*d,11.2*d,surface);
      }else if (bowl) {
        band(6*d,7.25*d,surface);
        band(7.25*d,8.3*d,dunes?'#e79754':storm?(night?'#46739b':'#89b6d5'):night?'#687ebf':'#adcfee');
        band(8.3*d,9.3*d,dunes?'#eb9f52':night?'#6b92c6':'#afd4f7');
        band(9.3*d,10.5*d,dunes?'#dc8844':night?'#5d7dad':'#98c0ec');
        band(10.5*d,11.2*d,surface);
      }else band(6*d,11.2*d,surface);
      if(fork){
        band(.34*d,6*d,surface);
        band(0,.34*d,d===1?verge:canyon?'#924739':city?'#413779':'#7b9cbe');
      }else band(0,6*d,surface);
    }
    if (quality && z-ground<68) {
      const cover=Festival.shelter(Ride.course,0,(a+b)*.5);
      if (cover>.045) {
        c.globalAlpha=.135*cover;
        strip(a,b,-10.9,10.9,shadeInk);
        c.globalAlpha=1;
      }
    }
    if (!dunes && quality && z - ground < 30) {
      const u = (shade - .5)*18;
      poly([point(u,a),point(u+.14,a),point(u-.24,b),point(u-.31,b)],'#71a3db24');
      poly([point(u+.15,a),point(u+.21,a),point(u-.2,b),point(u-.23,b)],'#ffffff80');
    }
    if(dunes){
      const salt = Festival.saltFlat(z);
      if(salt>.03) {
        c.globalAlpha=salt*.67;
        strip(a,b,-11,11,night?'#cf9f9d':'#ffebc3');
        c.globalAlpha=1;
      }
      const u=1.45*Math.sin(a*.24), radius=bowl?7:11;
      poly([point(-radius,a),point(radius,b),point(radius,b+u*.17),point(-radius,a+.3)],'#aa48272a');
      for(const side of [-1,1]){
        const crest=(z)=>point(side*33,z,(1-.8*salt)*(11+6*Math.sin(z*.057+side)+2*Math.cos(z*.13)));
        poly([point(side*11,a),point(side*11,b),crest(b),crest(a)],side===1?'#b9502966':'#ffc26f78');
      }
    }
    // The same pockets as the mesh renderer, blended into the snow strips.
    for (let x=-9; x<10; x+=2) {
      const depth=Ride.driftAt(x,(a+b)/2);
      if (!depth) continue;
      c.globalAlpha = depth*(.54+.12*Math.sin(a*.65+x*2.8));
      band(x-1,x+1,dunes ? '#ffe4a7' : '#fffafa');
      c.globalAlpha=1;
    }
    if (everest || Ride.lineAt((a+b)/2) || trail.glaze.some(p=>p.start<b && p.end>a)) {
      const stride = quality || z-ground<22 ? 2 : 4;
      for (let x=-10+stride*.5; x<10; x+=stride) {
        const ice = Ride.iceAt(x,(a+b)*.5);
        if (!ice) continue;
        c.globalAlpha = .65*ice;
        band(x-stride*.5,x+stride*.5,dunes ? '#fff0c7' : night ? '#277abc' : '#46a4ee');
        if (!quality && z-ground>32) continue;
        c.globalAlpha = .32*ice;
        const streak = x + .62*Math.sin(x*7+a*.19);
        band(streak,streak+.09,'#ecffff');
      }
      const run=Ride.lineAt((a+b)/2);
      if (run && b<=run.foot) {
        const x=Ride.fastLineX(run,a), y=Ride.fastLineX(run,b);
        c.globalAlpha=.38*Ride.glaze(x,a);
        poly([point(x-.33,a),point(x+.33,a),point(y+.33,b),point(y-.33,b)],dunes?'#fffce4':'#beffff');
      }
      c.globalAlpha = 1;
    }
    const cast = Festival.skyline(Ride.course,0,a+d*.5);
    if (cast && !bowl && z-ground<85) {
      c.globalAlpha = cast;
      band(-11,11,city?'#6155be':canyon?'#905f98':'#274e92');
      c.globalAlpha = 1;
    }
    const spill = Ride.flood(5, a + d * .5);
    if (spill && !bowl) {
      c.globalAlpha = .54 * spill;
      band(-11,0,city?'#79e9ff':'#cdfaff');
      band(0,11,city?'#ffc6ff':canyon||talgar?'#ffefc1':'#cdfaff');
      c.globalAlpha = 1;
    }
    for (const sign of[-1, 1]) {
      const s = sign, a1 = 11.35 * s, w = 1.58 + rand(z / 2 + s) * 1.85;
      if (bowl<3.1 && (quality || z-ground<34)) {
        band(s * 9.8, s * 10.7, dunes?'#df7a36':night?'#5c8bc2':'#e0f2ff');
        if (quality) band(s * 10.65, s * 10.74, '#8dbef5');
      }
      poly([point(a1, a), point(a1, b), point((12 + w) * s, b, w * 0.75), point((12 + w) * s, a, w * 0.9)], dunes ? (s===1?'#ffca71':'#c46135') : s === 1 ? '#effaff' : '#a8d2ff');
      if(storm && z%16===0) {
        const [u,v,r]=point(s*10.98,a);
        rect(u-.085*r,v-3.2*r,.17*r,3.2*r,ink);
        rect(u-.14*r,v-3.44*r,.28*r,.96*r,red);
        rect(u-.14*r,v-3.58*r,.28*r,.14*r,white);
      }
      if (z % 12 === 0) {
        const [x, y, k] = point(s * 10.94, a);
        if (x > -k && x < W + k) {
          rect(x - k * 0.06, y - k * 1.26, k * 0.12, k * 1.26, ink);
          rect(x - k * 0.063, y - k * 1.29, k * 0.126, k * 0.51, red);
          rect(x - k * 0.064, y - k * 1.17, k * 0.13, k * 0.11, white);
        }
      }
      if (!bowl && (z % 12 === 0 || z % 28 === 0)) {
        poly([point(11 * s, a), point((7 - shade * 7) * s, a + 1.5), point(11 * s, b + 0.5)], '#c4dcfb88');
      }
    }
    const gap=Ride.gapAt(z);
    if (gap) {
      const {x,w,start,end}=gap;
      const edgeColor=(z-start)%8 ? ink : '#ff6e28';
      band(x-w,x+w,storm?'#163a57':city?'#261751':canyon?'#643237':'#102e57');
      for(const d of [-1,1]){
        const l=x+d*w;
        band(l-.16,l+.16,edgeColor);
        stroke(point(l,a),point(x-d*w,b),p[2]*.045,'#7191a8');
        if(z===start || b===end){
          const at=z===start?start:end;
          const [u,v,k]=point(l,at);
          rect(u-k*.06,v-2.8*k,k*.12,k*2.8,ink);
          rect(u+(d<0?-.93:0)*k,v-2.72*k,.93*k,1.26*k,z===start?'#ff652c':'#39f4ff');
        }
      }
    }
    if (!gap && z - ground < (18+49*quality)) {
      // Grooming marks and windblown streaks
      marks[0].length=marks[1].length=0;
      for (let i = 0; i < (quality ? 8 : 4); i++) {
        const x = (rand(z * 37 + i) - 0.5) * 21, y = a + (b - a) * rand(z * 11 + i);
        if(!quality && i>1) break;
        const a0=point(x,y), b0=point(x + 0.02 + rand(z + i) * 0.13, y + 0.07), d0=point(x + 0.16, y + 0.5 + rand(i - z) * 2);
        marks[i%3 ? 0 : 1].push(a0,b0,d0);
      }
      for(let j=0;j<2;j++) {
        const group=marks[j];
        if(!group.length)continue;
        c.beginPath();
        for(let i=0;i<group.length;i+=3) {
          c.moveTo(group[i][0],group[i][1]);c.lineTo(group[i+1][0],group[i+1][1]);
          c.lineTo(group[i+2][0],group[i+2][1]);c.closePath();
        }
        c.fillStyle=j?'#fff':'#d7eaff';
        c.fill();
      }
      c.beginPath();
      for (let i = -3; i <= 3; i++) {
        const x = i * 3 + Math.sin(z / 27 + i);
        const p0=point(x,a),p1=point(i*3+Math.sin(b/27+i),b);
        c.moveTo(p0[0],p0[1]);c.lineTo(p1[0],p1[1]);
      }
      c.lineWidth=Math.max(.55,p[2]*.013);c.strokeStyle='#b8d9fc88';c.stroke();
    }
  }

  function fence(z, s) {
    const x = 11.1 * s, h = 0.94;
    const p = point(x, z), q = point(x, z + 6), r = point(x, z + 6, h), t = point(x, z, h);
    if ((p[0] < -100 && q[0] < -100) || (p[0] > W + 100 && q[0] > W + 100)) return;
    poly([p, q, r, t], z % 24 === 0 ? blue : '#0e2858');
    stroke(r, t, t[2] * 0.05, lime);
    for (let j = 0; j < 3; j++) {
      const v = z + 0.45 + 1.65 * j;
      poly([[v, .85], [v+.38, .85], [v+.38, j?.45:.08], [v, j?.45:.08]].map(([d, y]) => point(x, d, y)), white);
    }
  }

  const fabric=FieldPrint.canvas(document,192,704,g=>FieldPrint.pylon(g,Ride.course));
  const gates=new Map();
  function flag(x,z,t) {
    const [a,b,k]=point(x,z), d=Math.sign(x);
    if(a < -3*k || a > W+3*k)return;
    rect(a-.055*k,b-8.2*k,.11*k,8.2*k,ink);
    c.save();
    c.translate(a,b-8.12*k);
    c.transform(k,0,.034*k*Math.sin(t*3+z),k,0,0);
    c.drawImage(fabric,d<0?-1.92:0,0,1.92,7.04);
    c.restore();
  }

  function arch(z, title, color) {
    const [x, y, k] = point(0, z);
    if (k > H * 0.32) return;
    c.save();
    c.translate(x, y);
    c.scale(k * Ride.spread(10.2,z)/10.2, k);
    for (const s of[-1, 1]) {
      rect(10.2 * s - 0.5, -9, 1, 9, ink);
      rect(10.2 * s - 0.78, -3, 1.56, 3, color);
      for (let i = 0; i < 4; i++) rect(10.2 * s - 0.55, -4.05 - i * 0.8, 1.1, 0.3, color);
    }
    rect(-10.96, -9.82, 21.92, 2.48, ink);
    if(!gates.has(title))gates.set(title,FieldPrint.canvas(document,960,160,(g,w,h)=>FieldPrint.sign(g,w,h,title,color,ink)));
    c.drawImage(gates.get(title),-7.5,-9.82,15,2.48);
    for(const d of [-1,1])for(let j=0;j<4;j++)rect(d*(8.2+j*.64)-.14,-9.82,.28,2.48-j*.49,color);
    c.restore();
  }

  // Reuse the same window and roof work as a mip-friendly 2D sprite.
  const chalet = document.createElement('canvas');
  chalet.width = 384;
  chalet.height = 320;
  {
    const g = context(chalet);
    g.translate(192,320);
    g.scale(32,32);
    const block = (x,y,w,h,color) => { g.fillStyle=color; g.fillRect(x,y,w,h); };
    block(-4.8,-5.7,9.6,5.7,talgar?'#2e447c':'#864d44');
    for (const [y,color] of [[-9.3,ink],[-9.78,white]]) {
      g.beginPath();
      g.moveTo(-5.65,y+4.18); g.lineTo(0,y); g.lineTo(5.65,y+4.18);
      if(color===white){g.lineTo(4.97,y+4.18);g.lineTo(0,y+1.02);g.lineTo(-4.97,y+4.18);}
      g.fillStyle=color; g.fill();
    }
    for(let i=0;i<5;i++){
      block(i*1.82-4.3,-5,1.32,1.65,'#ffd76b');
      block(i*1.82-3.69,-5,.1,1.66,ink);
      block(i*1.82-4.3,-2.26,1.32,1.65,ink);
    }
    block(-5,-3,10,.4,talgar?'#0b555c':ink);
    block(-4.8,-4.01,9.6,.13,ink);
    block(-4.84,-.33,9.68,.33,'#748fcb');
  }
  function lodge(z, s) {
    const [x,y,k] = point(s*18,z);
    if(outside(x,y-5*k,6*k,5*k)) return;
    c.drawImage(chalet,x-6*k,y-10*k,12*k,10*k);
  }

  // Staggered rock spurs and cast shadows give the drop a scale reference
  // in the software renderer. Use the same spacing as the 3D escarpment.
  function outcrop(x,z,height,seed) {
    const [u,v,k] = point(x,z);
    const r = k*12, h = k*height*.82, top = v-h;
    if(outside(u,v-h*.44,1.55*r,h*.8)) return;
    if (city || storm || canyon) return pine(x,z,height*.51,seed);
    const t = u + Math.sin(seed)*r*.3;
    const left = [u-r,v], right = [u+r,v], peak = [t,top], foot = [t+.34*r,v+.08*h];
    poly([left,foot,right,[u+1.45*r,v+.13*h],[t,v+.22*h]],'#12236061');
    poly([left,[u-.82*r,top+.32*h],peak,foot],talgar?'#26376b':'#52658d');
    poly([peak,[u+.81*r,top+.4*h],right,foot],talgar?'#516bb1':'#89a9d5');
    poly([[u-.85*r,top+.38*h],peak,[u+.85*r,top+.44*h],[t+.22*r,top+.26*h],
      [t+.14*r,top+.47*h],[t-.26*r,top+.24*h]],talgar?'#b2d5ff':white);
  }

  // Rasterise each moving part once, including both faces of the balloon.
  const sprites=new Map();
  function sprite(kind){
    if(sprites.has(kind)) return sprites.get(kind);
    const faces=Festival.models[kind];
    const pts=faces.flatMap(f=>f.points);
    const w=Math.max(...pts.map(p=>Math.abs(p[0])))*2+.05,h=Math.max(...pts.map(p=>Math.abs(p[1])))*2+.05;
    const r=Math.min(100,1024/Math.max(w,h));
    const tile=document.createElement('canvas');
    tile.width=Math.ceil(w*r);tile.height=Math.ceil(h*r);
    const g=context(tile);
    g.translate(tile.width*.5,tile.height*.5);
    g.scale(r,-r);
    for(const f of faces){
      if(kind==='balloon' && f.points[0][1]>3 && f.points.some(p=>p[2]<-0.01))continue;
      if(kind==='airship' && f.points.every(p=>p[2]<=.001))continue;
      g.fillStyle='#'+f.color.toString(16).padStart(6,'0');
      g.beginPath();
      for(const [x,y] of f.points) g.lineTo(x,y);
      g.closePath();
      g.fill();
    }
    const result={tile,w,h};
    sprites.set(kind,result);
    return result;
  }

  if (!preview) Festival.prepare(Ride.course, sprite);

  function underpass(z) {
    const roof=Ride.overpass;
    if (!roof || z<roof.start || z>=roof.end || z+4<=camZ+1 || (ground>=1198 && lane===roof.side)) return;
    const a=Math.max(z,camZ+1);
    const p=(i,at)=>point(...Ride.underpassPoint(i,at));
    for (let i=0;i<8;i++) {
      const u=p(i,a), v=p(i+1,a), w=p(i+1,z+4), t=p(i,z+4);
      poly([u,v,w,t],(i+z/4)%3 ? (canyon?'#70374a':'#244577') : ink);
      if (z===roof.start || (z-roof.start)%12===0) stroke(u,v,Math.max(1,u[2]*.2),'#'+roof.trim.toString(16).padStart(6,'0'));
      if (i===1 || i===7) stroke(u,t,Math.max(1,t[2]*.16),'#4fffff');
    }
  }
  function tunnel(z, gallery=false) {
    if (z + 8 <= camZ + 1) return;
    const a = Math.max(z, camZ + 1), b = z + 8;
    const accent = city?(z % 24 === 0 ? '#f447ad' : '#24e5ff'):canyon?'#ffb75b':'#7deaff';
    const ice=!dunes && !canyon && !city && (gallery || z<550 || z>=1600);
    const stone=ice ? (talgar ? ['#412d85','#5354ad','#8c95ef','#44368d'] :
      ['#1a507f','#3883a8','#559cbe','#367597','#24639b']) : dunes ? ['#773638','#974433','#a8513a','#84372c'] :
      canyon ? ['#59273a','#682f42','#753747'] : ['#122243','#1e3960','#253763','#193159'];
    for(const side of (gallery ? [gallery.side] : [-1,1])){
      function arc(i,at) {
        const [x,y]=gallery ? Ride.galleryPoint(i,at,side) : Ride.vaultPoint(side,i,at);
        return point(x,at,y);
      }
      let front=arc(0,a),rear=arc(0,b);
      for(let i=1;i<=(gallery ? 10 : 9);i++){
        const f=arc(i,a),r=arc(i,b);
        poly([front,rear,r,f],stone[(i+(dunes || ice ? Math.abs(z/8)%3 : 0))%stone.length]);
        if(gallery && (i===1 || i===10 || (i+z/8)%3===0)) {
          const shine = ice ? '#a2faff38' : canyon ? '#ffc1842b' : '#709cff33';
          poly((z/8+i)%2 ? [front,rear,f] : [f,rear,r],shine);
        }
        if(!gallery && !Ride.vault(z-1) && a===z && z>camZ+2) {
          const rim=(k,outer)=>{
            const [x,y,depth]=Ride.portalPoint(side,k,z,outer);
            return point(x,z+depth,y);
          };
          const inner=rim(i-1,false), outer=rim(i,false);
          poly([inner,outer,rim(i,true),rim(i-1,true)],stone[i%stone.length]);
          poly([front,f,outer,inner],ice?'#a9edff':dunes?'#ffd098':accent);
        }
        if(ice && (z/8+i+side)%7===0) stroke(front,r,r[2]*.08,'#bbfaff');
        if((!ice && z%24===0) || (gallery ? z+8===gallery.end : !Ride.vault(z+8)))
          stroke(rear,r,r[2]*.29,dunes?'#ffad60':accent);
        if(i===1 || i===4 || i===8) stroke(f,r,r[2]*.14,accent);
        front=f; rear=r;
      }
      stroke(point(11.4*side,a,1),point(11.4*side,b,1),point(0,b)[2]*.17,dunes?'#76ffef':accent);
    }
    if (gallery) {
      const low = gallery.side;
      strip(a,b,low*.4,low*11.6,canyon ? '#55253352' : '#146ebf32');
      for(const x of [low*.45,low*11.5]) {
        const p=point(x,a,.75), q=point(x,b,.75);
        stroke(p,q,q[2]*.26,'#092149');
        stroke(p,q,q[2]*.13,ice?'#bdffff':accent);
        if(z%24===0) stroke(p,point(x,a,3.2),p[2]*.12,accent);
      }
      return;
    }
    poly([point(-11.7,a),point(11.7,a),point(11.7,b),point(-11.7,b)],dunes?'#61233780':'#29459660');
  }

  function gear(f) {
    if (Ride.overpass && ground>=1198 && f.z>1200 && f.z<1324 && f.x*lane<0) return;
    const { z, x, w, end, type } = f;
    if (end < camZ + 1) return;
    if (type === 'rail') {
      // A cable carries as many as 47 spans. Cull below the viewport
      // before projecting the supports and reflections.
      const last = point(x, end, (f.kicker?.height || f.airOnly || 2) + 1);
      if (end-ground<30 && last[1] > H*1.25 && eye-rise(end)>15) return;
    }
    let near = Math.max(z, camZ + 1);
    if (type === 'rail') {
      const sx = (d, h, n = 0) => point(Ride.railX(f,d) + n, d, h > 0 ? h + Ride.railHeight(f, d) - 0.65 : 0);
      const step = !quality && z-ground>42 ? 5 : 2.5;
      for (let i = Math.ceil((end - z) / step) - 1; i >= 0; i--) {
        const j = Math.max(near, z + i * step), k = Math.min(end, z + (i + 1) * step);
        if (k <= j) continue;
        const swap = (j+k)/2 >= f.switchAt && (j+k)/2 < f.switchEnd;
        const pop = Ride.popBand(f,(j+k)/2) || (f.kicker && (j+k)/2>=end-9);
        const trim = pop || f.receiver ? '#ffcb20' : swap ? '#39f4ff' : '#ff4a6e';
        const a = sx(j, 0.6), b = sx(k, 0.6);
        stroke(sx(j, 0), sx(k, 0), a[2] * 0.38, '#a4c5eb');
        if (!f.airOnly) stroke(sx(j, 0), a, a[2] * 0.12, ink);
        else if ((i*step)%15===0) {
          const mast = Math.sign(x)*11.8;
          const arm = point(mast,j,Ride.railHeight(f,j)-.52);
          stroke(point(mast,j),arm,a[2]*.29,ink);
          stroke(arm,a,a[2]*.14,'#39f4ff');
        }
        if (f.shape === 'twin') {
          stroke(sx(j,0.4,-0.46), sx(j,0.4,0.46), a[2]*0.13, ink);
          for (const side of [-0.36, 0.36]) {
            stroke(sx(j,0.57,side),sx(k,0.57,side),a[2]*0.21,ink);
            stroke(sx(j,0.68,side),sx(k,0.68,side),a[2]*(swap ? .18 : .12),trim);
          }
          continue;
        }
        if ((f.shape === 'box' || f.kicker)) {
          poly([sx(j,0.66,-0.62),sx(j,0.66,0.62),sx(k,0.66,0.62),sx(k,0.66,-0.62)],trim,ink,2);
          if (pop) {
            const tip = sx(k,.69);
            for (const d of [-1,1]) stroke(sx(j,.69,d*.36),tip,a[2]*.12,ink);
          }
          continue;
        }
        stroke(a, b, a[2] * (f === Ride.skyline ? 0.82 : 0.235), ink);
        stroke(sx(j, 0.68), sx(k, 0.68), a[2] * (f.airOnly ? .32 : swap ? .21 : .135), swap ? trim : f === Ride.skyline || f.airOnly ? '#ffba00' : f.shape === 'kink' ? '#ff6c24' : f.shape === 'snake' ? '#943eff' : '#ff4a6e');
        if (quality || j-ground<30) stroke(sx(j, 0.748), sx(k, 0.748), a[2] * 0.035, '#ffcddd');
      }
      return;
    }
    const pad = type === 'pad';

    function pr(u, d, up = 0) {
      return point(x + u * w, d, (pad ? 0.016 : Ride.rampHeight(f,d,x + u * w)) + up);
    }
    const col = pad ? '#006af6' : Ride.overpass && z>=Ride.overpass.start && z<Ride.overpass.end ? '#ffbc13' : f.sky ? '#ff1283' : f.wire ? '#ffba00' : f.gap ? red : f.shape === 'bank' ? '#ffbd20' : f.shape === 'kicker' ? '#4befff' : lime;
    if (!pad) {
      for (const s of[-1, 1]) for(let d=end;d>near;d-=2) {
        const b=Math.max(near,d-2);
        poly([pr(s,b),pr(s,d),point(x+s*w,d),point(x+s*w,b)],'#13234a');
        if (quality || b-ground<28) stroke(point(x+s*w,b),pr(s,d),Math.max(1,pr(s,d)[2]*.1),'#6485ae');
      }
    }
    if (!pad) {
      for(let d=end; d>near; d-=2) for(let j=1;j<f.stops.length;j++) {
        const b=Math.max(near,d-2), left=f.stops[j-1], right=f.stops[j];
        poly([pr(left,b),pr(right,b),pr(right,d),pr(left,d)],f.run?(dunes?'#ffe4be':'#77ceff'):f.sky?'#ffb2d9':f.wire?'#ffcf62':f.gap?'#ffb880':'#b1d6ff');
      }
    } else poly([pr(-1, near), pr(1, near), pr(1, end), pr(-1, end)], pad ? '#037cf0' : f.gap ? '#ffb880' : '#b1d6ff', pad ? '#72efff' : '#3385e9', 2);
    for (const s of[-1, 1]) {
      for(let j=end;j>near;j-=2) {
        const back=Math.max(near,j-2);
        poly([pr(s,back),pr(.85*s,back),pr(.85*s,j),pr(s,j)],pad?'#64ecff':ink);
        if(!pad) {
          stroke(pr(.835*s,back),pr(.835*s,j),Math.max(1,pr(s,j)[2]*.046),white);
          poly([pr(.65*s,back),pr(.815*s,back),pr(.815*s,j),pr(.65*s,j)],'#22477538');
        }
      }
      for (let j = z; j < end; j += 2) {
        if (j < near) continue;
        const u=s*((j-z)%4?.92:.81);
        poly([pr(s,j),pr(u,j),pr(u,j+.61),pr(s,j+.61)],col);
      }
    }
    for (let n = 0; n < 3; n++) {
      const q = z + (end - z) * (0.07 + n * 0.268), d = (end - z) * 0.1;
      if (q < near) continue;
      const p = [pr(-0.59, q), pr(0, q + d * 1.3), pr(0.59, q), pr(0.59, q + d), pr(0, q + 2.3 * d), pr(-0.59, q + d)];
      poly(p, pad ? white : ink);
      if(!pad) for(const side of [-1,1])
        stroke(pr(.59*side,q+d),pr(0,q+2.3*d),Math.max(1,pr(0,q)[2]*.064),col);
    }
    if (!pad) {
      for(let j=1;j<f.stops.length;j++) {
        const left=f.stops[j-1], right=f.stops[j];
        if (f.run && end-2.7>near)
          poly([pr(left,end-2.7),pr(right,end-2.7),pr(right,end-2.38),pr(left,end-2.38)],white);
        poly([pr(left,end-.6),pr(right,end-.6),pr(right,end),pr(left,end)],col);
      }
      for (const s of[-1, 1]) {
        const [a, b, k] = pr(s, end);
        rect(a - 0.067 * k, b - 1.3 * k, 0.134 * k, 1.35 * k, ink);
        rect(a - 0.1 * k, b - 1.51 * k, 0.2 * k, 0.64 * k, col);
      }
    }
  }
  const obstacles = Ride.features.map(f => ({ z: f.z, end: f.end, draw: () => gear(f) }));
  for (const drop of trail.park.drops) {
    for(let i=0;i<6;i++) for(const side of [-1,1]) {
      const z=drop.start+24+i*17, x=side*(37+8*Math.sin(i*2.1+side));
      obstacles.push({z, draw:()=>outcrop(x,z,.6*drop.drop+10+i*1.3,i%5)});
    }
  }
  for (const o of trail.park.objects) {
    if (o.kind !== 'roof') continue;
    const base = rise(o.z) + Ride.surface(o.x,o.z);
    const faces = [];
    Festival.facade(Ride.course,o,(color,...pts) => {
      faces.push({ tint:'#'+color.toString(16).padStart(6,'0'), pts:pts.map(([x,z,y]) =>
        [x,z,base+y-rise(z)-Ride.surface(x,z)]) });
    });
    obstacles.push({z:o.z,end:o.end,draw:()=>{
      if (o.z <= camZ + 1) return;
      for (const f of faces) poly(f.pts.map(([x,z,y])=>point(x,z,y)),f.tint);
    }});
  }
  Ride.courses[Ride.course].trees.forEach(({x,z,h},i) => obstacles.push({
    z, draw: () => { if (z > ground - 0.24) pine(x,z,h,i%5,true); }
  }));
  for (const {x,z,side} of Ride.laneMarks()) obstacles.push({z,draw:()=>{
    for(const d of [-1,1]) for(const k of [0,2.6]){
      const a=point(x+1.7*d,z+k,0.1), b=point(x,z+(k?k+1.9:side<0?1.9:-1.9),0.1);
      stroke(a,b,a[2]*0.61,ink);
      stroke(a,b,a[2]*0.34,side<0?'#65fbff':lime);
    }
  }});
  // Project the same course-specific sails as the WebGL renderer. Cache
  // the face list and paint once. Skip passed panels at the near plane.
  const panels=[], corners=[];
  const byPoint=new Map();
  function corner(pt) {
    const key=pt.join();
    if (!byPoint.has(key)) {
      const entry={x:pt[0],y:pt[1],z:pt[2],pixel:null};
      byPoint.set(key,entry);
      corners.push(entry);
    }
    return byPoint.get(key);
  }
  Festival.grandstand(Ride.course,(tint,...points)=>{
    panels.push({pts:points.map(corner),fill:'#'+tint.toString(16).padStart(6,'0')});
  });
  for(const start of Festival.terraces[Ride.course]) for(const side of [-1,1]) {
    obstacles.push({z:start+8,end:start+16,draw:()=>{
      if (start+16<camZ+1) return;
      const [u,,k]=point(side*13.4,start+8);
      if (side>0 ? u>W+12*k : u< -12*k) return;
      for (const pt of corners)
        pt.pixel=start+pt.z>camZ+1 ? point(side*pt.x,start+pt.z,pt.y) : null;
      for (const {pts,fill} of panels) {
        if (!pts[0].pixel || !pts[1].pixel || !pts[2].pixel || (pts[3] && !pts[3].pixel)) continue;
        c.fillStyle=fill;
        c.beginPath();
        c.moveTo(pts[0].pixel[0],pts[0].pixel[1]);
        for(let i=1;i<pts.length;i++) c.lineTo(pts[i].pixel[0],pts[i].pixel[1]);
        c.fill();
      }
    }});
  }
  function roadside(x,z,label,tint) {
    const outside=Ride.wallAt(z)>0 && Math.abs(x)>7;
    if (outside) x=Math.sign(x)*13;
    obstacles.push({z,draw:()=>{
      if(z < ground+1) return;
      const [u,v,k]=point(x,z,2.4);
      if(outside) rect(u-.09*k,v,.18*k,k*2.4,ink);
      rect(u-2.4*k,v-.62*k,k*4.8,k*1.24,ink);
      txt(label,u,v,.76*k,tint);
    }});
  }
  for(const g of trail.gaps) roadside(g.x+(g.x>0?-1:1)*(g.w+1.8),g.start-8,g.span+' M GAP','#ff994a');
  roadside(8.3,trail.finale.start-13,trail.finale.name.toUpperCase(),lime);
  roadside(-8.2,trail.bowl.start-12,trail.bowl.name.toUpperCase(),lime);
  roadside(8,trail.park.extension.start-12,trail.park.extension.name.toUpperCase(),lime);
  roadside(8,trail.park.start-12,trail.park.name.toUpperCase(),lime);
  for (const d of trail.park.drops) roadside(Math.sign(d.x)*9,d.start-16,d.drop+' M DROP','#ff7943');
  roadside(-7.2,864,'← 98 KM/H',lime);
  for (let[z, t, col] of[[555, trail.lines[1].name.toUpperCase(), red], [1148, trail.lines[2].name.toUpperCase(), lime], [length, 'FINISH', lime]]) {
    obstacles.push({ z, draw: () => arch(z, t, col) });
  }
  const shelf=Ride.shelf;
  for(let z=shelf.start-24;z<shelf.end-10;z+=12){
    const x=shelf.side*(z<shelf.start?8.2:11.64);
    obstacles.push({z,draw:()=>{
      if(z<ground-1)return;
      const [u,v,k]=point(x,z),h=(z<shelf.start?1.4:2.05)*k;
      rect(u-.05*k,v-h,.1*k,h,ink);
      for(const [r,color] of [[.65,ink],[.53,'#af3fff'],[.24,white]]){
        const d=r*k;
        poly([[u-d,v-h],[u,v-h-d],[u+d,v-h],[u,v-h+d]],color);
      }
    }});
  }
  for(const f of Ride.forks){
    const z=f.start;
    obstacles.push({z,draw:()=>{
      if(z<ground) return;
      for(const side of [-1,1]){
        const [u,v,k]=point(side*14.85,z,3.48);
        const r=Ride.route(f,side), inkColor=r.high?'#ffd649':'#60ffff';
        rect(u-3.75*k,v-.72*k,7.5*k,1.44*k,ink);
        rect(u-3.75*k,v-.72*k,7.5*k,.14*k,inkColor);
        const label=Ride.overpass && f.id===1 ? (r.high?'ROOF JUMP':'TUNNEL') : r.name.toUpperCase();
        txt((side<0?'← ':'')+label+(side>0?' →':''),u,v,.86*k,inkColor);
        rect(u-side*3.35*k,v,.22*k,k*3.6,ink);
      }
    }});
    gateMarkers(f.gates,false);
    if (!Ride.overpass || f.id!==1) for(let at=z+42;at<f.end-39;at+=10) obstacles.push({z:at,draw:()=>pine(0,at,5+rand(at)*4,at%5)});
  }
  gateMarkers(Ride.courses[Ride.course].cutback.gates,true);
  function gateMarkers(gates,technical) {
    const tint=technical?'#b84aff':'#26efff', half=Ride.gateWidth;
    for(const {x,z} of gates) obstacles.push({z,draw:()=>{
      if (Ride.overpass && ground>=1198 && z>1200 && z<1324 && x*lane<0) return;
      if(z<ground-1) return;
      for(const d of [-1,1]){
        const [u,v,k]=point(x+half*d,z);
        rect(u-.1*k,v-3.5*k,.2*k,3.5*k,ink);
        rect(u-.12*k,v-3.5*k,.24*k,1.75*k,tint);
        rect(u+(.33*d-.28)*k,v-3.48*k,.56*k,1.2*k,technical?'#5710b0':'#0754ee');
      }
      strip(z,z+.48,x-half,x+half,tint,.05);
      const w=technical?half:Ride.apexWidth;
      strip(z-.65,z-.24,x-w,x+w,technical?tint:'#ffcb20',.05);
    }});
  }
  const tracks = [], particles = [];
  const flight = {}, rig = {};
  const plates = [];
  const traces = Array.from({ length: 6 }, (_, i) => i ? Rhythm.ribbons(14,72) : Rhythm.ribbons());
  const ribbon = {}, wake = {};
  function boostWake(s,x,y,k) {
    if (!Rhythm.boostTrail(s,wake)) return;
    const h = k*wake.length*.53;
    const gradient = c.createLinearGradient(x,y,x,y+h);
    gradient.addColorStop(0,wake.tint);
    gradient.addColorStop(1,wake.tint+'00');
    c.globalAlpha = wake.opacity;
    c.fillStyle = gradient;
    for (let side=-1; side<=1; side+=2) {
      const start = x+side*k*.21, end = x+side*k*.35 + h*(wake.bend-wake.slip);
      const width = k*wake.width*.72;
      c.beginPath();
      c.moveTo(start-width,y);
      c.lineTo(start+width,y);
      c.quadraticCurveTo(start+width-h*wake.slip*.52,y+h*.52,end,y+h);
      c.quadraticCurveTo(start-width-h*wake.slip*.52,y+h*.52,start-width,y);
      c.fill();
    }
    c.globalAlpha=1;
  }
  function trailTips(s, tips, x, y, k, slot, reduced) {
    const rival = slot !== 0;
    const active = !reduced && Rhythm.riderTrail(s, ribbon, rival);
    if (active && ribbon.burst && !rival) {
      c.save();
      const radius = k*(.73+2.18*(1-ribbon.burst));
      c.globalAlpha = .76*ribbon.burst;
      c.strokeStyle = ribbon.glint;
      c.lineWidth = k*.05*ribbon.burst;
      c.beginPath();
      c.ellipse(x,y,radius,radius*.28,0,0,2*pi);
      c.stroke();
      c.restore();
    }
    if (active && (ribbon.charged || s.stunt)) {
      c.save();
      c.globalCompositeOperation='lighter';
      for(let i=0;i<6;i++) {
        const t=i*pi/3+now*ribbon.colors[2]*4;
        c.fillStyle=ribbon.colors[i%2];
        c.globalAlpha=.52*(ribbon.charged ? 1 : Math.abs(s.stunt));
        c.beginPath();
        c.arc(x+.92*k*Math.cos(t),y-k*(.68+.66*Math.sin(2*t+now)),.041*k,0,2*pi);
        c.fill();
      }
      c.restore();
    }
    traces[slot](now, active, tips[0], tips[tips.length/2-1], (a,b,fade,head) => {
      for (let i=0; i<2; i++) {
        const start=i?a.b:a.a, end=i?b.b:b.a, pulse=Rhythm.pulse(ribbon,fade,i);
        const p=[x+start[0]*k,y+(start[1]+(1-head)*ribbon.length*0.5)*k];
        const q=[x+end[0]*k,y+(end[1]+(1-fade)*ribbon.length*0.5)*k];
        c.globalAlpha=fade*Math.min(1,pulse)*(rival?0.58:0.63+ribbon.power*0.37);
        const width=k*ribbon.width*1.8*fade*pulse;
        stroke(p,q,width,ribbon.colors[i]);
        if (!rival && ribbon.power === 1) stroke(p,q,width*0.28,white);
      }
    },ribbon.duration);
    c.globalAlpha=1;
  }
  const mist=document.createElement('canvas');
  mist.width=mist.height=64;
  const m=context(mist);
  const fade=m.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,dunes?'#ffc36a':'#fff');fade.addColorStop(1,dunes?'#ea782600':'#ffffff00');
  m.fillStyle=fade;
  m.fillRect(0,0,64,64);
  let lastZ = -2, lastT = 0, interrupted = true;
  let emit = 0;
  const kits = ['#0083ed', '#53e531', '#9438fa', '#ffb000', '#ff3346'];

  function draw(s) {
    sections.clear();
    cursor = 0;
    night=s.night;
    const boost = !s.reduced && (s.boost || s.burst > 0.6);
    if (s.z < lastZ || s.time < lastT) {
      tracks.length = particles.length = 0;
      lastZ = -2;
      emit = 0;
    }
    now = s.time;
    let elapsed = Math.max(0, now - lastT);
    lastT = now;
    Rhythm.flight(s, flight);
    const chute = preview ? 0 : Ride.chuteView(s);
    const sight = Ride.sightline(s,trail.sweep);
    Rhythm.chase(rig,Ride,s,flight,trail.sweep,Math.atan(sight),chute);
    const plunge = rig.plunge;
    const fly = clamp(s.h / 5, 0, 1);
    F = Math.min(H * 0.948, W * 1.03) * (1 - .013*rig.lens);
    const portrait = W < H;
    const wide = !s.startLanes && s.rivals.length && !s.reduced ? Math.max(0, 1 - s.time / 2.25) ** 2 : 0;
    const highlight = !s.reduced && s.signature ? Math.sin(pi*s.special)**2 : 0;
    const distance = F / (portrait ? Math.min(H * 0.122, W * 0.25) : H * 0.144) * (1 - 0.19 * flight.close) + wide * 5.4 - highlight*.24 - .36*flight.frame;
    horizon = H * (0.38 - .085*chute - plunge*.32 - (s.reduced ? 0 : 0.065) * fly - 0.18 * flight.dive - 0.05 * flight.close);
    ground = s.z;
    lane = s.x<0 ? -1 : 1;
    camZ = ground - distance;
    angle = preview ? sight + Rhythm.lookAhead(s) : Math.tan(rig.yaw);
    camX = bend(ground) + Ride.offset(s.x,ground) + Ride.spread(s.x,ground) * (1 - wide) * (portrait ? 0.97 : 0.86) + s.lean * (portrait ? 0.23 : 0.54) + rig.lead*(portrait ? .58 : 1);
    eye = rise(ground) + Ride.surface(s.x,ground) + 2.94 - .42*chute + 2.12*plunge - 0.37 * flight.close + 0.86 * flight.dive + wide * 1.95 + Ride.chaseHeight(s);
    if (!s.flyover && !preview) {
      const clearance=Math.max(0,rise(camZ)+Ride.surface(s.x,camZ)+.58-eye);
      eye+=clearance;
      horizon-=F*clearance/distance;
    }
    if (s.flyover) {
      camZ = ground;
      eye = rise(ground) + s.lookHeight;
      horizon = H * .24;
    }
    if (preview) {
      // Frame the same snow, features and board projections on the small
      // card. Leave room for Elise's overhead board toss.
      const toss = s.rider === 'vesper' ? highlight : 0;
      const scale = Math.min(W * .304, H * (.33 - .062 * fly - .046 * toss));
      camZ = ground - F / scale;
      horizon = H * (.335 - .105 * fly);
      eye = rise(ground) + Ride.surface(s.x, ground) + s.h +
        (H * (.75 - .102 * fly + .085 * toss) - horizon) / scale;
    }
    c.save();
    const wobble = s.down > 0 ? Math.sin(s.time * 60) * s.down * 0.016 : 0;
    if (!s.reduced && (Math.abs(rig.bank) > .0005 || wobble)) {
      c.translate(W * 0.5, H * 0.5);
      c.rotate(rig.bank + wobble);
      c.scale(1.04, 1.04);
      c.translate(-W * 0.5, -H * 0.5);
    }
    rect(-0.1 * W, -0.1 * H, 1.2 * W, 1.2 * H, talgar ? '#354a91' : '#cae9ff');
    let vista = skies.get(night);
    if (!vista) {
      vista = new Image();
      vista.src = Ride.sky(Ride.course, night);
      skies.set(night, vista);
    }
    if (vista.naturalWidth) {
      const w = Math.max(W * 1.28, H * (storm || talgar || (!night && (city || canyon)) ? 2.6 : 1.94)), h = w * vista.naturalHeight / vista.naturalWidth;
      const x=(W-w)*.5-angle*W*.114, y=horizon-h*(night&&!storm?.57:.65)+H*.067*fly;
      // Cache the panorama at output resolution for unrotated views. Keep the
      // original for banked shots to avoid a second resampling pass.
      const rolled=!s.reduced && (Math.abs(s.lean)>.01 || wobble);
      if(rolled && quality) c.drawImage(vista,x,y,w,h);
      else {
        const width=Math.round(w*ratio), height=Math.round(h*ratio);
        if(!panorama || panorama.width!==width || panorama.height!==height || source!==vista){
          panorama=document.createElement('canvas');panorama.width=width;panorama.height=height;
          context(panorama,false).drawImage(vista,0,0,width,height);
          source=vista;
        }
        if (rolled) c.drawImage(panorama,x,y,w,h);
        else {
          c.save();
          c.resetTransform();
          c.drawImage(panorama,Math.round(x*ratio),Math.round(y*ratio));
          c.restore();
        }
      }
    }
    if(storm&&night)rect(-W*.1,-H*.1,W*1.2,H*1.2,'#071c48aa');
    if(night&&(canyon||city))rect(-W*.1,-H*.1,W*1.2,H*1.2,canyon?'#f9693044':'#871de937');
    const gust=Festival.gust(Ride.course,s.z,s.outing,s.x);
    const depth = 4*Math.round(9*plunge)+(storm ? Math.round((130+32*quality-54*gust)/4)*4 : 108+56*quality), limit = ground + depth, near = Math.floor(camZ / 4) * 4;
    for (let z = near + depth + 8; z >= near; z -= 4) snow(z, 4);
    // Paint continuous rim lines after the terrain pass. A nearer wall
    // segment must not overwrite the far end of the previous marker.
    for (let z=near+depth;z>=near;z-=4) {
      if (z+4<=camZ+1 || Ride.wallAt(z+2)<3.1) continue;
      const a=Math.max(z-.07,camZ+1), b=z+4.07;
      if(z%8===4 && z>=camZ+1) {
        const d=Ride.outsideBank(z);
        if (d && Ride.wallAt(z+6)>2.7) {
          const band=(u,t)=>point(d*(7.5+u),z+u*1.24+t,.12);
          for(let i=0;i<3;i++) poly([band(i,0),band(i+1,0),band(i+1,3.25),band(i,3.25)],
            dunes?'#11788f':city||talgar?'#f9268c':'#ff384b');
        }
      }
      for (const side of [-1,1]) {
        strip(a,b,side*9.68,side*10,ink);
        strip(a,b,side*9.74,side*9.88,dunes?'#ffda55':'#47f8ff');
        if (z%12===0) {
          const mid=(a+b)*.5;
          for(const at of [a,b]) poly([point(side*8.55,at),point(side*8.85,at),
            point(side*9.55,mid),point(side*9.25,mid)],ink);
        }
      }
    }
    if (s.z > length - 199) for (let i = 0; i < 20; i++) {
      const x = i * 1.04 - 10.4;
      strip(length, length + 1, x, x + 1.04, i % 2 ? 'white' : ink);
      strip(length + 1, length + 2, x, x + 1.04, i % 2 ? ink : 'white');
    }
    // The final visible patch of snow sits well below the horizon in a
    // dive. Fade into the distant valley instead of a straight horizon cut.
    const ridge = point(0,near+depth+12)[1];
    const mistY = horizon + clamp((s.h-8)/18,0,1) * (ridge-horizon);
    const haze = c.createLinearGradient(0, mistY - 30, 0, mistY + H * 0.1);
    haze.addColorStop(0, '#d4edff00');
    haze.addColorStop(0.36, storm ? (night ? '#33679ecd' : '#accfdead') : '#ebf8ffbf');
    haze.addColorStop(1, '#e3f4ff00');
    rect(-20, mistY - 30, W + 40, H * 0.1 + 30, haze);
    if (s.flyover || s.gateTime || s.air || s.rail || s.down || s.h>=.05 || s.reduced) {
      interrupted = true;
      if (s.reduced || s.flyover || s.gateTime) tracks.length=0;
    } else if (s.z-lastZ>.38 || interrupted) {
      const cut=Rhythm.cutSnow(s,{});
      cut.x=s.x+cut.tail;
      cut.z=s.z;
      cut.time=s.time;
      cut.break=interrupted;
      tracks.push(cut);
      lastZ = s.z;
      interrupted = false;
    }
    while (tracks.length && tracks[0].z < camZ + 0.1) tracks.shift();
    for (let i = 1; i < tracks.length; i++) {
      const a = tracks[i - 1], b = tracks[i];
      if (b.break || b.z-a.z > 3.5) continue;
      const from=point(a.x,a.z),to=point(b.x,b.z);
      // Taper through perspective instead of chaining screen-width strokes.
      const w=from[2]*a.w, h=to[2]*b.w;
      from[0]+=w*a.bias*.35;
      to[0]+=h*b.bias*.35;
      const cut=(l,r,tint)=>poly([[from[0]+w*l,from[1]],[from[0]+w*r,from[1]],
        [to[0]+h*r,to[1]],[to[0]+h*l,to[1]]],tint);
      c.globalAlpha=.48*b.depth;
      cut(-.86,.86,dunes?'#aa4b27':night?'#365390':'#83aada');
      const side=b.bias > 0 ? 1 : -1;
      cut(.54*side,.86*side,dunes?'#8c452c':'#496e9c');
      cut(.86*side,(1+b.lip*1.4)*side,dunes?'#ffda8f':'#faffff');
      c.globalAlpha=1;
    }
    // Occlude the valley below a convex lip. In painter order a distant
    // tower would otherwise be projected over the near face of the bowl.
    const crest=trail.park.drops.find(d=>d.start>ground+6 && d.start<limit);
    const visibleEnd=crest ? crest.start+4 : limit;
    const objects = obstacles.filter(o => (o.end || o.z) > camZ + 1 && o.z < visibleEnd);
    Festival.visit(Ride.course,s,depth,(kind,x,z,y,turn=0,size=1)=>{
      if (crest && z>visibleEnd) return;
      if(z<=camZ+1)return;
      objects.push({z,draw:()=>{
        const [u,v,k]=point(x,z,y),{tile,w,h}=sprite(kind);
        const radius=.5*k*size*(w+h);
        if(outside(u,v,radius,radius))return;
        c.save();
        c.translate(u,v);
        c.rotate(-turn);
        const span = kind === 'stone' || kind === 'bridge' || kind === 'lift' ? Ride.spread(15,z)/15 : 1;
        c.scale(k*size*span,k*size);
        c.globalAlpha=clamp((limit-z)*.033,0,1);
        c.drawImage(tile,-w/2,-h/2,w,h);
        c.restore();
      }});
    });
    if (s.mode === 'style') for (const ring of Ride.rings) {
      if (ring.z - ground < 1 || ring.z > limit) continue;
      objects.push({
        z: ring.z,
        draw: () => {
          const [x, y, k] = point(ring.x, ring.z, ring.y);
          c.save();
          c.translate(x, y);
          c.scale(k, k);
          c.beginPath();
          c.arc(0, 0, 2.35, 0, 2 * pi);
          c.lineWidth = 0.32;
          c.strokeStyle = ink;
          c.stroke();
          c.lineWidth = 0.19;
          c.strokeStyle = '#ffca13';
          c.stroke();
          if (!s.reduced) c.rotate(now * 1.6);
          for (let i = 0; i < 8; i++) {
            c.rotate(pi / 4);
            poly([[-0.16, 2.3], [0, 2.7], [0.16, 2.3], [0, 2.12]], white);
          }
          if (!s.reduced) c.rotate(-now * 1.6);
          if (ring.sky && ring.z - ground <= 9) { c.restore(); return; }
          if (ring.sky) c.translate(0,-3.25);
          ellipse(0, 0, 0.99, 0.99, ink);
          txt('2×', 0, -0.06, 1.51, '#ffdf27');
          c.restore();
        }
      });
    }
    const ghost=s.ghost;
    if(ghost && ghost.z>ground-1 && ghost.z<ground+74 && Math.hypot(ghost.x-s.x,ghost.z-ground)>.94){
      objects.push({z:ghost.z,draw:()=>{
        const [x,y,k]=point(ghost.x,ghost.z,Ride.boardHeight(ghost));
        c.save();c.globalAlpha=.45;
        drawRider(c,ghost,x,y,k,'#00ecff',true);
        c.globalAlpha=1;
        const size=clamp(k*.55,13,19);
        rect(x-1.6*size,y-1.76*k-size*1.62,3.2*size,1.32*size,'#32eeff');
        txt((s.challenge?.label||'Best').toUpperCase(),x,y-1.76*k-size,size,ink);
        c.restore();
      }});
    }
    let placed = 0;
    for (const [i, a] of s.rivals.entries()) {
      if (a.z < ground - distance * 0.51 || a.z > limit) continue;
      objects.push({
        z: a.z,
        draw: () => {
          const [x, y, k] = point(a.x, a.z, Ride.boardHeight(a)), xx = point(a.x, a.z);
          if (x < -k || x > W + k) return;
          ellipse(x, xx[1], k * 0.84, k * 0.15, '#3763a644');
          const kit = a.tourColor || kits[i];
          const tips = drawRider(c, a, x, y, k, kit,!!a.rider);
          if (a.z - ground < 39) trailTips(a, tips, x, y, k, i + 1, s.reduced);
          if (a.z - ground < 68 && a.z > ground + 0.5) {
            const t = clamp(k * 0.56, 12, 19);
            const half = Math.max(1.28, a.name.length * .32) * t;
            const labelY = -Rhythm.placeLabel(plates, placed++, x, 1.76*k+t-y, half+2, .72*t);
            rect(x-half, labelY-t*.62, half*2, t*1.32, ink);
            txt(a.name, x, labelY, t, kit);
          }
        }
      });
    }
    if (s.startLanes && !s.flyover && ground < 4) {
      objects.push({ z: 1.9, draw() {
        Festival.startingGate(s, (x, z, y, w, h, d, tint) => {
          const [u, v, scale] = point(x, z, y);
          rect(u - w*scale/2, v - h*scale/2, w*scale, h*scale, '#' + tint.toString(16).padStart(6,'0'));
        });
      } });
    }
    objects.sort((a, b) => b.z - a.z);
    let n = 0;
    for (let z = near + depth + 8; z >= near; z -= 4) {
      if (z % 8 === 0) {
        if (Ride.vault(z)) tunnel(z);
        else {
          const roof = Ride.galleryAt(z);
          if (roof) tunnel(z,roof);
        }
      }
      const split=Ride.overpass && z>=1204 && z<1324;
      if (split) underpass(z);
      if (!split && z < visibleEnd && z > camZ + 0.7 && !(Ride.vault(z))) {
        for (let side of[-1, 1]) {
          if (Ride.galleryAt(z,16)?.side===side || (dunes && Festival.saltFlat(z)>.62)) continue;
          const v = rand(z + 23 * side), v2 = rand(z * 13 + side);
          if (!Festival.clear(Ride.course,z) && ((canyon||city||storm)?(z%12===0):(v > 0.32 && !(z > 980 && z < 1140)))) pine(side * (13.2 + v2 * 8), z, 4 + v * 8, Math.floor(v2 * 5));
          if (quality===1 && v2 > 0.62 && !Festival.clear(Ride.course,z)) pine(side * (21 + v * 15), z, 9 + v2 * 9, Math.floor(v * 5));
          if (Festival.marker(z)) flag(side * 11.4,z,s.reduced?0:now);
          if (z % 12 === 0 && z % 120 < 48 && (quality || z - ground < 60)) {
            fence(z, side);
            fence(z + 6, side);
          }
          if (!storm && !city && !canyon && (z > 990 && z < 1140 || z > 1480) &&
              z % 24 === 0 && (z < trail.park.start || (z % 48 ? -1 : 1) === side)) lodge(z, side);
        }
      }
      while (n < objects.length && objects[n].z >= z) objects[n++].draw();
      if (storm && z - ground < 44 && z - ground >= 40) {
        c.globalAlpha=gust*.34;
        rect(-.1*W,-.1*H,1.2*W,1.2*H,night?'#244765':'#abcdda');
        c.globalAlpha=1;
      }
    }
    while (n < objects.length) objects[n++].draw();
    const cover = Ride.shade(s.z,s.x);
    if (cover) {
      c.globalAlpha = cover * (.43 - .22 * Ride.flood(s.x, s.z));
      rect(-0.1*W, -0.1*H, 1.2*W, 1.2*H, '#081648');
      c.globalAlpha = 1;
    }
    const [x, y, k] = point(s.x, s.z, Ride.boardHeight(s)), foot = point(s.x, s.z);
    const shadowY = foot[1] - k * (s.air ? 0 : s.h);
    if (!s.flyover) {
      c.save();
      c.translate(x,shadowY);
      c.rotate(-Math.atan(Ride.crossSlope(s.x,s.z)));
      ellipse(k*.13,0,k*(.88-fly*.26),k*.159,'#274f973b');
      ellipse(k*.12,0,k*.55,k*.09,'#274f9744');
      c.restore();
    }
    const style=Ride.roster.get(s.rider);
    if (!s.reduced && (s.signature || s.burst > 1.6)) {
      for (let i = 0; i < 28; i++) {
        const a = i * 2.399 + now * 1.8, d = (rand(i + 3) + now * 1.5) % 1, r = (0.6 + d) * k;
        const xx = x + Math.cos(a) * r, yy = y - 0.7 * k + Math.sin(a) * r;
        c.globalAlpha = 1 - d;
        stroke([xx, yy], [xx + Math.cos(a) * k * 0.23, yy + Math.sin(a) * k * 0.23], k * 0.026, i % 2 ? style.deck : style.color);
      }
      c.globalAlpha = 1;
    }
    if (boost) {
      const base = H * 0.38;
      for (let i = 0; i < 33; i++) {
        const u = rand(i) * 2 * pi, p = (rand(i + 28) + now * 0.92) % 1, r = 0.54 + p * 0.65;
        stroke([W * (0.5 + Math.cos(u) * r * 0.64), base + Math.sin(u) * r * 0.56 * H], [W * (0.5 + Math.cos(u) * (r + 0.23) * 0.64), base + Math.sin(u) * (r + 0.23) * 0.56 * H], 1.5 + i % 3, '#ffffff97');
      }
    }
    if(!s.reduced) {
      const count=gust*(storm?(quality?300:150):(quality?96:42));
      c.fillStyle='#'+climate.tint.toString(16).padStart(6,'0');
      for (let band=0;band<3;band++) {
        c.beginPath();
        c.globalAlpha=.31+.2*band;
        for (let j=band;j<count;j+=3) {
          const {x,y,vx,vy,radius:r}=flakes[j];
          const phase=j*2.4+now*(.69+x), wave=Math.cos(phase);
          const a=(x*W+W+now*vx+12*Math.sin(phase))%W;
          const rise=(y*H+H+now*vy+5*wave)%H;
          const b=dunes ? H*.58 + rise*.42 : rise;
          const tilt=climate.tilt+.21*wave;
          c.moveTo(a+r*Math.cos(tilt),b+r*Math.sin(tilt));
          c.ellipse(a,b,r,r*(1+.52*climate.stretch),tilt,0,2*pi);
        }
        c.fill();
      }
      c.globalAlpha=1;
    }
    if (!s.reduced && s.branchSnow) {
      const hit=s.branchSnow, t=s.time-hit.time;
      if(t>=0 && t<.46) for(let j=0;j<14;j++){
        const u=(j*.618)%1, z=hit.z+t*(10+u*13);
        if(z<=camZ+1) continue;
        const [xx,yy,k]=point(hit.x+Math.cos(2.4*j)*(.26+t*3.4)+hit.side*t,z,1+1.5*u+t*(5*u-9*t));
        const r=k*(.27+t)*hit.power;
        c.globalAlpha=.63*(1-t/.46);
        c.drawImage(mist,xx-r,yy-r,2*r,2*r);
      }
      c.globalAlpha=1;
    }
    // Use the stored edge even after a reversal. Each plume starts at
    // its original cut and disperses as the camera moves past it.
    if (!s.reduced) {
      const end=Math.max(0,tracks.length-(quality ? 16 : 9));
      for (let j=tracks.length-1;j>=end;j--) {
        const q=tracks[j], t=(now-q.time)/.238;
        if (t>=1 || q.z<camZ+1.6) break;
        if (q.ejection<.05) continue;
        const d=rand(q.z)-.5;
        const [px,py,scale]=point(q.x,q.z);
        const r=scale*q.ejection*(.3+t*.95);
        c.globalAlpha=.31*(1-t);
        c.drawImage(mist,px+scale*(d*(.27+t)-q.bias*(q.w+t*1.1))-r,
          py-scale*(.07+t*(1-t)*q.ejection)-r*.48,2*r,r);
      }
      c.globalAlpha=1;
    }
    if (!s.reduced && elapsed > 0 && !s.down && !s.air && s.v >= 9) {
      const edge=s.rail ? 0 : tracks.at(-1)?.ejection || 0;
      const splash=Ride.landingPulse(s)+(s.carry||0)*.32+.49*edge;
      // Keep density independent of refresh rate and never catch up a stall.
      emit+=Math.min(2,elapsed*60)*(s.rail ? 9 : 3+Math.abs(s.lean)*4+splash*12);
      const count=Math.min(162-particles.length,Math.floor(emit));
      emit%=1;
      for (let j=0;j<count;j++) {
        const dir = Math.random() * 2 - 1;
        particles.push([
          x + dir * k * 0.5,
          y + (Math.random() - 0.5) * k * 0.14,
          (dir * (2.9+5*splash) - s.lean * 3.5) * k,
          -Math.random() * k * (3+3*splash),
          0.14 + Math.random() * 0.2,
          (s.rail ? (j%2 ? '#ff882c' : '#ffeabc') : s.edgeTier && j===0 ? (s.edgeTier===2 ? '#ff9922' : '#4efcff') : dunes ? (j%2 ? '#ffe094' : '#d48132') : white),
          k * (0.009 + Math.random() * 0.026), !!s.rail
        ]);
      }
    }
    if (!s.flyover) {
      if (!s.reduced && !s.down && (s.rail || s.edgeTier || (s.air && s.signature && s.special>0))) {
        const active = s.air && s.signature;
        const profile = Ride.roster.get(s.rider);
        const r = k*(active ? (s.superMove ? 2.1 : 1.6)*Math.sqrt(Math.max(0, Math.sin(pi*s.special))) : .48);
        const center = y - k*(active ? .88 : .06);
        const hue = active ? profile.deck : s.rail || s.edgeTier===2 ? '#ff9428' : '#16eeff';
        if (r>.1) {
          const g = c.createRadialGradient(x,center,0,x,center,r);
          g.addColorStop(0,hue+'df');
          g.addColorStop(.49,hue+'75');
          g.addColorStop(1,hue+'00');
          c.globalCompositeOperation='lighter';
          rect(x-r,center-r,2*r,2*r,g);
          c.globalCompositeOperation='source-over';
        }
      }
      boostWake(s,x,y,k);
      const tips=drawRider(c, s, x, y, k, '#ff521b', true);
      trailTips(s, tips, x, y, k, 0, s.reduced);
    }
    if (s.reduced) particles.length=0;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p[0] += p[2] * elapsed;
      p[1] += p[3] * elapsed;
      p[3] += 18 * k * elapsed;
      p[4] -= elapsed;
      if (p[4] < 0) particles.splice(i, 1);
      else {
        c.globalAlpha = clamp(p[4] * 3, 0, 0.94);
        if(p[7]) stroke(p,[p[0]-p[2]*.047,p[1]-p[3]*.047],p[6]*.61,p[5]);
        else rect(p[0], p[1], p[6] * 1.6, p[6], p[5]);
      }
    }
    c.globalAlpha = 1;
    c.restore();
  }
  draw.setQuality = value => {
    quality = value;
    resize();
  };
  draw.resize=resize;
  resize();

  return draw;
}
