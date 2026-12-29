'use strict';
const Locker = (() => {
  const roster = typeof module !== 'undefined' ? require('./roster') : Roster;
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
  function jackets(id, best) {
    const prizes = rewards(id, best).filter(item => item.slot === 'coat');
    return coats.map(([name, color], value) => ({
      name, value, color: color || roster.get(id).color, open: true, goal: ''
    })).concat(prizes);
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
    const routes = [...done].filter(k => /^[0-3]\/[0-5]$/.test(k)).length;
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
      wins >= 3,
      !!best.titles?.[id],
      !!best.titles?.[id + ':speed'],
      !!best.titles?.[id + ':style'],
      progress === 3
    ];
    const goals = [
      'Win a race',
      Math.min(3, wins) + '/3 race wins',
      'Win Peak Cup',
      'Win Downhill Cup',
      'Win Freestyle Cup',
      goal
    ];
    return collection[id].map(([name, color], i) => ({
      name,
      color,
      slot: i < 3 ? 'coat' : 'board',
      value: i < 3 ? i + 4 : i + 1,
      open: open[i],
      goal: goals[i]
    }));
  }
  function kit(id, choices = {}, badges = 0, earned = []) {
    const owns = (slot, n) => earned.some((item) => item.slot === slot && item.value === n && item.open);
    const coat = Number.isInteger(choices.coat) && (coats[choices.coat] || owns('coat', choices.coat)) ? choices.coat : 0;
    const board =
      Number.isInteger(choices.board) && (decks[choices.board]?.[2] <= badges || owns('board', choices.board)) ? choices.board : 0;
    const jacket = coats[coat] || collection[id][coat - 4];
    const base = decks[board] || collection[id][board - 1];
    const profile = roster.get(id);
    return {
      coat,
      board,
      variation: choices.variation === 1 ? 1 : 0,
      coatName: jacket[0],
      boardName: id === 'zen' && !board ? 'Marea' : base[0],
      color: jacket[1] || profile.color,
      trim: jacket[2] || profile.trim,
      deck: base[1] || profile.deck
    };
  }
  // Reuse the articulated in-game rig. Animating bones keeps both boots
  // planted on the board through the turn and the little landing compression.
  function preview(canvas, preferences) {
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
      make = riderFactory(T, scene);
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
    const start = (id, gear) => {
      if (current !== id) yaw = 0;
      current = id;
      const key = [id, gear.coat, gear.board].join('/');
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
      const framing = id === 'vesper' || id === 'rook' || id === 'riff' || id === 'zen' ? 1.025 : id === 'jett' ? 1.08 : 1.13;
      const began = performance.now();
      draw = now => {
        const t = preferences.reduced ? 0 : Math.max(0, now - began) / 1000;
        const entry = preferences.reduced ? 1 : Math.min(1, t / 0.65);
        const turn = yaw + 2.95 + .33 * Math.sin(1.65 * t) - Math.pow(1 - entry, 3) * 1.9;
        const hop = Math.sin(Math.PI * entry);
        const zoom = framing - hop * (id === 'vesper' ? .58 : .34);
        const pose = {
          rider: id,
          time: t,
          meditation: id === 'zen' ? entry * (.94 + .06 * Math.cos(t * 2)) : 0,
          salute: preferences.reduced ? 0 : Math.max(0, 0.74 - ((t + 3.35) % 4.25)),
          gear,
          spin: turn,
          lean: 0.17 * Math.sin(t * 2.1),
          air: hop > 0.02 ? 0.25 : 0,
          h: hop * 0.32,
          hand: hop * 0.3,
          flip: 0,
          squat: Math.max(0, 1 - Math.abs(t - 0.69) * 8) * entry
        };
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
          drawRider(c, pose, 240, 240 + (156 - 48 * hop) * zoom, 181 * zoom, gear.color, true);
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
        name: id === 'zen' && !value ? 'Marea' : name,
        value,
        open: count >= need,
        goal: 'Earn ' + need + (need === 1 ? ' badge' : ' badges')
      }))
      .concat(earned.filter((item) => item.slot === 'board'));
    return boards.map((item) => ({
      ...item,
      equipped: item.value === worn.board,
      kit: remoteKit({ rider: id, coat: worn.coat, board: item.value, variation: worn.variation })
    }));
  }
  // Tiny shop prints use their own low-res canvases. Opening a shelf
  // never allocates the full-size race textures for every locked item.
  function thumbnail(doc, rider, slot, value) {
    const gear = remoteKit({ rider, [slot]: value });
    return FieldPrint.canvas(doc, 260, 126, c => {
      c.translate(130, 64);
      if (slot === 'board') {
        c.rotate(-.24);
        c.scale(.222, .248);
        c.translate(-512, -96);
        FieldPrint.outline(c, FieldPrint.shape(rider, gear.board));
        c.clip();
        FieldPrint.deck(c, rider, gear);
        return;
      }
      // Hood, contrast yoke, cuffs and a print patch at thumbnail size.
      c.scale(.78,.78);
      c.lineJoin = 'round';
      const jacket = new Path2D('M-28-46Q-31-79 0-76Q33-79 28-46L60-34 91 37 63 49 41 9 47 66-47 66-41 9-63 49-91 37-60-34Z');
      c.fillStyle = gear.color;
      c.strokeStyle = '#0a1230';
      c.lineWidth = 7;
      c.stroke(jacket); c.fill(jacket);
      c.clip(jacket);
      c.fillStyle = gear.trim;
      c.fillRect(-100,-76,200,31);
      c.fillRect(-51,53,102,20);
      c.fillRect(-96,26,46,23);
      c.fillRect(50,26,46,23);
      c.fillStyle = value === 6 ? '#ffd655' : value === 5 ? gear.trim : gear.deck;
      c.fill(new Path2D('M-80-33L0-3 80-33 80-11 0 14-80-11Z'));
      c.fillStyle = '#ffffff';
      c.fillRect(-2,-46,4,112);
      FieldPrint.emblem(c,rider,0,9,33,'#fff','#0a1230');
    });
  }
  return { thumbnail, mastery, recordMastery, jackets, kit, coats, decks, rewards, preview, remoteKit, catalogue };
})();
if (typeof module !== 'undefined') module.exports = Locker;
