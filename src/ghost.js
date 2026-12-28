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
  const expressions = ['balance', 'grindPose', 'tuck', 'squat', 'salute'];
  function pack(s) {
    let word = Math.max(0, grabs.indexOf(s.grabType));
    for (let i = 0; i < expressions.length; i++) {
      const v = s[expressions[i]] || 0;
      const n = i === 0 ? 15 + Math.round(v * 15) : Math.round(v * 31);
      word |= (n & 31) << (2 + i * 5);
    }
    return word;
  }
  function begin(s) {
    const track = { version: 1, rider: s.rider, frames: [], expression: [] };
    record(track, s);
    return track;
  }
  function record(track, s) {
    if (s.time * framesPerSecond + 0.00001 < track.frames.length / stride) return;
    track.expression?.push(pack(s));
    for (let i = 0; i < stride; i++) track.frames.push(Math.round(s[fields[i]] * scales[i]));
  }
  function valid(track) {
    return (
      track?.version === 1 &&
      roster.ids.includes(track.rider) &&
      Array.isArray(track.frames) &&
      track.frames.length >= stride * 2 &&
      track.frames.length <= stride * framesPerSecond * 180 &&
      track.frames.length % stride === 0 &&
      track.frames.every(Number.isFinite) &&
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
    const pose = { name: 'BEST', rider: track.rider };
    for (let i = 0; i < stride; i++) {
      const a = frames[start + i] / scales[i],
        b = frames[next + i] / scales[i];
      let diff = b - a;
      if (i === 4 || i === 5) diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (i >= 7 && diff < -0.5) diff = 0;
      pose[fields[i]] = a + diff * weight;
    }
    if (track.expression) {
      const a = track.expression[start / stride],
        b = track.expression[next / stride];
      pose.grabType = grabs[(weight < 0.5 ? a : b) & 3];
      for (let i = 0; i < expressions.length; i++) {
        const shift = 2 + i * 5;
        const v = ((a >> shift) & 31) * (1 - weight) + ((b >> shift) & 31) * weight;
        pose[expressions[i]] = i === 0 ? (v - 15) / 15 : v / 31;
      }
      pose.rail = pose.grindPose > 0.5;
    }
    return pose;
  }
  return { begin, record, valid, playback };
})();
if (typeof module !== 'undefined') module.exports = Ghost;
