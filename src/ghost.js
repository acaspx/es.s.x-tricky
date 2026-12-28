// Personal race replay. Sampling follows the fixed simulation clock on every device.
// A frame records decimetres for forward progress, centimetres laterally and
// vertically, then lean, rotations, grab and special as scaled integers.
'use strict';
const Ghost = (() => {
  const framesPerSecond = 12,
    stride = 9;
  const fields = ['z', 'x', 'h', 'lean', 'spin', 'flip', 'hand', 'special', 'air'];
  const scales = [10, 100, 100, 100, 100, 100, 100, 100, 100];
  function begin(s) {
    const track = { version: 1, rider: s.rider, frames: [] };
    record(track, s);
    return track;
  }
  function record(track, s) {
    if (s.time * framesPerSecond + 0.00001 < track.frames.length / stride) return;
    for (let i = 0; i < stride; i++) track.frames.push(Math.round(s[fields[i]] * scales[i]));
  }
  function valid(track) {
    return (
      track?.version === 1 &&
      ['nova', 'jett'].includes(track.rider) &&
      Array.isArray(track.frames) &&
      track.frames.length >= stride * 2 &&
      track.frames.length <= stride * framesPerSecond * 180 &&
      track.frames.length % stride === 0 &&
      track.frames.every(Number.isFinite)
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
    return pose;
  }
  return { begin, record, valid, playback };
})();
if (typeof module !== 'undefined') module.exports = Ghost;
