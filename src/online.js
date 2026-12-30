'use strict';
// One request in flight per tab. Times are on the simulation clock, so a
// dropped snapshot costs a little smoothness, never a missed input.
function privateRace({ canRide, onLobby, onStart, onResults, onError, onConnection }) {
  let info = null,
    token = '',
    timer,
    closed = false,
    player,
    starting = false,
    failures = 0;
  let lastReply = performance.now(),
    epoch = 0;
  const gearFor = (p) => Locker.remoteKit(p);
  // A snapshot is used for several display frames. Reconcile seats on
  // receipt so we never allocate a new field or scan it per rendered peer.
  const seats = new Map();
  function refreshSeats() {
    seats.clear();
    for (const p of info.players)
      if (p.id !== info.me && !p.out) seats.set(p.id, p);
    if (player && player.rivals.length !== seats.size) {
      player.rivals = player.rivals.filter(a => seats.has(a.id));
      player.field = player.rivals.length + 1;
      player.place = Math.min(player.field, player.place);
    }
  }
  const publicState = () => {
    if (!player) return;
    const {
      time,
      x,
      z,
      v,
      h,
      lean,
      spin,
      flip,
      hand,
      special,
      moveDuration,
      vy,
      bigAir,
      superMove,
      onShelf,
      tweak,
      arch,
      stunt,
      airLength,
      cork,
      corkDir,
      boost,
      air,
      grabType,
      balance,
      grindPose,
      grindEdge,
      grindCross,
      tuck,
      squat,
      salute,
      rail
    } = player;
    return {
      time,
      x,
      z,
      v,
      h,
      lean,
      spin,
      flip,
      hand,
      special,
      moveDuration,
      vy,
      bigAir,
      superMove,
      onShelf,
      tweak,
      arch,
      stunt,
      airLength,
      cork,
      corkDir,
      boost,
      air: !!air,
      airTime: air,
      grabType,
      balance,
      grindPose,
      grindEdge,
      grindCross,
      tuck,
      squat,
      salute,
      rail: !!rail
    };
  };
  async function send(action, extra = {}) {
    const sent = performance.now();
    const result = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: info?.code, token, action, ...extra }),
      signal: AbortSignal.timeout(4800)
    });
    const data = await result.json().catch(() => null);
    if (!data && result.status >= 500) throw new Error('Server unavailable.');
    if (!data) throw new Error('This host needs the PeakShredX room server. Use npm start for local play.');
    if (!result.ok) throw Object.assign(new Error(data.error), { status: result.status });
    if (data.token) token = data.token;
    info = data;
    if (closed) {
      if (data.token) leave();
      return;
    }
    lastReply = performance.now();
    if (canRide && !canRide(data.course)) { onError(data.course === 6 ? 'Finish top 3 in a solo Everest Race to unlock Saffron Rift.' : 'Win a Cup to unlock this mountain.'); return; }
    if (!data.startAt) return onLobby(info);
    refreshSeats();
    if (!player) {
      epoch = (sent + lastReply) / 2 + info.startAt - info.now;
      const me = info.players.find((p) => p.id === info.me);
      Ride.setCourse(info.course);
      player = Ride.start('race', me.rider);
      player.gear = gearFor(me);
      player.online = true;
      player.field = seats.size + 1;
      const lane = (i) => (i - (info.players.length - 1) / 2) * 2.5;
      player.x = lane(info.players.indexOf(me));
      player.rivals = Array.from(seats.values(), (p) => ({
        ...p,
        x: lane(info.players.indexOf(p)),
        gear: gearFor(p),
        name: 'P' + p.id,
        spin: 0,
        flip: 0,
        lean: 0,
        hand: 0
      }));
      onStart(player, info);
    }
    if (player.finish) onResults(info);
  }
  async function update() {
    if (closed) return;
    const sent = performance.now();
    const action = starting ? 'start' : 'sync';
    starting = false;
    try {
      await send(action, { state: publicState() });
      if (closed) return;
      failures = 0;
      onConnection('');
      if (info.startAt && info.players.every((p) => p.out || p.done)) return;
    } catch (e) {
      if (closed) return;
      if (e.status === 409 && !player) {
        onConnection(e.message);
      } else if ((e.status && e.status < 500) || performance.now() - lastReply > 18000) {
        closed = true;
        return onError(e.message || 'Connection lost.');
      } else {
        // Start is idempotent on the server even if its reply was lost.
        if (action === 'start' && !player) starting = true;
        failures++;
        onConnection('Reconnecting…');
      }
    }
    // Pace sends, not replies. One outstanding request at a time, even
    // when round trips exceed a whole update period.
    const period = player && !player.finish ? 145 : 550;
    const delay = failures ? Math.min(1000, 200 * 2 ** (failures - 1)) : Math.max(20, period - (performance.now() - sent));
    timer = setTimeout(update, delay);
  }
  async function enter(action, options) {
    try {
      await send(action, options);
      if (!closed) timer = setTimeout(update, player ? 145 : 400);
    } catch (e) {
      if (!closed) onError(e.message);
    }
  }
  function leave() {
    if (token)
      fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'leave',
          code: info.code,
          token,
          state: player?.finish ? publicState() : undefined
        }),
        keepalive: true
      }).catch(() => {});
  }
  function close() {
    closed = true;
    clearTimeout(timer);
    leave();
  }
  function interpolate(dt) {
    const mix = 1 - Math.exp(-dt * 14);
    const connected = performance.now() - lastReply < 480;
    for (const a of player.rivals) {
      const p = seats.get(a.id);
      a.fresh = !!p.time && Math.abs(player.time - p.time) < 0.45 && connected;
      if (!p.time) continue;
      const extrapolate = Ride.clamp(player.time + dt - p.time, 0, 0.4);
      // Interpolate in a moving frame to avoid a persistent speed-dependent lag.
      const goal = p.z + p.v * extrapolate;
      const predicted = Math.min(goal, a.z + p.v * dt);
      a.z = p.done
        ? Ride.length
        : Math.min(
            Ride.length - 0.01,
            Math.max(
              a.z,
              goal - predicted > 16 ? goal : predicted + mix * (goal - predicted)
            )
          );
      // Only predict a known arc. Never infer a new trick, landing,
      // or boost from a missing packet.
      const lead = p.air ? Math.min(extrapolate, 0.18, Math.max(0, (p.airLength || 0) - (p.airTime || 0))) : 0;
      const height = p.air && Number.isFinite(p.vy)
        ? Ride.clamp(p.h + lead * (p.vy - 8 * lead), 0, 96)
        : p.h;
      a.h = !p.air && a.air ? height : a.h + (height - a.h) * mix;
      const phase = p.special && p.air ? Math.min(1, p.special + extrapolate / (p.moveDuration || 1.38)) : 0;
      a.special = phase ? Math.max(a.special || 0, phase) : 0;
      for (const key of ['x', 'hand', 'lean', 'cork', 'tweak', 'arch', 'stunt', 'balance', 'grindPose', 'grindEdge', 'grindCross', 'tuck', 'squat', 'salute']) {
        const last = a[key] ?? 0;
        a[key] = key === 'cork' && !p[key] ? 0 : last + ((p[key] ?? 0) - last) * mix;
      }
      a.grabType = p.grabType;
      a.rail = p.rail;
      for (const key of ['spin', 'flip'])
        a[key] += Math.atan2(Math.sin(p[key] - a[key]), Math.cos(p[key] - a[key])) * mix;
      a.airLength = p.airLength;
      a.air = p.air ? Math.min(p.airLength || 5, (p.airTime || 0) + extrapolate) || 0.001 : 0;
      a.corkDir = p.corkDir;
      a.onShelf = p.onShelf;
      a.bigAir = p.bigAir;
      a.superMove = p.superMove;
      a.boost = p.boost;
      a.done = p.done;
    }
  }
  return {
    enter,
    close,
    interpolate,
    elapsed: () => (performance.now() - epoch) / 1000,
    begin() {
      starting = true;
    },
    snapshot: () => info
  };
}
