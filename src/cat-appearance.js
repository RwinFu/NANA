import { edition } from './memories.js';

// Shared palette and proportions; each edition supplies its own fictional cats.
// DSH describes Pastil's short coat, not a single prescribed body or colour.
const DEFAULT_CAT_APPEARANCE = {
  pastil: {
    base: '#a7a098', stripe: '#5b5249', eye: '#e8b64c',
    muzzle: '#e6d6c4', folded: false, collar: true,
    headWidth: 1, headHeight: 0.96, cheek: 0.052, bodyWidth: 1,
  },
  ani: {
    base: '#bd8150', stripe: '#56392a', eye: '#849489',
    muzzle: '#d6c8b8', folded: true, collar: false,
    headWidth: 1.11, headHeight: 1.02, cheek: 0.058, bodyWidth: 1.09,
  },
  // A white, fluffy cat for the birthday house: soft cream stripes, pink nose, golden-brown eyes.
  barfi: {
    base: '#f6f2ec', stripe: '#e6ddd3', eye: '#c9a062', tail: '#efe6dc',
    muzzle: '#fffaf4', folded: false, collar: false,
    headWidth: 1.04, headHeight: 1, cheek: 0.056, bodyWidth: 1.06,
  },
};
// Editions may override any cat (e.g. the nazi and sale editions); the defaults fill in the rest.
export const CAT_APPEARANCE = { ...DEFAULT_CAT_APPEARANCE, ...(edition.catAppearance ?? {}) };

// Preserve Ani's relaxed forward fold even during listening and ear twitches.
export function catEarPose(appearance, side, twitch = 0, attentive = false) {
  const fold = appearance.folded;
  return {
    z: -side * ((fold ? 0.43 : 0.28) + twitch * (fold ? 0.35 : 1) + (attentive ? (fold ? 0.04 : 0.08) : 0)),
    x: (fold ? 0.52 : -0.12) + (attentive ? (fold ? -0.06 : 0.15) : 0),
  };
}
