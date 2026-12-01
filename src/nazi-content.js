// NAZANIN — a personal edition: from Danial to Nazanin, for their anniversary.
// Served at https://rwinfu.github.io/NANA/NAZI/ (and /NAZI/guest/ for friends).
// This module replaces memories.js at build time (vite.nazi.config.js), so neither the original
// personal content nor the sale edition's text enters this build.
//
// Photos: nazi-public/NAZI/memories/ — memory-01..18.jpg (hall), solo-01..09.jpg (her room),
// video.mp4 + video-poster.jpg (the room's screen). Replace a file with the same name to change a frame.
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
  // The two 3D characters. Tuned to the couple's photos: her skin/hair, his hair, and their clothes.
  // (Until the photos are in, these are neutral defaults.)
  characterPalette: {
    skin: '#eec3a0', skinShade: '#cf9b77', skinBlush: '#eda3a5',
    hair: '#3b2620', hairSheen: '#6a4434',
    dress: '#e06f8e', dressDeep: '#ad4766', dressLight: '#f3a9bc',
    petticoat: '#ffe8ee', lace: '#fff8f4', sash: '#ffc6d2',
    gold: '#edc77d', pearl: '#fffaf2', shoe: '#4f3243', lip: '#c55b74',
    coat: '#2f3f5e', coatLight: '#4b5f86', vest: '#24324c', trousers: '#262d3d',
    shirt: '#fbf7ef', belt: '#6e4a33', boyHair: '#231916', boyHairLight: '#4a3630',
    boyShoe: '#211f27', bowTie: '#d97f93',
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

const frame = (name, color, glow) => ({ name, color, glow });
const memory = (id, title, caption, chapter, file, metal) => ({
  id, title, caption, chapter, image: memoryImage(file), frame: metal,
});

// Eighteen hall frames and nine room frames: the original walk and room geometry are unchanged.
// Titles are written to fit any photo; they get personal once the real photos are in place.
export const memories = [
  memory('nz-01', 'شروع قصه‌مون', 'از همون اول معلوم بود این یکی فرق داره.', 'شروع', 'memory-01.jpg', frame('رزگلد', '#d88a8a', '#ffb7c0')),
  memory('nz-02', 'من و تو', 'یه قاب، دو تا لبخند، یه دنیا حرف.', 'آشنایی', 'memory-02.jpg', frame('طلایی', '#d4af37', '#ffe27a')),
  memory('nz-03', 'سورپرایز', 'قشنگ‌ترین هدیه، دیدنِ خنده‌ی توئه.', 'هدیه', 'memory-03.jpg', frame('چوب گردو', '#6b4c30', '#ffd9a0')),
  memory('nz-04', 'گل برای گلم', 'یه گل، برای قشنگ‌ترین گلِ دنیا.', 'گل', 'memory-04.jpg', frame('مخمل یاقوتی', '#7e1522', '#ff6b7a')),
  memory('nz-05', 'روزای معمولی', 'با تو حتی معمولی‌ترین روزا هم خاصن.', 'روزمره', 'memory-05.jpg', frame('بلوط روشن', '#9e7346', '#ffe2b8')),
  memory('nz-06', 'جزئیات', 'من عاشق همین چیزای کوچیکِ توام.', 'جزئیات', 'memory-06.jpg', frame('مروارید', '#e6e9ee', '#cfe4ff')),
  memory('nz-07', 'خنده‌هامون', 'خنده‌ای که از تو شروع میشه و به من می‌رسه.', 'لبخند', 'memory-07.jpg', frame('طلای جشن', '#e6b931', '#fff085')),
  memory('nz-08', 'دست تو دست', 'دستات که تو دستمه، هیچی کم ندارم.', 'کنار هم', 'memory-08.jpg', frame('کوارتز صورتی', '#d699a4', '#ffc2d1')),
  memory('nz-09', 'از نزدیک', 'هرچی نزدیک‌تر، قشنگ‌تر.', 'قاب نزدیک', 'memory-09.jpg', frame('برنز', '#73573c', '#d9c2ff')),
  memory('nz-10', 'یه روز خوب', 'از اون روزایی که دلم می‌خواد تکرار بشه.', 'خاطره', 'memory-10.jpg', frame('زمرد و مس', '#1f4738', '#ffb27a')),
  memory('nz-11', 'یادگاری', 'بعضی لحظه‌ها رو باید قاب گرفت.', 'یادگاری', 'memory-11.jpg', frame('مس شب‌تاب', '#8a5a3c', '#ffc78a')),
  memory('nz-12', 'سیاه و سفید', 'وقتی تو هستی، رنگ لازم نیست.', 'قاب کلاسیک', 'memory-12.jpg', frame('نقره', '#b8c2d4', '#e3ecff')),
  memory('nz-13', 'با هم', 'هرجا باشه، فقط با تو.', 'سفر', 'memory-13.jpg', frame('ابریشم یاسی', '#8e6fb0', '#d9c2ff')),
  memory('nz-14', 'آرامش', 'کنار تو آروم‌ترین آدم دنیام.', 'آرامش', 'memory-14.jpg', frame('عاج صدفی', '#e8dccb', '#fff3e0')),
  memory('nz-15', 'خنده‌ی بی‌هوا', 'هیچ‌کدوممون یادمون نیست شوخی از کجا شروع شد.', 'شادی', 'memory-15.jpg', frame('کاج و طلا', '#2f5e4a', '#ffe27a')),
  memory('nz-16', 'نورِ آخرِ روز', 'خورشید میره؛ گرمای این لحظه می‌مونه.', 'غروب', 'memory-16.jpg', frame('طلای گرم', '#c9a25b', '#ffe9b0')),
  memory('nz-17', 'قول', 'قول میدم همیشه کنارت بمونم.', 'قول', 'memory-17.jpg', frame('چوب روشن', '#a0785a', '#ffd9b0')),
  memory('nz-18', 'تا همیشه', 'این تازه شروع قصه‌ی ماست.', 'قاب آخر', 'memory-18.jpg', frame('لاجورد', '#2d4f8a', '#9ec7ff')),
];

// Her room: nine frames of Nazanin alone.
export const soloMemories = [
  memory('nz-solo-01', 'نازنینم', 'قشنگ‌ترین دختر دنیا.', 'پرتره', 'solo-01.jpg', frame('طلای وانیلی', '#c9a25b', '#ffe9b0')),
  memory('nz-solo-02', 'لبخندت', 'دنیام با همین لبخند روشن میشه.', 'لبخند', 'solo-02.jpg', frame('یشم', '#2c6e5a', '#9fe6c8')),
  memory('nz-solo-03', 'نگاهت', 'یه نگاه کافیه که همه‌چی یادم بره.', 'نگاه', 'solo-03.jpg', frame('مرمر صورتی', '#d9b9a3', '#ffe0cc')),
  memory('nz-solo-04', 'پرنسس من', 'همیشه و همه‌جا.', 'پرنسس', 'solo-04.jpg', frame('یاسی', '#8e6fb0', '#d9c2ff')),
  memory('nz-solo-05', 'دلبر', 'چطور میشه این‌قدر قشنگ بود؟', 'دلبری', 'solo-05.jpg', frame('یاقوت', '#8a1d2f', '#ff7a8f')),
  memory('nz-solo-06', 'آفتاب من', 'هرجا باشی، هوا خوبه.', 'آفتاب', 'solo-06.jpg', frame('فیروزه', '#5fb9d6', '#b8efff')),
  memory('nz-solo-07', 'ماهِ من', 'شبام با تو روشنه.', 'ماه', 'solo-07.jpg', frame('نقره ماه', '#b8c2d4', '#e3ecff')),
  memory('nz-solo-08', 'خودِ خودت', 'همین‌جوری که هستی، کاملی.', 'خودت', 'solo-08.jpg', frame('طلای قرمز', '#b33a3a', '#ffb0a0')),
  memory('nz-solo-09', 'عشقم', 'تموم دلیلِ لبخندای من.', 'عشق', 'solo-09.jpg', frame('عاج', '#e8dccb', '#fff3e0')),
];

// The room's screen. Placeholder until a clip of the two of them is added.
export const soloVideo = {
  src: memoryImage('video.mp4'),
  poster: memoryImage('video-poster.jpg'),
};
export const allMemories = [...memories, ...soloMemories];
