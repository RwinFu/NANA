// The birthday guest route for Fatemeh and Mahshid.
//
// `/nocturnal-think` uses the guest-person selector, but it is not a solo walk:
//
//   * the short chart-and-friends story opens first, then the two friends enter the castle together;
//   * the birthday letter and present are part of this edition, and its garden wish lantern is configured in
//     nocturnal-content.js;
//   * Fatemeh wears her black checked gothic dress with a small sweetheart neckline and leather boots; Mahshid
//     keeps her own black leather look. Neither has a tiara or hair bow;
//   * the start screen chooses who leads. `keepPair` keeps both friends visible, so they can walk, hold hands,
//     dance and release a wish lantern together (see setSwap in src/characters.js and main.js).
//
// This module still supplies the route-specific character selection and asset paths; the birthday edition's
// content and enabled features live in nocturnal-content.js.

/** Path the guest house is served from. Also used by the Pages build (see vite.config.js). */
export const GUEST_PATH = '/nocturnal-think';

/**
 * Where the house's own files live -- the photos, the clip, the music, the cat portraits.
 *
 * The build's `base` is `./`, so Vite's `BASE_URL` is a relative one and resolves against the *document*.
 * That is right for the main page at `/NANA/` and wrong for the guest page at `/NANA/guest/`, one level
 * deeper. Everything that loads a file goes through here, so both pages find the same photos.
 */
export function assetUrl(path) {
  return joinAsset(assetBase(), path);
}

/**
 * The site root, whatever page is asking.
 *
 * Vite's `BASE_URL` is `./` in this build, which resolves against the *document*: right for the main page at
 * `/NANA/`, wrong for the guest page at `/NANA/guest/`. The one thing both pages agree on is where the app's
 * own script is: the bundle sits in `<site>/assets/`, so one folder above it is the site root. In development
 * the module is `src/guest.js`, one folder above which is the served root. An absolute base, if one is ever
 * configured, is already the site root and is used as it is.
 */
function assetBase() {
  const env = import.meta.env?.BASE_URL;
  if (env && String(env).startsWith('/')) return env;
  try {
    return new URL(/* @vite-ignore */ '../', import.meta.url).href;
  } catch {
    return './';
  }
}

/** The joining itself, apart from Vite, so it can be tested. */
export function joinAsset(base, path) {
  const left = String(base || '');
  const right = String(path || '').replace(/^\/+/, '');
  if (!left) return right;
  return `${left.replace(/\/+$/, '')}/${right}`;
}

/**
 * Is this the guest house?
 *
 * Read from the URL rather than from a query parameter, because the link that goes into a story has to be
 * short and has to survive a copy-paste: `/NANA/guest` and `/NANA/guest/` both count, and so does any
 * deeper path under it. In development Vite serves the same entry point for every path, so the check has to
 * be right in both places.
 */
export function isGuest(where = typeof window === 'undefined' ? null : window.location) {
  if (!where) return false;
  return /\/nocturnal-think(\/|$)/.test(where.pathname || '');
}

/**
 * Which of the two a guest is. This is the guest's start screen: the family's house asks for her dress colour,
 * a guest is asked which of the two they are, and the answer decides who walks in front (see setSwap() in
 * src/characters.js -- the boy is the couple's second character, so walking in as the boy swaps the two places
 * rather than building a second model).
 */
export const GUEST_AS = ['him', 'her'];

/** The two words under the two cards. */
export const GUEST_AS_LABEL = { him: 'مهشید', her: 'فاطمه' };

/** Which one the start screen opens on: the house is hers, so she is the one it starts on. */
export const GUEST_AS_DEFAULT = 'her';

/** The guest house itself: the flags every branch in the game reads. */
export const guest = isGuest();

/** The two guests' clothes. Kept apart from the family palette (src/charpalette.js) on purpose. */
export const GUEST_LOOK = {
  her: {
    // Fatemeh's checked black dress, pale grid lines, sweetheart neckline and dark leather boots.
    dress: '#111014',
    dressDeep: '#35313a',
    shoe: '#101014',
    // Hair down and near-black, with no tiara or bow.
    hair: '#0b090e',
  },
  him: {

    // white sneakers and a maroon shoulder bag. Her face and her own hair are her likeness, not this table.
    // the blocky reference avatar (src/mahshid-blocky.js): the values there are the source of truth
    blocky: true,
    suit: '#15141a',
    suitLight: '#17161c', // the jacket's trim: lapels and seams, the same black
    shirt: '#f7f4ef',
    tie: '#c02a44', // red, with white bands (characters.js)
    vest: '#15141a',
    trousers: '#a9d6f0', // pale blue jeans
    denim: true, // wide legs, a matte cloth instead of the leather's sheen
    bag: '#8e1f3a',
    feminine: true,
    leather: true,
    shoe: '#1b1a1f', // black sneakers with white soles
    hair: '#241a17',
  },
};

/**
 * What is *in* the guest house. Each flag says what the guest has, so `true` here never means "the main house
 * loses something": every branch in the game reads these together with `guest`.
 *
 *   rescue  the 2-D game with its instructions card and the camera flight that follows it
 *   form    the start screen that asks for the dress colour
 *   person  the start screen that asks which of the two the visitor is (a guest gets this instead of `form`)
 *   letter  the envelope standing at the end of the hall, and the letter in it
 *   present the fairy, the box and the necklace
 */
export const GUEST_HAS = {
  rescue: true,
  form: false,
  person: true,
  letter: true,
  present: true,
};

/**
 * Does the main house have it? Always yes -- and this is the constant the game reads, so that a bug in the
 * guest switch can never take the letter or the present out of the family's own house.
 */
export const MAIN_HAS = {
  rescue: true,
  form: true,
  person: false,
  letter: true,
  present: true,
};

/** The flags for whichever house this page is. */
export const house = guest ? GUEST_HAS : MAIN_HAS;


