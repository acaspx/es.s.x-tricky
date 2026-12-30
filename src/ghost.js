// Personal race replay. Sampling follows the fixed simulation clock on every device.
// A frame records decimetres for forward progress, centimetres laterally and
// vertically, then lean, rotations, grab and special as scaled integers.
'use strict';
const Ghost = (() => {
  const roster = typeof module !== 'undefined' ? require('./roster') : Roster;
  const framesPerSecond = 12,
    stride = 9;
  const fields = ['z', 'x', 'h', 'lean', 'spin', 'flip', 'hand', 'special', 'air'];
  const scales = [10, 100, 100, 100, 100, 100, 100, 100, 100];
  // An optional side channel leaves old nine-value recordings readable.
  const grabs = ['INDY', 'TAIL', 'NOSE', 'MELON'];
  const expressions = ['balance', 'grindPose', 'tuck', 'squat', 'salute', 'cork'];
  function pack(s) {
    let word = Math.max(0, grabs.indexOf(s.grabType));
    for (let i = 0; i < expressions.length; i++) {
      const v = s[expressions[i]] || 0;
      const n = i === 0 ? 15 + Math.round(v * 15) : Math.round(v * 31);
      word |= (n & 31) << (2 + i * 5);
    }
    // Use the upper part of a safe integer for the pop/catch clock and
    // second grab. Pre-v4 links keep their original 32-bit samples.
    if (s.oldAir || !s.air) return word;
    const extra = Math.round((s.tweak || 0) * 31) + 32 * Number(!!s.bigAir) +
      64 * Number(s.corkDir < 0) + 128 * Math.round((s.airLength || 0) * 100) + (s.superMove ? 1 << 20 : 0);
    return (word >>> 0) + extra * 2 ** 32;
  }
  function begin(s) {
    const track = { version: 1, rider: s.rider, frames: [], expression: [] };
    if (s.stance === 'regular') track.stance = 'regular';
    if (s.gear?.variation === 1) track.variation = 1;
    record(track, s);
    return track;
  }
  function record(track, s) {
    if (s.time * framesPerSecond + 0.00001 < track.frames.length / stride) return;
    // Allocate the optional signed side channel only when a new hold is
    // first used. Historic nine-field frames and expression bits stay intact.
    if (s.stunt && !track.grips) track.grips = Array(track.frames.length/stride).fill(0);
    track.grips?.push(Math.round((s.stunt || 0)*100));
    if (s.grindEdge && !track.grinds) track.grinds=Array(track.frames.length/stride).fill(0);
    track.grinds?.push(Math.round(s.grindEdge*255) | (Math.round(s.grindCross*255)<<8));
    track.expression?.push(pack(s));
    // The two grips are mutually exclusive. Use the sign to preserve
    // the full 12 Hz analog fade without widening legacy samples.
    for (let i = 0; i < stride; i++) {
      const value = i === 6 && s.arch ? -s.arch : s[fields[i]];
      track.frames.push(Math.round(value * scales[i]));
    }
  }
  function valid(track) {
    return (
      track?.version === 1 &&
      roster.ids.includes(track.rider) &&
      Array.isArray(track.frames) &&
      track.frames.length >= stride * 2 &&
      track.frames.length <= stride * framesPerSecond * 480 &&
      track.frames.length % stride === 0 &&
      track.frames.every(Number.isFinite) &&
      (track.grinds === undefined || (Array.isArray(track.grinds) &&
        track.grinds.length===track.frames.length/stride &&
        track.grinds.every(v=>Number.isInteger(v) && v>=0 && v<=65535))) &&
      (track.grips === undefined || (Array.isArray(track.grips) &&
        track.grips.length === track.frames.length/stride &&
        track.grips.every(v=>Number.isInteger(v) && Math.abs(v)<=100))) &&
      (track.expression === undefined ||
        (Array.isArray(track.expression) &&
          track.expression.length === track.frames.length / stride &&
          track.expression.every(Number.isInteger)))
    );
  }
  function playback(track, time) {
    if (!track) return null;
    const frames = track.frames,
      frame = time * framesPerSecond;
    const start = Math.floor(frame) * stride;
    if (start < 0 || start >= frames.length) return null;
    const next = Math.min(start + stride, frames.length - stride);
    const weight = frame % 1;
    const pose = { name: 'BEST', stance:track.stance === 'regular' ? 'regular' : 'goofy', rider: track.rider, variation: track.variation === 1 ? 1 : 0 };
    for (let i = 0; i < stride; i++) {
      const a = frames[start + i] / scales[i],
        b = frames[next + i] / scales[i];
      let diff = b - a;
      if (i === 4 || i === 5) diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (i >= 7 && diff < -0.5) diff = 0;
      pose[fields[i]] = a + diff * weight;
    }
    if (track.grinds) {
      const a=track.grinds[start/stride], b=track.grinds[next/stride];
      pose.grindEdge=((1-weight)*(a&255)+weight*(b&255))/255;
      pose.grindCross=((1-weight)*(a>>8)+weight*(b>>8))/255;
    }
    if (track.grips) {
      const a=track.grips[start/stride], b=track.grips[next/stride];
      pose.stunt=(a+(b-a)*weight)/100;
    }
    pose.arch = Math.max(0, -pose.hand);
    pose.hand = Math.max(0, pose.hand);
    if (track.expression) {
      const a = track.expression[start / stride],
        b = track.expression[next / stride];
      pose.grabType = grabs[(weight < 0.5 ? a : b) & 3];
      for (let i = 0; i < expressions.length; i++) {
        const shift = 2 + i * 5;
        const startValue = (a >>> shift) & 31, endValue = (b >>> shift) & 31;
        const v = expressions[i] === 'cork' && !endValue ? 0 : startValue + (endValue - startValue) * weight;
        pose[expressions[i]] = i === 0 ? (v - 15) / 15 : v / 31;
      }
      const extra = Math.floor(Math.max(0, weight < 0.5 ? a : b) / 2 ** 32);
      pose.tweak = (extra & 31) / 31;
      pose.bigAir = !!(extra & 32);
      pose.corkDir = extra & 64 ? -1 : 1;
      pose.superMove = !!(extra & (1 << 20));
      pose.airLength = ((extra & 0xfffff) >>> 7) / 100;
      pose.rail = pose.grindPose > 0.5;
    }
    return pose;
  }
  return { begin, record, valid, playback };
})();
if (typeof module !== 'undefined') module.exports = Ghost;
