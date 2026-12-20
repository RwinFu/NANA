// A private birthday edition for Fatemeh and Mahshid; its memories stay in this edition.
import { assetUrl } from './nocturnal-guest.js';

const birthdayTownGreeting = (date = new Date()) => {
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `ساعتِ شهر ${time} است؛ گشت‌وگذار در شهر هم بخشی از جشنِ تولدِ فاطمه و مهشید است ✨`;
};

export const edition = {
  id: 'nocturnal-think', brand: 'شبِ آرزوها', storageKey: 'fatemeh-mahshid-birthday-v2',
  hudSubtitle: 'جشن تولد فاطمه و مهشید',
  songUrl: 'the_neighbourhood_sweater_weather 128.mp3', music: { bpm: 76 }, fairyLines: ['تولدتـون مبارک، فاطمه و مهشید!', 'آرزوهای قشنگتون توی این قلعه جا دارن ✨'],
  finaleTitle: 'فاطمه و مهشید، تولدتون مبارک!', postcardSubtitle: 'یادگاریِ جشن تولد · فاطمه و مهشید', postcardFile: 'birthday-card.png',
  postcardNames: 'فاطمه و مهشید', letterGreeting: 'فاطمه و مهشید عزیزم...',
  letterSignPrefix: 'ساخته شده با عشق؛', letterAuthor: 'ماهان', envelopeTheme: 'moonlit-birthday', townGreeting: birthdayTownGreeting,
  interactionCopy: {
    bench: 'یه مکثِ دوستانه زیر نورهای باغ ✨',
    holdLabel: 'دست بگیر',
    holdReleaseLabel: 'رها کن',
    holdOn: 'دستِ هم را گرفتید؛ حالا می‌تونید کنار هم بگردید ✨',
    holdOff: 'دست‌ها آزاد؛ گشت‌وگذار ادامه داره ✨',
    danceLabel: 'رقص دوستانه',
    danceActivePrefix: 'رقص: ',
    danceStartLead: 'یه رقص دوستانه',
    danceStartSuffix: ' شروع شد ✨',
    danceOff: 'رقص تموم شد؛ جشن ادامه داره ✨',
  },
  danceNames: ['گام‌های رفاقتی', 'چرخش دوستانه', 'دست‌ها بالا'],
  lantern: {
    storageKey: 'fatemeh-mahshid-birthday-v2:wishes',
    label: 'با هم فانوس آرزو هوا کنیم 🏮',
    hint: 'کنار فواره، روی میدانچه یه جعبه فانوس هست؛ با هم یه آرزو کنیم 🏮',
    title: 'فانوس آرزوهای تولد 🏮',
    placeholder: 'یه چیزی که دلتون می‌خواد تا تولد بعدی اتفاق بیفته…',
    release: 'آرزومون رو هوا کنیم 🏮',
    cancel: 'بعداً',
    who: 'فاطمه و مهشید',
    lines: [
      'فاطمه، مهشید، با سه ولش کنین… یه، دو، سه!',
      'اینم برای همه‌ی عکسایی که هنوز با هم نگرفتین.',
    ],
    done: 'کاش سال بعد، همین‌جا، یادتون بیاد امشب چی خواستین.',
  },
  giftCopy: {
    lines: {
      arrive: null,
      present: 'پری با یک هدیه‌ی کوچک برای جشن برگشته…',
      lift: null,
      circle: null,
      settle: 'این یادگاری برای جشن تولدِ فاطمه و مهشیده.',
      glow: 'تولدتـون مبارک؛ برقِ این یادگاری مالِ امشبِ شماست ✨',
    },
    after: 'هر بار این یادگاری برق می‌زنه، شبِ تولد و رفاقت قشنگتون رو به یاد میاره ✨',
  },
  flowerShopCopy: {
    sign: 'گل‌های جشن',
    empty: 'گل‌های جشن تموم شد؛ همین چندتا برای قاب‌های امشب کافیه 🌷',
    buy: [
      'یک گلِ خوش‌رنگ برای جشنِ فاطمه و مهشید 🌹',
      'یه گلِ دیگه برای قاب‌های تولد 🌹',
      'دسته‌گل داره به جشن رنگ می‌ده 🌹',
      'یکی دیگه برای یک آرزوی قشنگ 🌹',
      'پنج گل، پنج لبخند برای دو دوست 🌹',
    ],
  },
  present: false, stickLeft: true, mouseLook: true, keepPair: true,
  gameFaces: { her: assetUrl('models/fatemeh-card.jpg'), him: assetUrl('models/mahshid-card.jpg') },
  personImages: { her: assetUrl('memories/fatemeh.jpg'), him: assetUrl('memories/mahshid.jpg') },
  rezaImage: assetUrl('memories/reza.png'), exchangeLogo: assetUrl('memories/tabdeal-logo.png'),
  // The house has one white cat, برفی. The rescue-game entries below are kept only because the rescue module reads them.
  houseCats: ['barfi', 'ani'],
  cats: {
    barfi: { name: 'برفی', image: 'cats/barfi.svg' },
    ani: { name: 'پشمک', image: 'cats/cat-cream.svg' },
    pastil: { name: 'شب‌تاب', image: 'cats/cat-moon.svg' },
  },
  rescueLook: { tunic: '#17161b', cape: '#29272e', legs: '#101014', boyHair: '#241a18', beard: null, herHair: '#30231f', herHairLine: '#92766a' },
  motorbike: {
    model: 'Kawasaki Ninja',
    style: 'ninja',
    color: '#42e500',
    track: true,
  },
  characterPalette: {
    skin: '#e7bba6', skinShade: '#c8917c', skinBlush: '#e9919c', hair: '#38251f', hairSheen: '#614334', hairStreak: '#b79a7c',
    dress: '#aa5575', dressDeep: '#773751', dressLight: '#d58ba6', petticoat: '#f5dce7', lace: '#fff2f5', sash: '#eeb8cb',
    gold: '#edc77d', pearl: '#fffaf2', shoe: '#30222b', lip: '#bb687c', coat: '#773d5c', coatLight: '#a66380',
    vest: '#583349', trousers: '#452a3a', shirt: '#f6e8ee', belt: '#503142', boyHair: '#211917', boyHairLight: '#48312d',
    boyShoe: '#241e25', bowTie: '#8c4968', guestHair: '#0b090e',
  },
  likeness: {
    her: { hairRoot: '#09080c', hairMid: '#101014', hairEnds: '#1b171d', highlight: '#3b343e', sheen: '#77707a', part: 0.005, length: 0.72, brow: '#171419', iris: '#251c24', lip: '#08070a', skinShade: '#c7a39d', lid: '#33262e', eyeliner: '#08070b', gothic: true, glasses: true, mole: [0.03,-0.04], earring: '#c7b8b2', scale: 0.78 },
    // Mahshid is also modelled as a feminine character in this edition; this natural look follows her selected close-up portrait.
    him: { hair: '#211917', hairRoot: '#171415', hairMid: '#28201e', hairEnds: '#3b302d', highlight: '#79665e', sheen: '#6f5951', part: 0.012, length: 0.62, brow: '#2c211e', iris: '#241815', lip: '#a3555b', skinShade: '#a87564', lid: '#80615a', eyeliner: '#3c2b28', natural: true, feminine: true },
  },
};
export const defaults = {
  fromName: 'یه دوست', toName: 'فاطمه و مهشید', toNameJoint: 'فاطمه و مهشید',
  dedication: 'فاطمه و مهشید، تولدتون مبارک! امیدوارم این خونه‌ی کوچیک لبخند به لبتون بیاره.',
  anniversaryMsg: 'تولدتون مبارک، فاطمه و مهشید! امیدوارم سال تازه پر از خنده، تجربه‌های تازه و روزهای روشن باشه ✨', avatarColor: '#b86a8b',
};
export const letterParagraphs = [
  'این قلعه رو به همراه تک تک احساساتم برای تولدتون ساختم :)',
  'امیدوارم قدم‌زدن بین قاب‌ها و گشت‌وگذار توی باغ، یه خاطره‌ی شیرین براتون بسازه.',
  'راستشو بخوام بگم نمیدونم ایده‌ش از کجا شروع شد ولی دوست داشتم چیزی رو خلق کنم که همیشه تو ذهنتون بمونه و براتون لحظات قشنگی رقم بزنه...',
  'تولدتون مبارک.',
  'امیدوارم که همیشه بخندید و حالتون خوش باشه و امسال اتفاق‌های خوبی توی زندگی‌تون داشته باشید.',
];
const asset = (file) => assetUrl(`memories/${file}`);
export const memoryImage = (file) => asset(file);
const frame = (name,color,glow)=>({name,color,glow});
const memory = (id,title,caption,chapter,file,color,glow,crop=null)=>({id,title,caption,chapter,image:asset(file),...(crop ? {crop} : {}),frame:frame('شب‌تاب',color,glow)});
export const memories = [
  memory('birthday-together','خاطره‌ی گل‌ها','یک دسته‌گل، دو دوست و لحظه‌ای که شایسته‌ی ماندن در قاب است.','دوستی','friends-sunflowers.jpg','#b78654','#ffe0a3'),
  memory('birthday-wish','آینه‌ی خاطره‌ها','یک سلفیِ آینه‌ای از روزی معمولی که با رفاقت خاص شد.','رفاقت','friends-mirror.jpg','#597b76','#a4e4d6'),
  memory('friends-in-plaid','یه عکسِ شیطون','یک سلفیِ نزدیک و یک لحظه‌ی بامزه کنار هم.','رفاقت','friends-plaid-selfie.jpg','#785c97','#cbb2ff'),
  memory('shoulder-to-shoulder','کنارِ هم','یک قاب آرام از وقتی که کنار هم بودن کافی است.','رفاقت','friends-white-sweater.jpg','#8c5b81','#e4a8d3'),
  memory('friends-art','یک خاطره‌ی خودمانی','یک قاب صمیمی از گشت‌وگذار و شیطنت‌های دونفره.','رفاقت','friends-art.jpg','#826b58','#e8c99e'),
  memory('friends-clay','قابِ دست‌ساز','یک آینه‌ی کوچک که خاطره‌ی دونفره‌ای را نگه داشته.','یادگاری','friends-clay.jpg','#927957','#f0d7aa'),
  memory('friends-cowboy','رفیق‌های ماجراجو','یک عکس خودمانی با حال‌وهوای غرب وحشی و کلی لبخند.','ماجراجویی','friends-cowboy.jpg','#68705f','#c8d3ad'),
  memory('friends-eyes','از نگاهِ هم','گاهی یک نگاه، خودش تمامِ قصه‌ی رفاقت است.','نگاه','friends-eyes.jpg','#7b6c66','#d9c7bc',{x:0,y:410,w:1079,h:300}),
  memory('friends-gilt','آینه‌ی طلایی','یک سلفی در قاب آینه‌ای که خودش هم بخشی از خاطره شد.','رفاقت','friends-gilt.jpg','#9a7448','#efd39a'),
  memory('friends-glasses','شیطنتِ دوست‌داشتنی','یک لحظه‌ی بامزه و لبخندی که از قاب بیرون می‌زند.','شیطنت','friends-glasses.jpg','#75658b','#cbb9ef'),
  memory('friends-pixel','حالتِ پیکسلی','یک قاب تاریک و بامزه با عینک‌های پیکسلی.','شیطنت','friends-pixel.jpg','#647889','#b9d5eb'),
  memory('friends-roses','رزهای رفاقت','گل‌های سفید و یک لحظه‌ی آرام کنار هم.','دوستی','friends-roses.jpg','#8a6575','#e9c2d0'),
  memory('friends-shoes','قدم‌به‌قدم','یک جزئیات کوچک از قدم‌هایی که کنار هم برداشته‌اید.','خاطره','friends-shoes.jpg','#766252','#d4b895'),
  memory('friends-swing','لحظه‌ی تاب','یک خاطره از روزی ساده که با هم بودن قشنگش کرده.','رفاقت','friends-swing.jpg','#65747c','#c2d9e2'),
];
export const soloMemories = [
  memory('portrait-fatemeh','بال‌های سیاه','قاب اتاق فاطمه','عکس','fatemeh-wings.webp','#b16e7a','#f4b8c4'),
  memory('portrait-mahshid','فیلم و کاست','قاب اتاق مهشید','عکس','mahshid-film.webp','#8470a7','#d6c6ff'),
];
export const allMemories = [...memories, ...soloMemories];
export const soloVideo = { src: '', poster: asset('fatemeh.jpg') };
export const cats = [];
