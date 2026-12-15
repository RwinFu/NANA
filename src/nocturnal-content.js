// A private birthday edition for Fatemeh and Mahshid; photos are supplied by Mahan.
import { assetUrl } from './nocturnal-guest.js';

export const edition = {
  id: 'nocturnal-think', brand: 'شبِ آرزوها', storageKey: 'fatemeh-mahshid-birthday-v1',
  songUrl: null, music: { bpm: 76 }, fairyLines: ['تولدت مبارک فاطمه و مهشید', 'شبِ آرزوها برای شماست'],
  finaleTitle: 'تولدتـون مبارک فاطمه و مهشید!', postcardSubtitle: 'فاطمه و مهشید · تولدتون مبارک', postcardFile: 'birthday-card.png',
  present: true, stickLeft: true, mouseLook: true, keepPair: true,
  personImages: { her: assetUrl('memories/fatemeh.jpg'), him: assetUrl('memories/mahshid.jpg') },
  rezaImage: assetUrl('memories/reza.png'), exchangeLogo: assetUrl('memories/tabdeal-logo.png'),
  cats: {
    ani: { name: 'پشمک', image: 'cats/cat-cream.svg' },
    pastil: { name: 'شب‌تاب', image: 'cats/cat-moon.svg' },
  },
  rescueLook: { tunic: '#17161b', cape: '#29272e', legs: '#101014', boyHair: '#241a18', beard: null, herHair: '#30231f', herHairLine: '#92766a' },
  characterPalette: {
    skin: '#e7bba6', skinShade: '#c8917c', skinBlush: '#e9919c', hair: '#38251f', hairSheen: '#614334', hairStreak: '#b79a7c',
    dress: '#aa5575', dressDeep: '#773751', dressLight: '#d58ba6', petticoat: '#f5dce7', lace: '#fff2f5', sash: '#eeb8cb',
    gold: '#edc77d', pearl: '#fffaf2', shoe: '#30222b', lip: '#bb687c', coat: '#773d5c', coatLight: '#a66380',
    vest: '#583349', trousers: '#452a3a', shirt: '#f6e8ee', belt: '#503142', boyHair: '#211917', boyHairLight: '#48312d',
    boyShoe: '#241e25', bowTie: '#8c4968', guestHair: '#32231f',
  },
  likeness: {
    her: { hairRoot: '#171311', hairMid: '#211a19', hairEnds: '#372b28', highlight: '#77645b', sheen: '#c7b7ad', part: 0.005, length: 0.58, brow: '#211816', iris: '#251c19', lip: '#80545a', skinShade: '#c7a39d', lid: '#6f5554', mole: [0.03,-0.04], earring: '#c7b8b2', scale: 0.78 },
    // Mahshid is also modelled as a feminine character in this edition; the shared avatar model is styled in a rose suit.
    him: { hair: '#312824', hairRoot: '#211917', hairMid: '#40332e', hairEnds: '#66504a', highlight: '#a58b7b', sheen: '#d4c1b6', part: 0.02, length: 0.58, brow: '#352821', iris: '#34251f', lip: '#a96770', skinShade: '#ddb49e', lid: '#a98278', mole: [0.01,-0.03], earring: '#d3c3b9', feminine: true },
  },
};
export const defaults = {
  fromName: 'ماهان', toName: 'دوستای عزیزم', toNameJoint: 'فاطمه و مهشید',
  dedication: 'فاطمه و مهشید عزیزم، امیدوارم این خونه‌ی کوچیک یه لبخند روی لبتون بیاره.',
  anniversaryMsg: 'تولدتـون مبارک فاطمه و مهشید! امیدوارم امسال پر از اتفاق‌های قشنگ باشه ✨', avatarColor: '#b86a8b',
};
export const letterParagraphs = [
  'فاطمه و مهشید عزیزم،',
  'این خونه‌ی کوچیک رو برای تولدتون ساختم؛ امیدوارم قدم زدن بین قاب‌ها و گشت‌وگذار توی باغ، یه خاطره‌ی شیرین براتون بسازه.',
  'هر کدومتون رو که انتخاب کنید، بازی همون‌جا از نگاه اون شخصیت شروع می‌شه. آماده‌اید؟',
  'تولدتـون مبارک! همیشه بخندید و بدرخشید. با عشق، ماهان ❤️',
];
const asset = (file) => assetUrl(`memories/${file}`);
export const memoryImage = (file) => asset(file);
const frame = (name,color,glow)=>({name,color,glow});
const memory = (id,title,caption,chapter,file,color,glow)=>({id,title,caption,chapter,image:asset(file),frame:frame('شب‌تاب',color,glow)});
export const memories = [
  memory('fatemeh-frame','فاطمه','فاطمه، ستاره‌ی این شبِ قشنگ.','دوستی','fatemeh.jpg','#8c5b81','#e4a8d3'),
  memory('mahshid-frame','مهشید','مهشید، یکی از قشنگ‌ترین دلیل‌های جشن امشب.','دوستی','mahshid.jpg','#785c97','#cbb2ff'),
  memory('birthday-together','شبِ تولد','یک شب برای دو دوست عزیز و یک عالمه آرزوی خوب.','تولد','fatemeh.jpg','#b78654','#ffe0a3'),
  memory('birthday-wish','آرزوهای خوب','برای سالی پر از خنده، تجربه‌های تازه و روزهای روشن.','آرزو','mahshid.jpg','#597b76','#a4e4d6'),
];
export const soloMemories = [
  memory('portrait-fatemeh','پرتره‌ی فاطمه','لبخند و درخششِ فاطمه.','پرتره','fatemeh.jpg','#b16e7a','#f4b8c4'),
  memory('portrait-mahshid','پرتره‌ی مهشید','چهره‌ی مهشید در شبِ آرزوها.','پرتره','mahshid.jpg','#8470a7','#d6c6ff'),
];
export const allMemories = [...memories, ...soloMemories];
export const soloVideo = { src: '', poster: asset('fatemeh.jpg') };
export const cats = [];
