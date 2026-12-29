/*
 * Adapted from open_controllers, xbox_InputGetState and xbox_InputSetState,
 * xboxrecomp/src/input/xinput_device.c, Copyright (c) 2026 sp00nz, MIT.
 * https://github.com/GiZcesi/OpenTricky/tree/221803f0699988ceed61d33372ef49ae48407704/xboxrecomp
 * See vendor/xboxrecomp-LICENSE.txt for the full notice.
 * The Standard Gamepad layout replaces SDL and reports normalized axes.
 */
'use strict';
const RidePad = (() => {
  const unit = (n) => Math.min(1, Math.max(0, n || 0));
  // Rescale the live travel so a small correction never causes a 20% step.
  const stick = (n) => (n ? Math.sign(n) * unit((Math.abs(n) - 0.2) / 0.8) : 0);
  function read(pads, previous) {
    const device = Array.from(pads || []).find((p) => p && p.connected !== false && p.mapping === 'standard');
    if (!device) return null;
    const down = (i) => !!device.buttons[i]?.pressed;
    const trigger = (i) => unit(device.buttons[i]?.value ?? Number(down(i)));
    const x = Number(down(15)) - Number(down(14)) || stick(device.axes[0]);
    const y = Number(down(12)) - Number(down(13)) || stick(-device.axes[1]);
    const right = trigger(7);
    // Let a trigger settle against its threshold without toggling boost.
    const same = previous && previous.device.index === device.index && previous.device.id === device.id;
    const pad = {
      device,
      x,
      y,
      // Use a separate release threshold for the digital brake/flip input.
      // Keep the full analog axis for menu navigation.
      vertical: Math.abs(y) >= (same && previous.vertical * y > 0 ? 0.27 : 0.35) ? Math.sign(y) : 0,
      a: down(0),
      b: down(1),
      trick: down(2),
      special: down(5),
      butter: down(4),
      arch: trigger(6) > (same && previous.arch ? .25 : .36),
      retry: down(3),
      start: down(9),
      back: down(8),
      boost: right > (same && previous.boost ? 0.24 : 0.32)
    };
    const axis = Math.abs(x) > Math.abs(y) ? x : -y;
    pad.nav =
      pad.start || pad.b || pad.back
        ? 'back'
        : pad.a
          ? 'accept'
          : pad.retry
            ? 'retry'
            : Math.abs(axis) > 0.52
              ? axis > 0
                ? 'next'
                : 'previous'
              : '';
    return pad;
  }
  const impulses = {
    apex: [210, 0.84, 0.46],
    orbit: [130, 0.19, 0.52],
    signature: [145, 0.65, 0.25],
    bail: [165, 0.75, 0.2],
    rush: [160, 0.28, 0.68],
    cut: [55, .11, .28],
    pad: [74, .18, .34],
    snap: [85, 0.4, 0.65],
    rail: [85, 0.13, 0.42],
    swap: [45, 0.08, 0.47],
    press: [54, 0.21, 0.16],
    bank: [68, 0.3, 0.2],
    land: [45, 0.2, 0.08]
  };
  function feedback(pad, events) {
    const motor = pad?.device.vibrationActuator;
    if (!motor?.playEffect || !events.length) return;
    const pulse = Object.keys(impulses).find((event) => events.includes(event));
    if (!pulse) return;
    const [duration, strongMagnitude, weakMagnitude] = impulses[pulse];
    try {
      motor.playEffect('dual-rumble', { duration, strongMagnitude, weakMagnitude })?.catch(() => {});
    } catch {} // Device detached or the browser has disabled rumble.
  }
  // Use the rendered rectangles so a gamepad follows the same grid at
  // laptop and desktop widths. Prefer aligned controls over diagonals.
  function neighbor(boxes, index, dx, dy) {
    const here = boxes[index];
    if (!here) return 0;
    let best = index, distance = Infinity;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      const x = box.left - here.left + (box.width - here.width) / 2;
      const y = box.top - here.top + (box.height - here.height) / 2;
      const travel = x * dx + y * dy;
      // Reject controls stacked above or below a horizontal shelf, even
      // if one happens to have a centre a few pixels farther to the right.
      const span = dx ? box.width + here.width : box.height + here.height;
      if (travel < Math.max(4, span / 2 - 5)) continue;
      const cross = Math.abs(dx ? y : x);
      const reach = dx ? box.height + here.height : box.width + here.width;
      const gap = Math.max(0, cross - reach / 2);
      const cost = travel + 0.35 * cross + (gap ? 120 + 3 * gap : 0);
      if (cost < distance) {
        distance = cost;
        best = i;
      }
    }
    return best;
  }
  return { read, feedback, neighbor };
})();
if (typeof module !== 'undefined') module.exports = RidePad;
