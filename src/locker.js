'use strict';
const Locker = (() => {
  const roster = typeof module !== 'undefined' ? require('./roster') : Roster;
  const tour = typeof module !== 'undefined' ? require('./world-tour') : WorldTour;
  const coats = [
    ['Team', null, null],
    ['Lagoon', '#00dabb', '#006d92'],
    ['Voltage', '#874eff', '#391a98'],
    ['Mango', '#ffb517', '#d54b10']
  ];
  const decks = [
    ['Factory', null, 0],
    ['Wildfire', '#ff4521', 1],
    ['Glacier', '#70faff', 3],
    ['Solar', '#ffcf1a', 5]
  ];
  // Rider-specific shells, trim and base graphics. Final editions also improve solo handling.
  const collection = {
    cosmo: [
      ['Hi-Fi', '#5c25de', '#55fbd6'],
      ['Disco', '#ff9414', '#a51b52'],
      ['Velour', '#04decd', '#7028c7'],
      ['Groove', '#ff378a'],
      ['Mirage', '#bd76ff'],
      ['Kaleido', '#ffce24']
    ],
    zen: [
      ['Oaxaca', '#df6431', '#1e3740'],
      ['Sea glass', '#4bdbca', '#074555'],
      ['Sierra', '#fcddab', '#d46737'],
      ['Swell', '#22e3b4'],
      ['Copal', '#de7641'],
      ['Sol y Mar', '#ffda78']
    ],
    nova: [
      ['Firefly', '#ff7265', '#741454'],
      ['Stardust', '#c0ebff', '#af2364'],
      ['Supernova', '#ff288e', '#341052'],
      ['Meteor', '#ff8661'],
      ['Pulsar', '#fc72ea'],
      ['Daybreak', '#fbff59']
    ],
    jett: [
      ['Jetstream', '#205aff', '#03234c'],
      ['Redline', '#ff313b', '#2e1531'],
      ['Afterburn', '#fafd60', '#fa3917'],
      ['Mach', '#90ecff'],
      ['Vortex', '#ff6b27'],
      ['Overdrive', '#60ffd7']
    ],
    mika: [
      ['Lotus', '#ff87cb', '#531c61'],
      ['Mint', '#92ffc4', '#164278'],
      ['Wildcat', '#16e6c3', '#182654'],
      ['Whisker', '#34ffc8'],
      ['Koi', '#fbb2bb'],
      ['Bamboo', '#c5fe4f']
    ],
    rook: [
      ['Basalt', '#7c83a4', '#151930'],
      ['Kiln', '#f45821', '#591c15'],
      ['Titan', '#fff1aa', '#612335'],
      ['Anvil', '#f0b647'],
      ['Quake', '#ff824c'],
      ['Obsidian', '#f7e0a4']
    ],
    vesper: [
      ['Dusk', '#633aff', '#120c50'],
      ['Solstice', '#4ec7fe', '#462471'],
      ['Nocturne', '#39257e', '#ff67dd'],
      ['Umbra', '#9586ff'],
      ['Halo', '#f89dff'],
      ['Zenith', '#a3fbff']
    ],
    riff: [
      ['Backstage', '#e12442', '#161327'],
      ['Distortion', '#f0f3ff', '#34152b'],
      ['Encore', '#181729', '#ff1e45'],
      ['Feedback', '#ffb733'],
      ['Amped', '#ea62ff'],
      ['Heartbreak', '#ff1844']
    ]
  };
  // Preserve the original prize indices 4–6 when adding free silhouettes.
  // The last two cuts use the rider's personal palette and insignia.
  const capsule = {
    nova:   [['Sakura','#ffabd0','#822754'], ['Nebula','#25155c','#ff3675']],
    jett:   [['Cypher','#182c68','#ff7f12'], ['Block party','#f8400f','#151631']],
    mika:   [['Mochi','#ffade4','#9e267b'], ['Boba','#512d87','#13efba']],
    rook:   [['Glacier','#ecefff','#2356ad'], ['Crown','#191626','#ffc851']],
    vesper: [['Frost','#dee8ff','#803da8'], ['After dark','#1a1030','#ec1f9f']],
    riff:   [['Static','#ddd7cf','#141424'], ['Riot','#ac0930','#201827']],
    zen:    [['Marigold','#fc9b2a','#ab330e'], ['Jade','#105557','#e9ae53']],
    cosmo:  [['Paisley','#ff6433','#5738ab'], ['Strobe','#4218a6','#32f4cc']]
  };
  // Height is a fraction of the shin, measured from the ankle.
  // Boot fit follows the rig without changing stance or handling.
  const boots = [
    ['Stock', .29, '#18203a'],
    ['Hi-Fi', .52, '#344577', '#7cfcff'],
    ['Polar', .61, '#eaf7ff', '#8bb5ff'],
    ['Platform', .65, '#452065', '#fc4bb1'],
    ['Carbon', .76, '#0f1424', '#c2ff28'],
    ['Aurora', .82, '#604ae0', '#4fffd6']
  ].map(([name, height, shell, accent], value) => ({name, height, shell, accent, value, open:true}));
  function jackets(id, best) {
    const prizes = rewards(id, best).filter(item => item.slot === 'coat');
    return coats.map(([name, color], value) => ({
      name, value, color: color || roster.get(id).color, open: true, goal: ''
    })).concat(prizes, capsule[id].map(([name,color],i)=>({
      name, color, value:i+7, open:true, goal:''
    }))).sort((a,b)=>a.value-b.value);
  }
  // A set of completed objectives per rider prevents retries and repeated
  // trips through the same gate from inflating progress.
  function recordMastery(best, s) {
    if (!s.finish || s.online || s.practice || s.tour) return;
    best.mastery ||= {};
    const done = new Set(best.mastery[s.rider]);
    for (const key of s.mastered) done.add(s.course + '/' + key);
    if (s.bestLayers >= 3) done.add('combo');
    if (s.linkedApex) done.add('apex');
    best.mastery[s.rider] = [...done];
  }
  function mastery(id, best) {
    const done = new Set(best.mastery?.[id]);
    const routes = [...done].filter(k => /^[0-6]\/(?:[0-9]|1[01])$/.test(k)).length;
    const tasks = [
      [routes >= 2, 'Master ' + Math.min(2, routes) + '/2 routes'],
      [done.has('combo'), 'Land a 3-part combo'],
      [done.has('apex'), 'Switch grab after an Apex']
    ];
    const progress = tasks.filter(([ok]) => ok).length;
    return { progress, goal: tasks.find(([ok]) => !ok)?.[1] || 'Mastery complete' };
  }
  function rewards(id, best) {
    const { progress, goal } = mastery(id, best);
    const wins = Math.max(best.raceWins?.[id] || 0, Number(!!best.medals?.[id]?.includes('Race win')));
    const open = [
      wins >= 1,
      wins >= 3 || best.halfway?.[id] === true,
      !!best.titles?.[id],
      !!best.titles?.[id + ':speed'],
      !!best.titles?.[id + ':style'],
      progress === 3
    ];
    const goals = [
      'Win a race',
      Math.min(3, wins) + '/3 race wins or top 3 at Cup halfway',
      'Win Peak Cup',
      'Win Downhill Cup',
      'Win Freestyle Cup',
      goal
    ];
    const items = collection[id].map(([name, color], i) => ({
      name,
      color,
      slot: i < 3 ? 'coat' : 'board',
      value: i < 3 ? i + 4 : i + 1,
      open: open[i],
      goal: goals[i]
    }));
    tour.prizes.forEach((item,i) => items.push({
      ...item, open: !!best.worldTour?.[id]?.events?.[i]?.stars
    }));
    return items;
  }
  function kit(id, choices = {}, badges = 0, earned = []) {
    const owns = (slot, n) => earned.some((item) => item.slot === slot && item.value === n && item.open);
    const extra = Number.isInteger(choices.coat) && capsule[id]?.[choices.coat - 7];
    const coat = Number.isInteger(choices.coat) && (coats[choices.coat] || extra || owns('coat', choices.coat)) ? choices.coat : 0;
    const board =
      Number.isInteger(choices.board) && (decks[choices.board]?.[2] <= badges || owns('board', choices.board)) ? choices.board : 0;
    const shoe = Number.isInteger(choices.boots) && boots[choices.boots] || boots[0];
    const jacket = coat === 9 ? [tour.prizes[1].name,tour.prizes[1].color,tour.prizes[1].trim]
      : coats[coat] || extra || collection[id][coat - 4];
    const prize = board >= 7 && earned.find(item=>item.slot==='board' && item.value===board);
    const base = prize ? [prize.name,prize.color] : decks[board] || collection[id][board - 1];
    const profile = roster.get(id);
    return {
      coat,
      board,
      variation: choices.variation === 1 ? 1 : 0,
      boots: shoe.value,
      shoe,
      coatName: jacket[0],
      boardName: !board ? roster.get(id).boardName : base[0],
      color: jacket[1] || profile.color,
      trim: jacket[2] || profile.trim,
      deck: base[1] || profile.deck
    };
  }
  // Reuse the articulated in-game rig. Animating bones keeps both boots
  // planted on the board through the turn and the little landing compression.
  function preview(canvas, preferences, showBoard = false) {
    const T = window.THREE;
    const gl =
      T &&
      preferences.graphics !== 'classic' &&
      canvas.getContext('webgl2', { alpha: true, antialias: true });
    let renderer, model, scene, camera, make, c, submit;
    const size = canvas.width;
    if (gl) {
      renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
      renderer.setSize(canvas.width, canvas.height, false);
      scene = new T.Scene();
      camera = new T.OrthographicCamera(-1.32, 1.32, 1.32, -1.32, 0.1, 20);
      camera.position.set(0, 1.93, 5);
      camera.lookAt(0, 0.92, 0);
      const key = new T.DirectionalLight(0xfff5ff, 2.5);
      key.position.set(3, 4, 3);
      const rim = new T.DirectionalLight(0x74faff, 3);
      rim.position.set(-3, 2, -2);
      scene.add(key, rim, new T.HemisphereLight(0xffffff, 0xa4bfff, 1.8));
      make = riderFactory(T, scene, false, true, renderer);
    } else c = canvas.getContext('2d');
    let current, outfit, draw, grab, yaw = 0;
    canvas.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      grab = { pointer: e.pointerId, x: e.clientX, yaw };
    };
    canvas.onpointermove = e => {
      if (grab?.pointer !== e.pointerId) return;
      yaw = grab.yaw + (e.clientX - grab.x) * 2 * Math.PI / Math.max(1, canvas.clientHeight);
      if (preferences.reduced) draw?.(performance.now());
    };
    canvas.onlostpointercapture = () => { grab = null; };
    const start = (id, gear, focusFeet = false) => {
      if (camera) {
        camera.position.set(0, showBoard ? 1.48 : focusFeet ? 1.54 : 1.93, 5);
        camera.lookAt(0, showBoard ? 1.035 : focusFeet ? .32 : .92, 0);
      }
      if (current !== id) yaw = 0;
      current = id;
      const key = [id, gear.coat, gear.board, gear.boots].join('/');
      if (make && outfit !== key) {
        outfit = key;
        if (model) {
          submit.dispose();
          model.releasePrints();
        }
        model = make(id, gear);
        submit = batchRiders(T, scene, [model]);
      }
      // Leave headroom for the tall riders’ salute during a manual orbit.
      const framing = id === 'cosmo' ? .96 : id === 'vesper' || id === 'rook' || id === 'riff' || id === 'zen' ? 1.025 : id === 'jett' ? 1.08 : 1.13;
      const deckSpan = showBoard ? FieldPrint.span(FieldPrint.shape(id,gear.board)) : 0;
      const began = performance.now();
      draw = now => {
        const t = preferences.reduced ? 0 : Math.max(0, now - began) / 1000;
        const entry = focusFeet || preferences.reduced ? 1 : Math.min(1, t / 0.65);
        const turn = yaw + (focusFeet ? 2.54 : 2.95) + .33 * Math.sin(1.65 * t) - Math.pow(1 - entry, 3) * 1.9;
        const hop = Math.sin(Math.PI * entry);
        const zoom = showBoard ? Math.min(id === 'cosmo' ? 1.09 : 1.16,1.145/deckSpan) : focusFeet ? 1.60 : framing - hop * (id === 'vesper' ? .58 : .34);
        const pose = {
          rider: id,
          time: t,
          meditation: !focusFeet && id === 'zen' ? entry * (.94 + .06 * Math.cos(t * 2)) : 0,
          salute: focusFeet || preferences.reduced ? 0 : Math.max(0, 0.74 - ((t + 3.35) % 4.25)),
          gear,
          spin: turn,
          lean: 0.17 * Math.sin(t * 2.1),
          air: hop > 0.02 ? 0.25 : 0,
          h: hop * 0.32,
          hand: hop * 0.3,
          flip: 0,
          squat: focusFeet ? 0 : Math.max(0, 1 - Math.abs(t - 0.69) * 8) * entry
        };
        if (showBoard) Object.assign(pose, {
          showBoard, deckSpan, spin: yaw + Math.PI + .085*Math.sin(t*1.25) - .38*(1-entry)**3,
          lean:0, air:0, h:0, hand:0, squat:0, meditation:0, reduced:preferences.reduced,
          salute:preferences.reduced ? 0 : Math.max(0,.74 - ((t+3.6)%4.6)*.55)
        });
        if (model) {
          if (camera.zoom !== zoom) {
            camera.zoom = zoom;
            camera.updateProjectionMatrix();
          }
          model.pose(pose, t);
          model.root.position.y = pose.h;
          submit();
          renderer.render(scene, camera);
        } else {
          c.setTransform(size / 480, 0, 0, size / 480, 0, 0);
          c.clearRect(0, 0, 480, 480);
          drawRider(c, pose, 240, showBoard ? 444 : 240 + (focusFeet ? 65 : 156 - 48 * hop) * zoom, 181 * zoom, gear.color, true);
        }
      };
      draw(began);
    };
    return {
      start,
      draw(now) {
        if (!preferences.reduced) draw?.(now);
      },
      dispose() {
        canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = null;
        draw = null;
        submit?.dispose();
        model?.releasePrints();
        make?.dispose();
        scene?.traverse((n) => {
          n.geometry?.dispose();
          n.material?.dispose();
        });
        renderer?.dispose();
        renderer?.forceContextLoss();
      }
    };
  }
  // Room membership already validates the cosmetic slots. A remote rider's
  // appearance is independent of the local player's career.
  function remoteKit(player) {
    const available = rewards(player.rider, { titles: {} });
    for (const item of available) item.open = true;
    return kit(player.rider, player, decks.at(-1)[2], available);
  }
  // Build a read-only catalogue. Previewing a prize never grants it.
  function catalogue(id, best) {
    const earned = rewards(id, best);
    const count = best.medals?.[id]?.length || 0;
    const worn = kit(id, best.gear?.[id], count, earned);
    const boards = decks
      .map(([name, , need], value) => ({
        name: !value ? roster.get(id).boardName : name,
        value,
        open: count >= need,
        goal: 'Earn ' + need + (need === 1 ? ' badge' : ' badges')
      }))
      .concat(earned.filter((item) => item.slot === 'board'));
    return boards.map((item) => ({
      ...item,
      equipped: item.value === worn.board,
      kit: remoteKit({ rider: id, coat: worn.coat, boots: worn.boots, board: item.value, variation: worn.variation })
    }));
  }
  // Draw the actual deck artwork on a small cutout with a laminated
  // sidewall and insert packs. No full race textures or GL contexts here.
  function thumbnail(doc, rider, slot, value) {
    const gear = remoteKit({ rider, [slot]: value });
    return FieldPrint.canvas(doc, 480, 220, c => {
      const gradient = (x,y,u,v,...stops) => {
        const g = c.createLinearGradient(x,y,u,v);
        stops.forEach((color,i) => g.addColorStop(i / (stops.length - 1),color));
        return g;
      };
      c.translate(240,109);
      c.lineJoin = c.lineCap = 'round';
      if (slot === 'boots') {
        const { shell, height, accent = gear.deck } = gear.shoe;
        const edge = '#07132b', frost = '#eefaff', h = Math.round(138*height)-17;
        const shape = (d, fill, stroke=edge, width=4) => {
          const path = new Path2D(d);
          if (fill) { c.fillStyle=fill; c.fill(path); }
          if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(path); }
        };
        c.translate(0, (h-83)/2);
        c.rotate(-.095);
        shape('M-88 63L-80 1L-94 '+(-h)+'L2 '+(-h)+'L29 12Q44 33 91 40Q112 45 110 70L91 87H-83Z',
          gradient(-90,8,93,57,edge,shell,shell,edge,shell,edge),edge,6);
        shape('M-92 61L-31 57L-9 65L69 64L110 57L110 78L93 87H-90Z',value===3?accent:frost);
        shape('M-87 80L-48 81L-29 76L-4 81H87L109 73L108 83L88 92H-84Z',edge);
        shape('M-84 '+(-h+5)+'L5 '+(-h-5)+'L9 '+(-h+13)+'L-88 '+(-h+25)+'Z',value===2?frost:accent);
        shape('M-78 18L-52 1L-24 31L48 34L-18 52L-47 30L-70 47Z',accent);
        shape('M-77 '+(-h+28)+'L-42 '+(-h+25)+'L-31 5L-73 9Z',shell);
        shape('M56 44Q93 32 106 55L70 60Z',shell);
        for(let i=0;i<4;i++) {
          const y = 23-i*(h+5)/4, x = 9-7*i;
          shape('M'+x+' '+y+'l31 -7',null,edge,10);
          shape('M'+x+' '+y+'l31 -7',null,frost,4);
        }
        for(let i=-4;i<=4;i++) shape('M'+(i*20)+' 81l-2 7',null,'#546a8c',4);
        FieldPrint.emblem(c,rider,-50,9,19,frost,edge);
        return;
      }
      if (slot === 'board') {
        c.rotate(-.195);
        c.scale(.415 * FieldPrint.span(FieldPrint.shape(rider,gear.board)),.52);
        c.translate(-512,-96);
        const shape = FieldPrint.shape(rider,gear.board);
        for (const [y, color] of [[14,'#03112b'],[8,'#7599bd'],[4,'#eefaff'],[0,'#081e3c']]) {
          c.save();
          c.translate(0,y);
          FieldPrint.outline(c,shape);
          c.strokeStyle = color;
          c.lineWidth = 9;
          c.stroke();
          c.restore();
        }
        FieldPrint.outline(c,shape);
        c.clip();
        FieldPrint.deck(c,rider,gear);
        c.fillStyle = gradient(0,0,0,192,'#ffffffc9','#ffffff09','#00193d09','#00082d99');
        c.fillRect(0,0,1024,192);
        for (const center of [322,702]) for (let n=-2;n<=2;n++) for (const y of [76,116]) {
          c.fillStyle = '#071026';
          c.beginPath(); c.arc(center+n*17,y,5,0,Math.PI*2); c.fill();
          c.strokeStyle = '#d9eaff'; c.lineWidth = 2; c.stroke();
        }
        c.fillStyle = gradient(146,0,322,82,'#fff0','#fffa','#fff0');
        c.fillRect(0,0,1024,192);
        return;
      }
      c.translate(0,5);
      c.scale(1.32,1.32);
      const ink = '#071637', trim = gear.trim;
      const panel = (path, fill, stroke, w=2) => {
        const p = new Path2D(path);
        if (fill) {c.fillStyle = fill; c.fill(p);}
        if (stroke) {c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p);}
        return p;
      };
      const shell = panel('M-31-49Q-37-84 0-80Q37-84 31-49L56-39Q64-36 69-19L87 35 83 42 86 49 64 57 60 49 55 46 43 13 47 61 41 68-41 68-47 61-43 13-55 46-60 49-64 57-86 49-83 42-87 35-69-19Q-64-36-56-39Z',gear.color,ink,5);
      c.clip(shell);
      panel('M-35-47L-33-81 34-81 35-47 0-26Z',trim);
      panel('M-27-56Q0-78 27-56L21-43 0-32-21-43Z',gradient(0,-66,0,-28,ink,'#304568',ink),ink,3);
      panel('M-70-44L-33-51 0-34 33-51 70-44 83-16 51-26 0-7-51-26-83-16Z',value===6?'#ffdb62':gear.deck);
      panel('M-72-23L-51-30 0-10 51-30 72-23 78-7 53-15 0 6-53-15-78-7Z',trim);
      panel('M-72-17L-52-23 0-2 52-23 72-17',null,'#ffffffbf',3);
      if (value===7) {
        panel('M-60-39L-24-47 0-29 24-47 60-39 36-3 0 16-36-3Z', '#fffbef',ink);
        panel('M-43 22H43L33 54H-33Z',trim,ink,3);
        panel('M-32 29H32',null,'#e9efff',3);
      } else if (value===8) {
        panel('M-91-50H91V72H-91Z',gear.color);
        for(const s of [-1,1]) {
          c.save(); c.scale(s,1);
          panel('M0-25L33-56 53-37 24-22 7 21Z',trim,ink);
          panel('M62-38L87 12 73 18 51-32Z',gear.deck);
          panel('M4 10L54-13V-2L3 20Z','#e2ffff');
          c.restore();
        }
      } else if (value===1 || value===4) {
        panel('M-55 40L49-32 48-9-52 65Z',trim);
        panel('M-52 34L46-33',null,gear.deck,4);
      } else if (value===2 || value===5) {
        for(let y=8;y<=53;y+=14) {
          panel('M-51 '+y+'q49 10 102 0',null,ink+'99',4);
          panel('M-51 '+(y+2)+'q49 10 102 0',null,'#fff6',2);
        }
      } else if(value===3) panel('M-42-4L-25 19 0 5 25 19 42-4 53 55H-55Z',trim);
      panel('M-47 53L0 56 47 53 47 68-47 68Z',trim,ink);
      for (const sign of [-1,1]) {
        c.save();c.scale(sign,1);
        panel('M47-39Q39-13 42 9L52 40 47 61 33 55 41 46 30 45 39 33 33 36Z','#06163755');
        panel('M53 29L88 16 89 52 60 61Z',trim);
        panel('M57 48L87 36 88 54 63 61Z',ink);
        panel('M52-37Q38-23 44 11L56 46',null,ink,2.5);
        panel('M63-31L68-15 62-12 74-10 76 14 67 23 81 19 84 32',null,'#fff6',3);
        panel('M34 17L17 41',null,ink,6);
        panel('M36 18L19 42M35 14L35 22',null,'#eefaff',2);
        panel('M25-49L0-32 0 62 47 60',null,'#04112c99',5);
        panel('M16-41L13-14',null,ink,4);
        panel('M16-41L13-14',null,'white',1.7);
        panel('M13-17V-11',null,ink,4);
        c.restore();
      }
      c.fillStyle=gradient(-83,0,83,0,'#02152b68','#fff5','#07153745','#fff2','#05112d50','#fff4','#0710247a');
      c.fillRect(-90,-85,180,165);
      panel('M0-32V64',null,'#fff',2.3);
      panel('M-1-32V-20',null,ink,5);
      panel('M-1-32V-23',null,'white',2);
      FieldPrint.emblem(c,rider,25,1,13,'#fff',ink);
    });
  }
  return { boots, thumbnail, mastery, recordMastery, jackets, kit, coats, decks, rewards, preview, remoteKit, catalogue };
})();
if (typeof module !== 'undefined') module.exports = Locker;
