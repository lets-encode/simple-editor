// The gestures to record, in order. `ask` names the gesture as the production editor's binding
// table does (src/input/types.ts), where the table has a name for it.

export const PROMPTS = [
  { ask: 'one.tap', text: 'Tap a note.', times: 4 },
  { ask: 'one.flick.right', text: 'One finger: flick right.', times: 3 },
  { ask: 'one.flick.left', text: 'One finger: flick left.', times: 3 },
  { ask: 'one.flick.down', text: 'One finger: flick down.', times: 3 },
  { ask: 'one.flick.up', text: 'One finger: flick up.', times: 3 },
  { ask: 'one.scrub.h', text: 'One finger: slide sideways for several steps, then a little back.', times: 3 },
  { ask: 'one.scrub.v', text: 'One finger: slide up or down for several steps, then a little back.', times: 3 },
  { ask: 'one.scrub.turn', text: 'One finger: slide sideways, then turn up or down without lifting.', times: 3 },
  { ask: 'one.box', text: 'One finger: hold still for half a second, then drag a box.', times: 3 },

  { ask: 'two.flick.up', text: 'Tap a note first. Then two fingers: a short flick up.', times: 3 },
  { ask: 'two.flick.down', text: 'Two fingers: a short flick down.', times: 3 },
  { ask: 'two.flick.left', text: 'Two fingers: flick left.', times: 3 },
  { ask: 'two.flick.right', text: 'Two fingers: flick right.', times: 3 },
  { ask: 'two.flick.up.long', text: 'Two fingers: a long, fast flick up (an octave).', times: 3 },
  { ask: 'two.flick.down.long', text: 'Two fingers: a long, fast flick down (an octave).', times: 3 },
  { ask: 'two.scrub.v', text: 'Two fingers: slide up or down for several steps, then a little back.', times: 3 },
  { ask: 'two.scrub.h', text: 'Two fingers: slide sideways for several steps, then a little back.', times: 3 },
  { ask: 'two.scrub.turn', text: 'Two fingers: slide up or down, then turn sideways without lifting.', times: 3 },
  { ask: 'two.scrub.rest', text: 'Two fingers: slide, rest for half a second without lifting, then slide on.', times: 3 },
  { ask: 'two.side.left', text: 'Right finger still, left finger slides away from it.', times: 3 },
  { ask: 'two.side.left.inward', text: 'Right finger still, left finger slides towards it.', times: 3 },
  { ask: 'two.side.right', text: 'Left finger still, right finger slides away from it.', times: 3 },
  { ask: 'two.side.right.inward', text: 'Left finger still, right finger slides towards it.', times: 3 },
  { ask: 'two.hold-tap', text: 'Two fingers down, lift one, and tap with it three times while the other holds.', times: 3 },
  { ask: 'two.scrub.hold-tap', text: 'Two fingers: slide, lift one, and tap with it once or twice.', times: 3 },

  { ask: 'second-finger-late', text: 'Slide one finger, then put a second one down and slide both.', times: 3 },
  { ask: 'third-finger', text: 'Two fingers slide, and a third one touches by mistake.', times: 3 },
  { ask: 'other-hand', text: 'With your other hand: one-finger and two-finger flicks and slides, in any order.', times: 8 },
  { ask: 'free', text: 'Edit as you like for a while, the way you naturally would.', times: 15 },
];
