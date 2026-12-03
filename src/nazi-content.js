// NAZANIN — a personal edition: from Danial to Nazanin, for their anniversary.
// Served at https://rwinfu.github.io/NANA/NAZI/ (and /NAZI/guest/ for friends).
// This module replaces memories.js at build time (vite.nazi.config.js), so neither the original
// personal content nor the sale edition's text enters this build.
//
// Photos: nazi-public/NAZI/memories/ — memory-01..18 (hall), solo-01..09 (her room),
// video.mp4 + video-poster (the room's screen), all made by tools/nazi-media/prepare_nazi.py; the ones that
// get noticeably smaller as WebP with no visible difference were then converted by tools/nazi-media/to_webp.mjs.
import { assetUrl } from './guest.js';

export const edition = {
  id: 'nazi',
  brand: 'خانه‌ی ما',
  storageKey: 'nazanin-house-v1',
  // A code-generated instrumental loop (src/audio.js); no commercial song is requested.
  songUrl: null,
  music: {
    bpm: 76,
    pattern: [0, 2, 1, 2, 3, 1, 2, 1],
    chords: [
      [196.00, 246.94, 293.66, 392.00], // G
      [164.81, 196.00, 246.94, 329.63], // E minor
      [130.81, 164.81, 196.00, 261.63], // C
      [146.83, 185.00, 220.00, 293.66], // D
    ],
  },
  fairyLines: ['سالگردمون مبارک نازنینم', 'قشنگ‌ترین اتفاق زندگیم'],
  finaleTitle: 'سالگردمون مبارک نازنینم!',
  postcardSubtitle: 'دانیال و نازنین · تا همیشه کنار هم',
  postcardFile: 'khaneye-nazanin.png',
  cats: {
    ani: { name: 'فندق', image: 'NAZI/cats/fandogh.jpg' },
    pastil: { name: 'میشا', image: 'NAZI/cats/misha.jpg' },
  },
  catAppearance: {
    pastil: {
      base: '#b8b5b0', stripe: '#66636a', eye: '#c5bd72', muzzle: '#eee5da',
      folded: false, collar: true, headWidth: 1, headHeight: 0.96, cheek: 0.052, bodyWidth: 1,
    },
    ani: {
      base: '#d49a59', stripe: '#96613b', eye: '#8ba99a', muzzle: '#f3e5d2',
      folded: false, collar: false, headWidth: 1.08, headHeight: 1, cheek: 0.055, bodyWidth: 1.04,
    },
  },
  // The two 3D characters, after the couple's photos:
  //   Nazanin — light warm skin, shoulder-length light-brown hair with blonde balayage, brown eyes.
  //   Danial  — short near-black hair, a neat full beard and moustache, his red puffer jacket from the
  //             mountain photos over a black layer, and jeans.
  characterPalette: {
    skin: '#ecbf9c', skinShade: '#cf9a76', skinBlush: '#eea0a6',
    hair: '#8a6a50', hairSheen: '#e3c9a0', hairStreak: '#dcc59d',
    dress: '#e06f8e', dressDeep: '#ad4766', dressLight: '#f3a9bc',
    petticoat: '#ffe8ee', lace: '#fff8f4', sash: '#ffc6d2',
    gold: '#edc77d', pearl: '#fffaf2', shoe: '#2b2528', lip: '#c9677a',
    coat: '#c8262f', coatLight: '#e2474d', vest: '#25252b', trousers: '#3e5a7c',
    shirt: '#f4f1ea', belt: '#3a2a20', boyHair: '#1d1613', boyHairLight: '#3b2c25',
    boyShoe: '#1f1e23', bowTie: '#2a2a30',
    // the guest page's plain look keeps her hair colour too
    guestHair: '#8a6a50',
  },
  // Their faces and hair, modelled on the photos (src/likeness.js).
  likeness: {
    her: {
      // long straight hair past the shoulders, parted near the middle: dark-brown roots, warm brown lengths
      // and lighter honey ends, framing her face
      hairRoot: '#3b281e', hairMid: '#6f5141', hairEnds: '#a9875f', highlight: '#c8a97c', sheen: '#e9d4b4',
      part: 0.012, length: 0.46,
      brow: '#36251d', iris: '#4a2a18', lip: '#c47079', skinShade: '#e7b493', lid: '#c39080',
      mole: [0.021, -0.05], earring: '#d6dae0',
      // her height next to his: a little shorter than him, as in the photos (the storybook princess is 0.68)
      scale: 0.8,
    },
    him: {
      // a skin fade with volume on top, a neat full beard and moustache, thick straight brows
      hair: '#1d1613', beard: '#221915', brow: '#1b1310', iris: '#2b1a12', lip: '#b06e6c', skinShade: '#e0a888',
    },
  },
  // Their motorbike: a lime-green Benelli 180S like the one in the photo, built at 1:1 from its spec sheet
  // (src/motorbike.js, src/ride.js). He rides, she sits behind him. It stands in the pit of its own track, east of
  // the garden (src/moto-track.js), and is ridden only there.
  motorbike: {
    model: 'Benelli 180S',
    color: '#bfd62a',
    track: true,
  },
  // The mouse turns the view as it moves, no button held: one click on the scene captures it, Esc lets it go.
  mouseLook: true,
  // No present in this house: the fairy does not come back with a box when she walks out of the castle, and
  // there is no necklace (src/main.js reads this next to house.present).
  present: false,
  // On a phone: the joystick under the left thumb, the right thumb drags the view round.
  stickLeft: true,

  // The same two in the 2-D rescue game: his red jacket, jeans and beard; her highlighted hair.
  rescueLook: {
    tunic: '#c8262f', cape: '#2a2a30', legs: '#34506f', boyHair: '#1d1613', beard: '#241a16',
    herHair: '#8a6a50', herHairLine: '#dcc59d',
  },
};

export const defaults = {
  // `toName` carries the possessive mim («نازنینم»): every line that speaks to her uses it.
  // A joint line (the postcard's «دانیال & …») uses `toNameJoint`.
  fromName: 'دانیال',
  toName: 'نازنینم',
  toNameJoint: 'نازنین',
  dedication: 'سالگردمون مبارک نازنینم؛ تک‌تک لحظه‌های کنار تو بودن، ارزش قاب گرفتن دارن.',
  anniversaryMsg: 'سالگردمون مبارک عزیزترینم! از روزی که اومدی، همه‌چیز قشنگ‌تر شده ❤️✨',
  avatarColor: '#ff758f',
};

export const letterParagraphs = [
  'سلام نازنینم، مهربون‌ترین دختر دنیا،',
  'از روزی که اومدی توی زندگیم، همه‌چیز یه رنگ و بوی دیگه گرفت. هر قابی که توی این خونه می‌بینی، یه تیکه از قشنگ‌ترین لحظه‌هاییه که کنار هم ساختیم.',
  'از خنده‌های بی‌هوامون گرفته تا آرامشی که فقط کنار تو پیدا می‌کنم، همه‌شون باارزش‌ترین گنجینه‌ی زندگی منن.',
  'سالگردمون مبارک نازنینم؛ قول میدم هر روز بیشتر از دیروز دوستت داشته باشم و همیشه کنارت باشم. ❤️',
];

export const memoryImage = (filename) => assetUrl(`NAZI/memories/${filename}`);

// Near the end of the hall (z < zoneZ, a few metres before the letter) the house is "hacked" (src/surprise.js),
// goes black, and the boys' apology fills the screen. She has to forgive them to walk on. Once a visit, the
// first time she gets there. It is not a hall frame, so nothing gives it away.
edition.surprise = {
  image: memoryImage('surprise.jpg'),
  zoneZ: -31,
  kicker: 'سیستم هک شد… یه پیام فوری داری 📡',
  title: 'نازنین، غلط کردیم! 🙏',
  alt: 'دوازده تا دانیال با تابلوی «نازنین غلط کردیم لطفا مارو ببخش»',
  ok: 'باشه، بخشیدمتون 🫠',
  no: 'نمی‌بخشم 😤',
  after: 'آشتی کردیم ❤️ حالا برو سراغ نامه‌ت…',
  // the emoji are pictures (src/surprise.js, EMOJI), so they show on phones whose font has no 🫠
  emojiBase: assetUrl('NAZI/emoji/'),
};

// Joli and Boomer: Nazanin's two cockatiels, who have died. The first time she walks in through the castle's front
// door (every visit), the hall goes dark, the two of them come back as spirits, circle her, light up and are alive
// again -- "come down from the sky to visit" -- and then stay with her for the rest of the visit: beside her head,
// round the house, on the bike, and on the garden bench she can feed them. src/birds.js has the film and the birds; the look is from her description:
//   Joli   -- grey (a "normal grey" cockatiel): yellow face, orange cheeks, white bars on the wings
//   Boomer -- white (a lutino): cream-white with a yellow face and crest, orange cheeks, red eyes
edition.birds = {
  joli: {
    name: 'جولی',
    color: '#c4c6cc', // the colour of her name in the subtitles
    look: {
      body: '#8d8e94', belly: '#a3a4a9', wing: '#717278', patch: '#f4f2ec', tail: '#4f5055',
      face: '#f5d54c', cheek: '#f08b2e', crest: '#d8cd8e', crestTip: '#8d8e94',
      beak: '#a7a3a0', eye: '#120d0c', feet: '#c9a69f',
    },
  },
  boomer: {
    name: 'بومر',
    color: '#ffe48a',
    look: {
      body: '#fbf7ea', belly: '#fffdf4', wing: '#f6eed2', patch: '#fff8dc', tail: '#f1e5b4',
      face: '#f8dc55', cheek: '#f28a2e', crest: '#f6e27a', crestTip: '#f8dc55',
      beak: '#ead0b0', eye: '#7c1322', feet: '#f0c4b8',
    },
  },
  // The film says very little: their names, and why they are here. No whispers, no subtitles.
  whispers: [],
  title: 'جولی و بومر',
  subtitle: 'از آسمون اومدن که بهمون سر بزنن 🪶',
  lines: [],
  // afterwards, now and then, in a bubble over whoever is talking
  chatter: [
    { who: 'joli', text: 'سرمو بخارون… لطفاً؟ 🥺' },
    { who: 'boomer', text: 'من خوشگل‌ترم، ولی به جولی نگو 🤫' },
    { who: 'joli', text: 'یادته رو شونه‌ت خوابم می‌برد؟' },
    { who: 'boomer', text: 'فیو فیووو 🎶 این آهنگ مخصوص توئه' },
    { who: 'joli', text: 'دانیال رو تأیید می‌کنیم. فعلاً. 🧐' },
    { who: 'boomer', text: 'تخمه نداری؟ هیچی؟ 🌻' },
    { who: 'joli', text: 'ما همیشه پیشتیم، حتی وقتی نمی‌بینیمون 💛' },
    { who: 'boomer', text: 'کاکلم چطوره؟ مرتبه؟ 💅' },
    { who: 'joli', text: 'چقدر دلمون برات تنگ شده بود… 🥹' },
    { who: 'boomer', text: 'هنوزم صبحا زودتر از همه بیدار میشم، فقط بدون 😏' },
  ],
  // once each, when it happens
  moments: {
    cats: [{ who: 'boomer', text: 'اون دوتا گربه رو از ما دور نگه دار! 😳' }, { who: 'joli', text: 'میشا داره نگامون می‌کنه… 👀' }],
    room: [{ who: 'joli', text: 'وای چقدر خوشگل افتادی تو این عکسا 😍' }],
    forgiven: [{ who: 'boomer', text: 'ما از اول می‌دونستیم می‌بخشیشون 😏' }],
    ride: [{ who: 'boomer', text: 'یواش‌تر! پرامون ریخت! 😳' }, { who: 'joli', text: 'ما خودمون بال داریم‌ها، ولی باشه 😅' }],
    // the first time she sits on the bench with them
    bench: [{ who: 'boomer', text: 'گشنمونه… دون داری؟ 🥺' }],
    // the first time she walks into a photo with them (edition.trips)
    trip: [{ who: 'boomer', text: 'وای! اینجا رو یادمه! 😍' }, { who: 'joli', text: 'چه هوای خوبیه اینجا… 🪶' }],
  },
  // On the garden bench she can feed them: a button (or F) throws a handful of seeds on the ground in front of the
  // bench, they land, fold their wings and peck them up one by one, and say thank you (src/birds.js, feed).
  feed: {
    button: 'دون بده 🌻',
    thanks: [
      { who: 'joli', text: 'مرسی نازنینم! خیلی چسبید 🌻' },
      { who: 'boomer', text: 'هنوزم بهترین تخمه‌ها رو تو میدی 😍' },
      { who: 'joli', text: 'دقیقاً مثل قدیما… 💛' },
      { who: 'boomer', text: 'یه مشت دیگه؟ فقط یکی! 🥺' },
    ],
  },
  // After she has read the letter they say goodbye -- circle her twice and go back up, as light, into the vault
  // (src/birds.js, FAREWELL). Two words, no more. The next time she walks in through the front door they come back.
  farewell: {
    lines: [
      { who: 'boomer', text: 'دیگه باید برگردیم… 🥹' },
      { who: 'joli', text: 'همیشه مواظبتیم نازنینم 💛' },
    ],
    back: { who: 'joli', text: 'برگشتیم! 🪶' },
  },
  skip: 'رد کردن',
};

// Seven of the hall's frames are doors (src/memory-trips.js): she walks up to one and steps into the photo --
// the place it was taken, built round the two of them, in the pose of the picture -- walks about, and comes back
// through a golden frame. Keyed by the memory's id; `world` is which place (src/memory-worlds.js). Danial says two
// lines in each: one as the photo comes alive, one a little later.
edition.trips = {
  hint: 'بعضی قاب‌ها در دارن… ✨ برو جلوی اونایی که گرد طلایی دورشونه و قدم بذار توشون',
  walk: 'هر جا دلت خواست قدم بزن 👣 برای برگشتن، از توی قاب طلایی رد شو',
  enter: 'رفتن توی خاطره ✨',
  viewer: 'رفتن توی این خاطره ✨',
  back: 'برگشت به راهرو ↩',
  sit: 'کنار هم بشینیم',
  stand: 'بلند شدن',
  kicker: 'یه خاطره',
  // the lines are subtitles at the foot of the screen: Danial's (plain strings; `{ who: 'her', text }` would be Nazanin's)
  who: 'دانیال',
  whoHer: 'نازنین',
  skip: 'رد کردن',
  count: '{n} از {total} خاطره‌ی جادویی رو رفتی ✨',
  allDone: 'همه‌ی خاطره‌های جادویی رو رفتی 💛 هر وقت دلت خواست، برگرد',
  places: {
    'mountain-hug': {
      world: 'mountain',
      title: 'بالای کوه',
      lines: ['یادته نازنینم؟ یه دنیا برف و کوه جلومون بود…', 'من از اون روز فقط گرمای بغل تو رو یادمه 🤍'],
      // what they wore in the photo (src/outfits.js): his red down jacket, her long beige parka with its fur hood
      outfit: {
        her: { top: '#a8927a', coat: { color: '#a8927a', length: 0.66 }, collar: { color: '#cbb89e', fur: true }, zip: '#7d6a55', trousers: '#3d5a86', shoes: '#141212' },
        him: { top: '#d81e23', quilt: '#c4161c', collar: '#d81e23', cuffs: '#16161a', zip: '#9e1015', trousers: '#1f2230', shoes: '#151515' },
      },
    },
    fog: {
      world: 'fog',
      title: 'توی مه',
      lines: ['اون روز هوا اون‌قدر مه بود که جاده پیدا نبود…', 'خنده‌ی تو بود که همه‌جا رو روشن کرده بود ☁️💛'],
      // his grey zip jacket washed pale at the hem, green zip, white hood lining; her black jacket
      outfit: {
        her: { top: '#1c1c1f', hem: true, collar: { color: '#1c1c1f' }, zip: '#2c2c30', trousers: '#18181b', shoes: '#141414' },
        him: { top: '#3a3d42', gradient: ['#33363b', '#a9adb2'], hood: '#efeae0', zip: '#1f9a4a', cuffs: '#1f9a4a', trousers: '#4d6f9c', shoes: '#e8e4dc' },
      },
    },
    'spring-kiss': {
      world: 'spring',
      title: 'بوسه‌ی بهاری',
      lines: ['آفتاب بود و سبزه و تو…', 'بهار اون روز با تو کامل شد 🌿'],
      // his blue T-shirt with the white print; her grey vest with the cream fleece lining and the green edge
      outfit: {
        her: { top: '#4a4c50', sleeves: '#2a2a2e', hem: true, collar: { color: '#efe6d2', fur: true }, trim: '#1f8a4c', trousers: '#2a2c33', shoes: '#ece6da' },
        him: { top: '#2f7fd6', short: true, print: '#f3f6fb', trousers: '#2e3b55', shoes: '#efeae2' },
      },
    },
    'autumn-park': {
      world: 'autumn',
      title: 'پاییزِ ما',
      lines: ['یادته؟ برگ‌ها زیر پامون خش‌خش می‌کردن…', 'من اون روز فقط صدای خنده‌ی تو رو می‌شنیدم 🍂'],
      // his black denim jacket over a black turtleneck; her grey denim jacket, the long black scarf, dark jeans
      outfit: {
        her: { top: '#5a5f66', hem: true, zip: '#33363b', scarf: { a: '#151515', b: '#1f1f21' }, trousers: '#2b3341', shoes: '#1a1a1a' },
        him: { top: '#1f1f22', collar: '#141416', zip: '#2c2c30', trousers: '#1b1b1e', shoes: '#121212' },
      },
    },
    'mountain-wind': {
      world: 'ridge',
      title: 'باد و خنده',
      lines: ['باد اون بالا موهات رو با خودش می‌برد…', 'تو هی می‌خندیدی و دل منو با خودت می‌بردی 🌬️💛'],
      // her beige parka open over the navy sweater, its soft pink lining; his red down jacket with the hood
      outfit: {
        her: { top: '#1f2944', sleeves: '#b5a184', coat: { color: '#b5a184', length: 0.62 }, collar: { color: '#e6d3c8', fur: true }, zip: '#1f2944', trousers: '#4a6488', shoes: '#e8e4dc' },
        him: { top: '#d81e23', quilt: '#c4161c', hood: '#c4161c', cuffs: '#b5141a', zip: '#9e1015', trousers: '#283247', shoes: '#151515' },
      },
    },
    'long-road': {
      world: 'plain',
      title: 'جاده‌ی بی‌انتها',
      lines: ['این جاده تا ته دنیا می‌رفت…', 'هر جا که بره، من فقط کنار تو می‌خوام برم 🛣️🤍'],
      // his black leather jacket and faded jeans; her short black jacket, the white collar over a navy sweater
      outfit: {
        her: { top: '#1d2442', sleeves: '#141416', coat: { color: '#141416', length: 0.3 }, collar: { color: '#f3f3f1' }, zip: '#141416', trousers: '#121214', shoes: '#141414' },
        him: { top: '#1c1c1e', leather: true, collar: '#18181a', zip: '#9a9a9a', cuffs: '#141414', trousers: '#44566e', shoes: '#2a2420' },
      },
    },
    'moon-street': {
      world: 'street',
      title: 'ماه هم بود',
      lines: ['اون شب ماه توی آسمون بود…', 'ماهِ من اما همین‌جا کنارم وایساده بود 🌙'],
      // his white linen shirt, open at the collar; her dark brown top and the black-and-white scarf
      outfit: {
        her: { top: '#4a3226', scarf: { a: '#1a1a1a', b: '#ece6dc' }, trousers: '#1e1e22', shoes: '#f0ece6' },
        him: { top: '#eeebe2', open: true, zip: '#d9d4c7', trousers: '#3b3a38', shoes: '#1c1b1a' },
      },
    },
  },
  // The wish lantern on the long road (src/wish-lantern.js): a crate of paper lanterns at the roadside. She writes
  // a wish (it stays on her phone), they let one go, the day turns to sunset, and it becomes a star -- in the
  // heart window at the end of the hall too, from then on. `spot` is in the place's coordinates (src/memory-worlds.js, the plain).
  lantern: {
    world: 'plain',
    // right beside them at the road's edge, in front of the camera once the photo comes alive: near enough that
    // «فانوس آرزو هوا کنیم» is offered the moment they arrive
    spot: { x: 1.45, z: -1.55, turn: -0.4 },
    storageKey: 'nazanin-house-v1:wishes',
    label: 'فانوس آرزو هوا کنیم 🏮',
    hint: 'کنار جاده، پیش پامون یه جعبه فانوس هست 🏮 بیا یه آرزو کنیم',
    title: 'فانوس آرزو 🏮',
    note: 'آرزوت رو بنویس، یا فقط توی دلت بگو. نوشته‌ت فقط توی گوشی خودت می‌مونه 🤍',
    placeholder: 'آرزوم اینه که…',
    release: 'هوا کن 🏮',
    cancel: 'بعداً',
    lines: ['آرزوت رو سپردیم به آسمون نازنینم…', 'هر چی که باشه، تا آخرش کنارتم که برآورده بشه ✨'],
    done: 'یه ستاره‌ی تازه روشن شد ✨ از این به بعد توی پنجره‌ی قلبیِ ته تالار می‌درخشه',
  },
};

const frame = (name, color, glow) => ({ name, color, glow });
const memory = (id, title, caption, chapter, file, metal) => ({
  id, title, caption, chapter, image: memoryImage(file), frame: metal,
});

// Eighteen hall frames and nine room frames: the original walk and room geometry are unchanged.
// The hall is their own photos, in story order (see tools/nazi-media/prepare_nazi.py for which is which).
export const memories = [
  memory('sunflowers', 'آفتابگردون‌ها', 'یه بغل آفتابگردون، برای کسی که خودش آفتابه.', 'گل', 'memory-01.jpg', frame('رزگلد', '#d88a8a', '#ffb7c0')),
  memory('autumn-park', 'پاییزِ ما', 'برگ‌ها زرد بودن و من فقط تو رو می‌دیدم.', 'پاییز', 'memory-02.webp', frame('طلای گرم', '#c9a25b', '#ffe9b0')),
  memory('mountain-hug', 'بالای کوه', 'یه دنیا برف و کوه جلومون بود؛ بغل تو گرم‌تر از همه‌ش.', 'کوه', 'memory-03.jpg', frame('نقره', '#b8c2d4', '#e3ecff')),
  memory('mountain-wind', 'باد و خنده', 'باد موهات رو می‌برد و خنده‌ت دل منو.', 'کوه', 'memory-04.webp', frame('فیروزه', '#5fb9d6', '#b8efff')),
  memory('fog', 'توی مه', 'هوا مه‌آلود بود؛ خنده‌ی تو همه‌جا رو روشن کرده بود.', 'جاده', 'memory-05.webp', frame('یشم', '#2c6e5a', '#9fe6c8')),
  memory('long-road', 'جاده‌ی بی‌انتها', 'هر جاده‌ای که باشه، فقط کنار تو.', 'سفر', 'memory-06.webp', frame('لاجورد', '#2d4f8a', '#9ec7ff')),
  memory('motorbike', 'موتورسواری', 'یه بوس قبل از رفتن، که راه قشنگ‌تر بشه.', 'ماجراجویی', 'memory-07.webp', frame('برنز', '#73573c', '#ffc78a')),
  memory('billiards', 'بیلیارد', 'من شوت می‌زنم، ولی برنده همیشه تویی.', 'بازی', 'memory-08.webp', frame('مخمل یاقوتی', '#7e1522', '#ff6b7a')),
  memory('tilted-mirror', 'آینه‌ی کج', 'آینه کج بود؛ ولی ما درست کنار هم بودیم.', 'آینه', 'memory-09.webp', frame('طلایی', '#d4af37', '#ffe27a')),
  memory('night-walk', 'شب‌گردی', 'شب‌های شهر، با کاپشن‌های مشکی و دلای روشن.', 'شب', 'memory-10.jpg', frame('مس شب‌تاب', '#8a5a3c', '#ffc78a')),
  memory('elevator', 'توی آسانسور', 'چند ثانیه‌ی کوتاه، که یه عمر یادم می‌مونه.', 'آینه', 'memory-11.webp', frame('مروارید', '#e6e9ee', '#cfe4ff')),
  memory('corridor-mirror', 'قابِ آینه', 'هر عکسی که تو توش باشی، عکس قشنگیه.', 'آینه', 'memory-12.webp', frame('چوب گردو', '#6b4c30', '#ffd9a0')),
  memory('red-light', 'نور قرمز', 'یه شب معمولی که با تو خاص شد.', 'شب', 'memory-13.webp', frame('کوارتز صورتی', '#d699a4', '#ffc2d1')),
  memory('spring-kiss', 'بوسه‌ی بهاری', 'آفتاب، سبزه، و تو؛ بهار کامل بود.', 'بهار', 'memory-14.jpg', frame('زمرد و مس', '#1f4738', '#ffb27a')),
  memory('autumn-kiss', 'بوسه‌ی پاییزی', 'نزدیک‌تر از این نمیشه.', 'پاییز', 'memory-15.jpg', frame('ابریشم یاسی', '#8e6fb0', '#d9c2ff')),
  memory('by-the-fence', 'سر به سر', 'سرمو که رو شونه‌ت می‌ذارم، دنیا آروم میشه.', 'آرامش', 'memory-16.jpg', frame('عاج صدفی', '#e8dccb', '#fff3e0')),
  memory('moon-street', 'ماه هم بود', 'توی آسمون ماه بود؛ ولی ماهِ من کنارم بود.', 'شهر', 'memory-17.jpg', frame('کاج و طلا', '#2f5e4a', '#ffe27a')),
  memory('wanted', 'تحت تعقیب', 'تحت تعقیب برای دزدیدن دلم؛ جایزه: یه عمر کنار هم.', 'خیابون', 'memory-18.jpg', frame('طلای جشن', '#e6b931', '#fff085')),
];

// Her room: nine portraits of Nazanin, cropped from the couple photos.
export const soloMemories = [
  memory('nz-smile', 'لبخندت', 'دنیام با همین لبخند روشن میشه.', 'لبخند', 'solo-01.jpg', frame('طلای وانیلی', '#c9a25b', '#ffe9b0')),
  memory('nz-eyes', 'نگاهت', 'یه نگاه کافیه که همه‌چی یادم بره.', 'نگاه', 'solo-02.jpg', frame('مرمر صورتی', '#d9b9a3', '#ffe0cc')),
  memory('nz-fence', 'نازنینم', 'قشنگ‌ترین دختر دنیا.', 'پرتره', 'solo-03.jpg', frame('یاقوت', '#8a1d2f', '#ff7a8f')),
  memory('nz-street', 'آفتاب من', 'هرجا باشی، هوا خوبه.', 'آفتاب', 'solo-04.jpg', frame('فیروزه', '#5fb9d6', '#b8efff')),
  memory('nz-spring', 'بهارِ من', 'تو که باشی، همیشه بهاره.', 'بهار', 'solo-05.jpg', frame('یشم', '#2c6e5a', '#9fe6c8')),
  memory('nz-laugh', 'خنده‌ی بلند', 'قشنگ‌ترین صدای دنیا، خنده‌ی توئه.', 'خنده', 'solo-06.webp', frame('نقره ماه', '#b8c2d4', '#e3ecff')),
  memory('nz-wind', 'دختر باد', 'عینک آفتابی، موهای رقصون، یه دنیا انرژی.', 'کوه', 'solo-07.jpg', frame('یاسی', '#8e6fb0', '#d9c2ff')),
  memory('nz-blonde', 'دلبر', 'چطور میشه این‌قدر قشنگ بود؟', 'دلبری', 'solo-08.webp', frame('طلای قرمز', '#b33a3a', '#ffb0a0')),
  memory('nz-billiards', 'برنده‌ی همیشگی', 'بازی رو هم که نبری، دل منو بردی.', 'بازی', 'solo-09.webp', frame('عاج', '#e8dccb', '#fff3e0')),
];

// The room's screen: a silent slow-zoom slideshow of their photos (tools/nazi-media/prepare_nazi.py).
export const soloVideo = {
  src: memoryImage('video.mp4'),
  poster: memoryImage('video-poster.jpg'),
};
export const allMemories = [...memories, ...soloMemories];
