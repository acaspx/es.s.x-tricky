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
  function kit(id, choices = {}, badges = 0) {
    const coat = coats[choices.coat] ? Number(choices.coat) : 0;
    const board = decks[choices.board]?.[2] <= badges ? Number(choices.board) : 0;
    const profile = roster.get(id);
    return {
      coat,
      board,
      color: coats[coat][1] || profile.color,
      trim: coats[coat][2] || profile.trim,
      deck: decks[board][1] || profile.deck
    };
  }
  // Reuse the articulated in-game rig. Animating bones keeps both bindings
  // planted on the board through the turn and the little landing compression.
  function preview(canvas, preferences) {
    const T = window.THREE;
    const gl =
      T && preferences.graphics !== 'classic' && canvas.getContext('webgl2', { alpha: true, antialias: true });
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
  return { kit, coats, decks, preview };
})();
if (typeof module !== 'undefined') module.exports = Locker;
