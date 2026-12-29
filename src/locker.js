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
  // Rider-specific shells, trim and base graphics. Gear is visual only.
  const collection = {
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
    ]
  };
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
    const routes = [...done].filter(k => /^[0-3]\/[0-3]$/.test(k)).length;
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
      !!best.titles[id],
      !!best.titles[id + ':speed'],
      !!best.titles[id + ':style'],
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
    const coat = coats[choices.coat] || owns('coat', choices.coat) ? Number(choices.coat) : 0;
    const board =
      decks[choices.board]?.[2] <= badges || owns('board', choices.board) ? Number(choices.board) : 0;
    const jacket = coats[coat] || collection[id][coat - 4];
    const base = decks[board] || collection[id][board - 1];
    const profile = roster.get(id);
    return {
      coat,
      board,
      variation: choices.variation === 1 ? 1 : 0,
      coatName: jacket[0],
      boardName: base[0],
      color: jacket[1] || profile.color,
      trim: jacket[2] || profile.trim,
      deck: base[1] || profile.deck
    };
  }
  // Reuse the articulated in-game rig. Animating bones keeps both bindings
  // planted on the board through the turn and the little landing compression.
  function preview(canvas, preferences) {
    const T = window.THREE;
    const gl =
      T &&
      preferences.graphics !== 'classic' &&
      canvas.getContext('webgl2', { alpha: true, antialias: true });
    let renderer, model, scene, camera, make, c;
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
    let frame;
    let current;
    const start = (id, gear, show = false) => {
      cancelAnimationFrame(frame);
      const key = [id, gear.coat, gear.board].join('/');
      if (make && current !== key) {
        current = key;
        if (model) {
          model.releasePrints();
          scene.remove(model.root);
        }
        model = make(id, gear);
      }
      const began = performance.now();
      function draw(now) {
        const t = preferences.reduced ? 0 : (now - began) / 1000;
        // Slow the one-second trick down for inspection. Reduced motion
        // shows a single key pose and never schedules an animation loop.
        const phase = show ? (preferences.reduced ? (id === 'jett' ? 0.35 : 0.5) : Math.min(1, t / 2.15)) : 0;
        const entry = preferences.reduced || show ? 1 : Math.min(1, t / 0.65);
        const turn = 2.64 + 0.45 * Math.sin(1.65 * t) - Math.pow(1 - entry, 3) * 3.55;
        const hop = Math.sin(Math.PI * (show ? phase : entry));
        const zoom = 1 - hop * (id === 'vesper' ? 0.46 : 0.24);
        const pose = {
          rider: id,
          time: t,
          special: phase,
          bigAir: show,
          salute: show || preferences.reduced ? 0 : Math.max(0, 0.74 - ((t + 3.35) % 4.25)),
          gear,
          spin: turn,
          lean: 0.17 * Math.sin(t * 2.1),
          air: hop > 0.02 ? 0.25 : 0,
          h: hop * (show ? 0.14 : 0.32),
          hand: show ? 0 : hop * 0.3,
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
          renderer.render(scene, camera);
        } else {
          c.clearRect(0, 0, 480, 480);
          drawRider(c, pose, 240, 240 + (156 - 48 * hop) * zoom, 181 * zoom, gear.color, true);
        }
        if (!preferences.reduced) frame = requestAnimationFrame(draw);
      }
      draw(began);
    };
    return {
      start,
      stop() {
        cancelAnimationFrame(frame);
      },
      dispose() {
        cancelAnimationFrame(frame);
        model?.releasePrints();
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
        name,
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
  return { mastery, recordMastery, kit, coats, decks, rewards, preview, remoteKit, catalogue };
})();
if (typeof module !== 'undefined') module.exports = Locker;
