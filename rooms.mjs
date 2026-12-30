// The same relay runs on Node and on the hosted Worker. Use the room code
// only to join. Each client gets a separate, private seat token.
// The standalone relay cannot import browser scripts. Keep in sync with
// Mountains.length. The room test rides to the actual simulation finish.
const finishDistance = 5760;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => alphabet[b % 32]).join('');
const lifetime = 15 * 60 * 1000,
  idle = 25000,
  capacity = 6;
export const schema =
  'CREATE TABLE rooms (code TEXT PRIMARY KEY, version INTEGER NOT NULL, expires INTEGER NOT NULL, body TEXT NOT NULL)';
const reply = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const error = (message, status = 400) => reply({ error: message }, status);
const option = (n, max) => (Number.isInteger(n) && n >= 0 && n <= max ? n : 0);
const number = (n, min, max) => (Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : 0);

function seat(input, racers, now) {
  const id = Array.from({ length: capacity }, (_, i) => i + 1).find((i) => !racers.some((p) => p.id === i));
  return {
    id,
    token: crypto.randomUUID(),
    seen: now,
    rider: ['nova', 'jett', 'mika', 'rook', 'vesper', 'riff', 'zen', 'cosmo'].includes(input.rider) ? input.rider : 'nova',
    coat: option(input.coat, 9),
    boots: option(input.boots, 5),
    board: option(input.board, 8),
    variation: option(input.variation, 1),
    z: 0,
    v: 8,
    x: 0,
    h: 0,
    time: 0,
    done: 0
  };
}

function move(player, s, elapsed) {
  if (!s || player.done || s.time <= player.time || !Number.isFinite(s.time) || s.time > elapsed + 0.55) return;
  const seconds = s.time - player.time;
  // Client physics, bounded by plausible speeds and server elapsed time.
  if (!Number.isFinite(s.z) || s.z < player.z || s.z > player.z + seconds * 49 + 0.1) return;
  player.time = s.time;
  player.z = Math.min(s.z, finishDistance);
  player.x = number(s.x, -10.25, 10.25);
  player.v = number(s.v, 0, 49);
  player.h = number(s.h, 0, 96);
  for (const k of ['spin', 'flip']) player[k] = number(s[k], -6.29, 6.29);
  for (const k of ['lean', 'balance']) player[k] = number(s[k], -1, 1);
  for (const k of ['hand', 'special', 'cork', 'tweak', 'arch', 'grindPose', 'tuck', 'squat', 'salute']) player[k] = number(s[k], 0, 1);
  player.stunt = s.air && !s.special ? number(s.stunt,-1,1) : 0;
  player.grabType = ['TAIL', 'NOSE', 'MELON'].includes(s.grabType) ? s.grabType : 'INDY';
  player.rail = !!s.rail;
  player.grindEdge = player.rail ? number(s.grindEdge,0,1) : 0;
  player.grindCross = player.rail ? number(s.grindCross,0,1) : 0;
  player.boost = !!s.boost;
  player.corkDir = s.corkDir === -1 ? -1 : 1;
  player.air = !!s.air;
  player.airLength = player.air ? number(s.airLength, 0, 6) : 0;
  player.airTime = number(s.airTime, 0, player.airLength);
  player.vy = player.air ? number(s.vy, -85, 85) : 0;
  player.superMove = !!(player.air && player.special && s.bigAir && s.superMove);
  player.moveDuration = player.air ? number(s.moveDuration, 1, player.superMove ? 2.12 : 1.76) : 0;
  player.bigAir = player.air && !!s.bigAir;
  player.onShelf = !!s.onShelf;
  if (player.z === finishDistance) player.done = s.time;
}

function snapshot(room, player, now, issue = false) {
  const { code, course, night, startAt, players } = room;
  return reply({
    code,
    course,
    night,
    startAt,
    now,
    host: players[0]?.id,
    me: player.id,
    ...(issue ? { token: player.token } : {}),
    players: players.map(({ token, seen, ...p }) => p)
  });
}

export async function rooms(request, db, clock = Date.now) {
  if (request.method !== 'POST') return error('Use POST.', 405);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return error('Send JSON.', 415);
  const raw = await request.text();
  if (raw.length > 2048) return error('Update too large.', 413);
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return error('Invalid request.');
  }
  const action = input?.action;
  if (!['create', 'join', 'start', 'sync', 'leave'].includes(action)) return error('Unknown action.');
  const sql = (query, ...params) => db.prepare(query).bind(...params);
  if (action === 'create') {
    const now = clock();
    await sql('DELETE FROM rooms WHERE expires<=?', now).run();
    for (let i = 0; i < 3; i++) {
      const code = makeCode(),
        player = seat(input, [], now);
      const room = { code, course: option(input.course, 6), night: !!input.night, startAt: 0, players: [player] };
      const result = await sql(
        'INSERT OR IGNORE INTO rooms(code,version,expires,body) VALUES(?,0,?,?)',
        code,
        now + lifetime,
        JSON.stringify(room)
      ).run();
      if (result.meta.changes) return snapshot(room, player, now, true);
    }
    return error('Try creating another room.', 503);
  }
  const code = String(input.code).toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) return error('Enter the eight-character code.');
  // Never lose a simultaneous join, start or finish to a stale write.
  for (let attempt = 0; attempt < 10; attempt++) {
    const row = await sql('SELECT version,body,expires FROM rooms WHERE code=?', code).first();
    const now = clock();
    if (!row || row.expires <= now) return error('Room expired or code not found.', 404);
    const room = JSON.parse(row.body);
    if (!room.startAt) room.players = room.players.filter((p) => now - p.seen < idle);
    else for (const p of room.players) if (!p.done && now - p.seen >= idle) p.out = true;
    if (!room.players.length) return error('This room has closed.', 410);
    let player = room.players.find((p) => p.token === input.token);
    if (action === 'join') {
      if (room.startAt) return error('This race has already started.', 409);
      if (room.players.length >= capacity) return error('Room full. Six riders are in.', 409);
      player = seat(input, room.players, now);
      room.players.push(player);
    } else {
      if (!player || player.out) return error('Seat expired. Rejoin with a room code.', 403);
      player.seen = now;
      if (action === 'leave') {
        if (!room.startAt) room.players.splice(room.players.indexOf(player), 1);
        else {
          move(player, input.state, (now - room.startAt) / 1000);
          if (!player.done) player.out = true;
        }
      } else if (action === 'start') {
        if (room.players[0] !== player) return error('Only the host can start.', 403);
        if (room.players.length < 2) return error('Wait for another rider.', 409);
        if (!room.startAt) room.startAt = now + 8800;
      } else if (room.startAt && now >= room.startAt) move(player, input.state, (now - room.startAt) / 1000);
    }
    const result = await sql(
      'UPDATE rooms SET version=version+1,expires=?,body=? WHERE code=? AND version=?',
      room.players.length ? Math.max(row.expires, room.startAt + 4 * 60 * 1000) : now,
      JSON.stringify(room),
      code,
      row.version
    ).run();
    if (result.meta.changes)
      return action === 'leave' ? reply({ left: true }) : snapshot(room, player, now, action === 'join');
  }
  return error('Busy room. Retrying…', 503);
}
