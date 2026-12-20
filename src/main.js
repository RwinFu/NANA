// FIRST: the photos (see preload-photos.js). Kept above the fonts and the stylesheet so the requests
// go out before anything else in the page is worked on.
import './preload-photos.js';
import '@fontsource-variable/vazirmatn';
import '@fontsource/lalezar/400.css';
import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { allMemories, defaults, edition, letterParagraphs, soloVideo } from './memories.js';
import { createStore, formatNumber } from './state.js';
import { perf, showPerfBadge } from './perf.js';
import { createFrameCost } from './frame-cost.js';
import { buildWorld, LAYOUT } from './world.js';
import { createCrow } from './crow.js';
import { openComputer } from './bedroom-pc.js';
import { createCouple } from './characters.js';
import { startEnding } from './birthday-ending.js';
import { createEnvelope } from './envelope.js';
import { addSolidProp, createControls, isSolid, setGardenProps, setParkedBike, setSolidOverride, setTrack } from './controls.js';
import { createTrips } from './memory-trips.js';
import { createZoneCull } from './zone-cull.js';
import { TRACK, buildMotoTrack, trackWalkable, trackSolid, rideable, trackInfo, createLapTimer } from './moto-track.js';
import { createMotorbike } from './motorbike.js';
import { createRide } from './ride.js';
import { createBikeHud } from './bike-hud.js';
import { createAudio } from './audio.js';
import { createFx } from './fx.js';
import { createTrail } from './trail.js';
import { createHouseSparkles } from './house-sparkles.js';
import { createFootprints } from './footprints.js';
import { createSparkles } from './castle.js';
import { createFairy } from './fairy.js';
import { createGiftBox } from './gift-box.js';
import { createNecklace } from './necklace.js';
import {
  GIFT_SECONDS, giftReady, giftBeat, necklacePose, NECK_POSE, GIFT_LINES, GIFT_AFTER,
} from './gift.js';
import { giftCamera, giftCameraBlend, keepCameraClear } from './gift-camera.js';
import { GLITCH_SECONDS, inSurpriseZone, surpriseReady, createGlitchFx, setEmojiText, NO_STEPS, dodgeTarget } from './surprise.js';
import { createBirds } from './birds.js';
import { composePostcard, canvasToBlob } from './postcard.js';
import { createRescueGame, showHowTo } from './rescue.js';
import { firstExit, futurePool } from './future-pool.js';
import { moonMap } from './moon-map.js';
import { createChartDuel } from './chart-duel.js';
import { createStoryBridge } from './story-bridge.js';
import { house, GUEST_AS, GUEST_AS_DEFAULT, GUEST_AS_LABEL } from './guest.js';
import { createQuality } from './quality.js';
import { createCats } from './cats.js';
import { addGothicNight, GARDEN_SOLIDS, ringBells } from './gothic-night.js';
import { createCandleShow } from './candle-show.js';
import { buildDecor, GARDEN_BENCH } from './decor.js';
import { createBouquet, buyLine, SHOP_EMPTY_LINE, flowerArmPose, ROSE_COLOURS } from './flower-shop.js';
import { createGardenLantern, crateSpot } from './garden-lantern.js';

const $ = (sel) => document.querySelector(sel);
const SWATCHES = [
  ['#ff758f', 'صورتی پرنسسی'],
  ['#ff9ebb', 'شکوفه رز'],
  ['#e27396', 'رز مخملی'],
  ['#c084fc', 'بنفش یاسی'],
  ['#ffd875', 'طلایی رویایی'],
];
const INTERACT_RADIUS = 3.6;
const ENVELOPE_RADIUS = 3.2;

const dom = {
  intro: $('#intro'),
  setup: $('#setup'),
  error: $('#form-error'),
  enter: $('#enter-btn'),
  webgl: $('#webgl-error'),
  swatchRow: $('#swatch-row'),
  swatches: $('#swatches'),
  people: $('#people'),
  personRow: $('#person-row'),
  hud: $('#hud'),
  hudSub: $('#hud-subtitle'),
  musicBtn: $('#music-btn'),
  holdBtn: $('#hold-btn'),
  danceBtn: $('#dance-btn'),
  prompt: $('#prompt'),
  promptLabel: $('#prompt-label'),
  promptBtn: $('#prompt-btn'),
  joystick: $('#joystick'),
  curtain: $('#curtain'),
  jump: $('#jump-btn'),
  knob: $('#joystick-knob'),
  toast: $('#toast'),
  flash: $('#flash'),
  memory: $('#memory-dialog'),
  finale: $('#finale-dialog'),
  letter: $('#letter-dialog'),
  postcard: $('#postcard-dialog'),
  help: $('#help-dialog'),
  video: $('#video-dialog'),
  videoPlayer: $('#video-player'),
};

const store = createStore();
const coarse = window.matchMedia('(pointer: coarse)').matches;

// ---------- form ---------------------------------------------------------

let selectedColor = store.get().avatarColor;

// The guest's start screen: which of the two the visitor is. `house.person` is true only for `/guest`
// (src/guest.js), and the family's screen never reads it. Not kept in the store: it is not a memory of the
// house, it is which side of the pair this visit is watched from. `?as=him` (or `?as=her`) can open the page
// with one of them already chosen, which is handy for a link that goes to one friend in particular.
const asParam = new URLSearchParams(window.location.search).get('as');
let selectedPerson = GUEST_AS.includes(asParam) ? asParam : GUEST_AS_DEFAULT;

// A tiny line drawing for each card: a head and shoulders for him, a head and a skirt for her. The same stroke
// weight as the icon buttons in the HUD, drawn at 48 and scaled by CSS.
const PERSON_ART = {
  him: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="13" r="6.4" /><path d="M13.4 41.5V32c0-6.4 4.3-10.4 10.6-10.4S34.6 25.6 34.6 32v9.5" /><path d="M24 21.6v19.9" /><path d="M19.6 22.8 24 28.6l4.4-5.8" /></svg>',
  her: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="12.6" r="6.2" /><path d="M24 20.4c-4.8 0-7.4 3.6-8.2 8.6L13.6 41.5h20.8l-2.2-12.5c-.8-5-3.4-8.6-8.2-8.6Z" /></svg>',
};

// Illustrated, character-specific portraits for the birthday selector. The source photographs stay in the
// memory gallery; these portrait cards are composed for the small vertical selector rather than cropped from
// unrelated photo moments.
const NOCTURNAL_PERSON_ART = {
  her: [
    '<svg viewBox="0 0 120 144" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
    '<defs>',
    '<linearGradient id="fatemeh-bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#24152e"/><stop offset=".58" stop-color="#49304f"/><stop offset="1" stop-color="#111326"/></linearGradient>',
    '<linearGradient id="fatemeh-skin" x1=".2" y1="0" x2=".8" y2="1"><stop stop-color="#f2d6d2"/><stop offset="1" stop-color="#c59b9c"/></linearGradient>',
    '<linearGradient id="fatemeh-hair" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#050509"/><stop offset=".55" stop-color="#17141c"/><stop offset="1" stop-color="#30242e"/></linearGradient>',
    '<pattern id="fatemeh-check" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 0H9M0 0V9" stroke="#a99aa9" stroke-width=".8" opacity=".42"/></pattern>',
    '</defs>',
    '<rect width="120" height="144" rx="14" fill="url(#fatemeh-bg)"/>',
    '<circle cx="94" cy="25" r="17" fill="#d9b8ec" opacity=".16"/><circle cx="99" cy="21" r="11" fill="#f3e5ff" opacity=".82"/>',
    '<circle cx="18" cy="27" r="1.5" fill="#f4d9ff"/><circle cx="31" cy="14" r="1" fill="#f4d9ff"/>',
    '<path d="M13 144C12 112 18 91 28 76C21 53 24 25 43 14C61 2 89 12 99 35C108 54 103 83 96 99C108 116 111 128 111 144Z" fill="url(#fatemeh-hair)"/>',
    '<path d="M20 144C20 119 27 104 42 98H78C95 106 101 122 101 144Z" fill="#111016"/>',
    '<path d="M20 144C20 119 27 104 42 98H78C95 106 101 122 101 144Z" fill="url(#fatemeh-check)" opacity=".8"/>',
    '<path d="M43 91L41 109L60 123L79 108L76 91Z" fill="url(#fatemeh-skin)"/>',
    '<path d="M29 52C31 29 44 20 61 20C82 20 92 37 89 62C87 85 75 101 59 101C42 100 28 79 29 52Z" fill="url(#fatemeh-skin)"/>',
    '<path d="M25 57C22 30 39 11 62 12C88 13 99 34 94 58C89 45 84 39 76 34C63 42 46 43 31 39Z" fill="url(#fatemeh-hair)"/>',
    '<path d="M30 43C21 57 23 84 31 104C20 98 15 79 18 59C19 40 27 23 40 15Z" fill="#09080d"/>',
    '<path d="M84 37C100 53 99 88 88 109C103 102 108 79 103 57C100 38 90 23 77 17Z" fill="#0b0910"/>',
    '<path d="M39 61Q47 56 54 61M67 61Q75 56 82 61" fill="none" stroke="#211820" stroke-width="2.4" stroke-linecap="round"/>',
    '<ellipse cx="47" cy="66" rx="3.1" ry="2.2" fill="#17121a"/><ellipse cx="74" cy="66" rx="3.1" ry="2.2" fill="#17121a"/>',
    '<circle cx="47" cy="66" r="9" fill="none" stroke="#bca7b7" stroke-width="1.2"/><circle cx="74" cy="66" r="9" fill="none" stroke="#bca7b7" stroke-width="1.2"/><path d="M56 65H65" stroke="#bca7b7" stroke-width="1.2"/>',
    '<path d="M60 69L57 78L62 79" fill="none" stroke="#a87e82" stroke-width="1.4" stroke-linecap="round"/>',
    '<path d="M53 87Q60 91 67 86" fill="none" stroke="#743e51" stroke-width="2.2" stroke-linecap="round"/>',
    '<circle cx="77" cy="80" r="1.7" fill="#4a2837"/>',
    '<path d="M27 109L37 101M93 109L83 101" stroke="#6b596c" stroke-width="1.2" opacity=".8"/>',
    '<path d="M42 110L60 126L78 110" fill="none" stroke="#8e7c91" stroke-width="1.2" opacity=".65"/>',
    '<circle cx="30" cy="94" r="2" fill="#d5b6d2"/><circle cx="90" cy="94" r="2" fill="#d5b6d2"/>',
    '</svg>',
  ].join(''),
  him: [
    '<svg viewBox="0 0 120 144" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
    '<defs>',
    '<linearGradient id="mahshid-bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1b2926"/><stop offset=".55" stop-color="#465044"/><stop offset="1" stop-color="#171c24"/></linearGradient>',
    '<linearGradient id="mahshid-skin" x1=".15" y1="0" x2=".8" y2="1"><stop stop-color="#d7a58f"/><stop offset="1" stop-color="#9d6d61"/></linearGradient>',
    '<linearGradient id="mahshid-hair" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#171313"/><stop offset=".5" stop-color="#30221e"/><stop offset="1" stop-color="#554038"/></linearGradient>',
    '<linearGradient id="mahshid-leather" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#08090c"/><stop offset=".5" stop-color="#24252a"/><stop offset="1" stop-color="#101116"/></linearGradient>',
    '</defs>',
    '<rect width="120" height="144" rx="14" fill="url(#mahshid-bg)"/>',
    '<circle cx="93" cy="24" r="19" fill="#e9c27d" opacity=".13"/>',
    '<path d="M15 144C14 116 19 96 35 88H85C102 98 107 119 106 144Z" fill="url(#mahshid-leather)"/>',
    '<path d="M47 89L43 109L60 122L77 108L73 88Z" fill="url(#mahshid-skin)"/>',
    '<path d="M27 49C29 25 45 14 64 16C88 18 96 37 91 66C88 91 75 105 59 103C42 101 27 79 27 49Z" fill="url(#mahshid-skin)"/>',
    '<path d="M22 64C16 39 27 14 53 10C80 5 100 24 100 51C99 67 96 83 88 99C88 78 83 58 75 44C59 50 42 48 29 41C30 52 28 73 32 91C24 84 20 75 22 64Z" fill="url(#mahshid-hair)"/>',
    '<path d="M29 36C41 17 61 12 78 21C64 18 51 24 42 34C36 41 33 51 32 61C28 54 27 44 29 36Z" fill="#120f10"/>',
    '<path d="M39 61Q47 57 54 61M67 61Q75 57 82 61" fill="none" stroke="#49312b" stroke-width="2.5" stroke-linecap="round"/>',
    '<ellipse cx="47" cy="66" rx="3" ry="2.2" fill="#211915"/><ellipse cx="74" cy="66" rx="3" ry="2.2" fill="#211915"/>',
    '<path d="M60 69L57 78L62 80" fill="none" stroke="#98695f" stroke-width="1.5" stroke-linecap="round"/>',
    '<path d="M53 88Q60 91 67 87" fill="none" stroke="#85494a" stroke-width="2" stroke-linecap="round"/>',
    '<path d="M18 121L45 100L59 116L75 100L103 122" fill="none" stroke="#696a70" stroke-width="2" opacity=".75"/>',
    '<path d="M44 103L60 120L77 103" fill="none" stroke="#9a8b7b" stroke-width="1.2" opacity=".7"/>',
    '<path d="M60 120V143" stroke="#c1a477" stroke-width="1.2" opacity=".7"/>',
    '<path d="M35 105L29 132M84 105L92 132" stroke="#4e4b4d" stroke-width="1.3"/>',
    '<path d="M20 112L36 100M100 112L84 100" stroke="#8c7966" stroke-width="1.2" opacity=".7"/>',
    '<circle cx="28" cy="92" r="2" fill="#d6b77d"/><circle cx="92" cy="92" r="2" fill="#d6b77d"/>',
    '</svg>',
  ].join(''),
};

if (house.person) {
  // The two cards. A ring on the one chosen, and the couple in front of the castle is told which way round it
  // stands before anyone walks (see setSwap in src/characters.js): the choice is visible while it is being made.
  GUEST_AS.forEach((who) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `person person-${who}${edition.id === 'nocturnal-think' ? ' person-nocturnal' : ''}`;
    btn.dataset.who = who;
    btn.setAttribute('aria-pressed', String(who === selectedPerson));
    btn.setAttribute('aria-label', GUEST_AS_LABEL[who]);
    const art = document.createElement('span');
    art.className = 'person-art';
    art.setAttribute('aria-hidden', 'true');
    const personImage = edition.personImages?.[who];
    if (edition.id === 'nocturnal-think' && NOCTURNAL_PERSON_ART[who]) {
      art.innerHTML = NOCTURNAL_PERSON_ART[who];
      art.classList.add('person-illustration');
    } else if (personImage) {
      const portrait = document.createElement('img');
      portrait.src = personImage;
      portrait.alt = '';
      portrait.loading = 'eager';
      art.appendChild(portrait);
      art.classList.add('person-photo');
    } else {
      art.innerHTML = PERSON_ART[who];
    }
    const name = document.createElement('span');
    name.className = 'person-name';
    name.textContent = GUEST_AS_LABEL[who];
    btn.append(art, name);
    btn.addEventListener('click', () => {
      selectedPerson = who;
      dom.personRow.querySelectorAll('.person').forEach((el) => {
        el.setAttribute('aria-pressed', String(el.dataset.who === who));
      });
      setSceneSwap(who === 'him');
    });
    dom.personRow.appendChild(btn);
  });
  dom.swatches.hidden = true;
  dom.people.hidden = false;
}

SWATCHES.forEach(([color, label]) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'swatch';
  btn.dataset.color = color;
  btn.style.setProperty('--swatch', color);
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-pressed', String(color === selectedColor));
  btn.title = label;
  btn.addEventListener('click', () => {
    selectedColor = color;
    dom.swatchRow.querySelectorAll('.swatch').forEach((el) => {
      el.setAttribute('aria-pressed', String(el.dataset.color === color));
    });
    setHerDress(color);
  });
  dom.swatchRow.appendChild(btn);
});

// A guest's dress is hers, not the player's: the stored avatar colour is the family's pink, and painting it
// over the guest's plain dress was exactly what happened the first time this page was run. `GUEST_LOOK` owns
// that colour, so nothing the visitor's browser remembers can change it.
function setHerDress(color) {
  if (!hero) return;
  hero.setDress(house.form ? color : undefined);
}

// Who walks in. A guest is one of the two, alone: the castle behind the start screen has the couple in front of
// it, and choosing the boy (or her) puts the other one away at once, so the choice can be seen while it is being
// made. The family's house never asks and keeps the two of them.
function setSceneSwap(on) {
  hero?.setSwap?.(on);
}

function chooseGuestCharacter(who) {
  if (!house.person) return;
  selectedPerson = GUEST_AS.includes(who) ? who : GUEST_AS_DEFAULT;
  hero?.setSwap?.(selectedPerson === 'him');
  // Keep the chosen guest in sync with the person row, independently of the rescue outcome.
  dom.personRow?.querySelectorAll('.person').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.who === selectedPerson));
  });
}

// The start screen asks one thing: her dress colour. The names and the two messages are not asked for any
// more -- they live in `defaults` in src/memories.js, which is where they were always meant to be edited.
// They are still patched through unchanged, so a value stored from an older version is not lost.
function readForm() {
  const state = store.get();
  return {
    patch: {
      fromName: state.fromName,
      toName: state.toName,
      dedication: state.dedication,
      anniversaryMsg: state.anniversaryMsg,
      avatarColor: selectedColor,
    },
  };
}

// ---------- WebGL setup -------------------------------------------------

let renderer = null;
try {
  // Multisampling is cheap on a 1x screen and expensive everywhere else: on a 2x or 3x display the pixels
  // are already small, and MSAA multiplies the fragment work on top of a canvas that is already drawing four
  // to nine times as many pixels. The scene is smooth at high density without it.
  const dense = (window.devicePixelRatio || 1) >= 2;
  renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: !dense, powerPreference: 'high-performance' });
} catch {
  renderer = null;
}

if (!renderer) {
  dom.webgl.hidden = false;
  dom.enter.disabled = true;
}

// If anything throws while the scene is being built, the canvas keeps the page background and the
// game looks "blank". Say so, rather than leaving a black screen with no explanation: the message
// names the failure, so a bug like this can be recognised (and reported) instead of guessed at.
let bootFailed = false;
function reportBootFailure(err) {
  if (bootFailed) return;
  bootFailed = true;
  if (dom.intro) {
    dom.intro.hidden = false;
    dom.intro.classList.remove('is-leaving', 'flight-only');
    dom.intro.classList.add('is-ready');
    dom.intro.style.zIndex = '200'; // above the chart prelude too, if the scene fails before that screen opens
  }
  if (dom.webgl) {
    dom.webgl.textContent = 'صحنه بالا نیامد. یک بار صفحه را نو کن؛ اگر باز هم همین‌طور بود، این خطا را بفرست: ' + (err && err.message ? err.message : String(err));
    dom.webgl.hidden = false;
  }
  if (dom.enter) dom.enter.disabled = true;
  console.error('[start-up]', err);
}
window.addEventListener('error', (e) => reportBootFailure(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => reportBootFailure(e.reason));

const scene = new THREE.Scene();
// Portrait phones get a wider vertical FOV so the couple fits side by side
const camera = new THREE.PerspectiveCamera(
  window.innerWidth / window.innerHeight < 0.8 ? 66 : 55,
  window.innerWidth / window.innerHeight,
  0.1,
  220
);
let world = null;
let zoneCull = null; // src/zone-cull.js
let hero = null;
let cats = null;
let candleShow = null; // «هزار شمع»: the candle show in the hall, once the front door opens (src/candle-show.js)
let gothicNight = null; // the nocturnal birthday house's storm, snow, torches and trees (src/gothic-night.js)
let birds = null; // Joli and Boomer (edition.birds, src/birds.js)
let trips = null; // the frames she can walk into (edition.trips, src/memory-trips.js)
let lantern = null; // the wish lantern on the square round the fountain (edition.lantern, src/garden-lantern.js)
let birdHeadY = null; // the top of her head, for them to fly round
let decor = null;
let trail = null;
let houseSparkles = null;
let footprints = null;
// the motorbike (edition.motorbike): set up with the world, so declared with it -- see the section below
let motorbike = null; // the model (src/motorbike.js)
let ride = null; // its motion (src/ride.js): parked or ridden, it is always where the ride says
let bikeHud = null;
let riding = false;
let motoTrack = null; // the track it is ridden on (src/moto-track.js)
let lapTimer = null;
let lookHintShown = 0;
let envelope = null;
let controls = null;
// Her bouquet, and how many roses she has bought. These belong up here with the other scene refs:
// syncBouquet() is called as soon as the couple exists, inside the start-up block, and reading a
// `let` declared further down throws "Cannot access before initialization" — one thrown error at
// start-up and the canvas never draws a frame, so the whole page came up blank.
// tests/startup-order.test.js checks that nothing the start-up block touches is declared below it.
let bouquet = null;
let rosesBought = 0;
let started = false;
let transition = null;
let introSparkles = null;
let introFairy = null;
// The present: the fairy's return, the box, and the necklace that stays on her afterwards.
let giftBox = null;
let necklace = null;
let gift = null; // { t, beat, worn, wasInside }
let giftGiven = false;
let giftAfterLine = false;
let wasInsideCastle = false;
const giftNeck = new THREE.Vector3();
const giftCamFrame = { position: new THREE.Vector3(), look: new THREE.Vector3(), roll: 0, closeness: 0, shot: 'find' };
const giftCamClear = { x: 0, y: 0, z: 0 }; // the film's pose after the wall check
const giftCamNecklace = new THREE.Vector3(); // the necklace's world position, for the film to aim at
const giftCamFrom = new THREE.Vector3();
const giftCamLookFrom = new THREE.Vector3();
const giftCamLook = new THREE.Vector3();
// The walking camera's own pose for this frame, { x, y, z, focusY }, recorded straight after controls.update.
const giftWalkPose = { x: 0, y: 0, z: 0, focusY: 1.7 };
function recordWalkPose() {
  giftWalkPose.x = camera.position.x;
  giftWalkPose.y = camera.position.y;
  giftWalkPose.z = camera.position.z;
  giftWalkPose.focusY = controls.focus.y;
}
const giftBoxAt = new THREE.Vector3();
const giftHoldAt = new THREE.Vector3();
let introSparkleLevel = 0;
let introReady = false;
let introFired = false;
let nearFrame = -1;
const audio = createAudio();
const nightEdition=edition.id==='nocturnal-think';
let crow;
const mapHud=nightEdition?moonMap(LAYOUT,releaseLook,TRACK):null;
let reflection=null, reflected=false;

const fx = createFx($('#fx'));
const raycaster = new THREE.Raycaster();

// "Enter the house" starts the rescue mini game. When the boy has saved the princess and both cats,
// the intro flight plays, then the tour of our home starts by itself.
let rescueActive = false;
let introPlaying = false; // the flight plays only after the rescue
let introSettled = false;
let rescue = null;
let introStoryBridge = null;
let introT0 = 0;
let starting = false; // the curtain is falling before the tour starts
const introLook = new THREE.Vector3(); // where the intro camera looks, for the hand-off

// Work that has to happen but not before the first frame: a chain of idle callbacks, so the browser
// runs it when nothing is drawing rather than in the middle of the start-up.
function scheduleWarmUp(job, delay = 1200) {
  const run = () => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => job(), { timeout: 4000 });
    else setTimeout(job, 0);
  };
  setTimeout(run, delay);
}

function beginRescue() {
  rescueActive = true;
  dom.intro.hidden = true;
  // The cats are built in the background of the gate rather than at start-up: their fur is two maps
  // drawn on the CPU, and nothing on screen needs them until the tour begins. Built inside the rescue
  // canvas' first idle moment, so they cannot cost the game a frame.
  scheduleWarmUp(() => cats?.warm());
  if (!house.rescue) {
    openIntro();
    return;
  }
  // The cats are warm; the gate is the 2-D game.
  rescue = createRescueGame({
    onDone: finishRescue,
    autoStart: true,
    onGate: () => {
      audio.startSong();
    },
  });
  if (import.meta.env.DEV) {
    window.__rescue = rescue;
    // Preview the win transition without playing the entire rescue (development only).
    if (new URLSearchParams(window.location.search).get('preview') === 'reveal') {
      rescue.state().phase = 'won';
      rescue.state().endT = 0;
    }
  }
}

// The guest house opens on its start screen, not on a game and not at the gate: the castle's own flight plays
// (the same one the family's house ends on after their 2-D game), and the one question -- which of the two the
// visitor is -- comes up over the castle once it has settled. `beginRescue()` is what the first frame reaches,
// so this is where a guest's visit begins.
function openIntro() {
  rescueActive = false;
  introStoryBridge?.dispose();
  introStoryBridge = null;
  introPlaying = true;
  introFired = false;
  introReady = false;
  introSettled = false;
  introT0 = clock.elapsedTime;
  dom.intro.classList.remove('is-ready', 'is-leaving', 'flight-only');
  dom.intro.hidden = false;
}

function finishRescue(quick, handoff = null) {
  rescueActive = false;
  if (edition.id === 'nocturnal-think') ringBells(); // the couple reaches the castle
  introStoryBridge?.dispose();
  introStoryBridge = handoff?.origin ? createStoryBridge(handoff) : null;
  introPlaying = true;
  introFired = false;
  introReady = false;
  introT0 = clock.elapsedTime;
  dom.intro.classList.remove('is-ready');
  dom.intro.classList.add('flight-only');
  dom.intro.hidden = false;
  rescue.reveal(quick); // the night veil lifts into the castle flight
}

// Render scale, from src/quality.js: it starts at 1 (the old 1.5 was 2.25x the pixels on a 3x phone),
// climbs only on a display with room to spare, and may fall as far as 0.5.
const quality = createQuality(window.devicePixelRatio || 1);

if (renderer) {
  renderer.setPixelRatio(quality.scale);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // The transparent list held 35 objects and cost a depth sort of every one of them each frame, plus a state
  // change that puts the sorted transparents back on top. The blended things in this game are additive
  // glows and sprites (order-independent) or a flat decal, so the sort buys nothing.
  renderer.sortObjects = false;

  world = buildWorld(scene, camera);
  gothicNight = edition.id === 'nocturnal-think' ? addGothicNight(scene, world, audio) : null;
  candleShow = edition.id === 'nocturnal-think' ? createCandleShow(scene) : null;
  if (edition.id === 'nocturnal-think') {
    // the cake on its stand in the hall, and the cake stand by the fountain: the couple walks round them
    addSolidProp({ x: 0, z: -24, r: 0.78, h: 1.2 });
    GARDEN_SOLIDS.forEach(addSolidProp);
  }
  // what is on the other side of the front doorway is drawn only when it can be seen through it (src/zone-cull.js)
  zoneCull = createZoneCull({
    camera,
    roots: [...scene.children],
    interior: [
      new THREE.Box3(new THREE.Vector3(-LAYOUT.hallHalfWidth, -1, -LAYOUT.hallLength - 0.5), new THREE.Vector3(LAYOUT.hallHalfWidth, LAYOUT.hallHeight + 0.6, 0)),
      ...(LAYOUT.room ? [new THREE.Box3(new THREE.Vector3(LAYOUT.room.ix0, -1, LAYOUT.room.iz0), new THREE.Vector3(-LAYOUT.hallHalfWidth, LAYOUT.room.height + 0.4, LAYOUT.room.iz1))] : []),
      ...LAYOUT.privateRooms.map((room) => new THREE.Box3(new THREE.Vector3(room.x0, -1, room.z0), new THREE.Vector3(room.x1, room.height + 0.4, room.z1))),
    ],
    doors: [
      // the front doorway (round-topped: its rectangle holds the arch), and the slot above the front wall, where
      // the vault runs on past it to the roof
      // the gothic door's pointed top reaches higher than the round one: its apex is √3 × half-width above the springline
      { x0: -LAYOUT.doorHalfWidth - 0.05, x1: LAYOUT.doorHalfWidth + 0.05, y0: -0.1, y1: LAYOUT.doorHeight + (edition.id === 'nocturnal-think' ? Math.sqrt(3) : 1) * LAYOUT.doorHalfWidth + 0.1, z: 0 },
      { x0: -LAYOUT.hallHalfWidth - 0.4, x1: LAYOUT.hallHalfWidth + 0.4, y0: 7.9, y1: LAYOUT.hallHeight + 0.8, z: 0 },
      ...(LAYOUT.room ? [{ axis: 'x', x: -LAYOUT.hallHalfWidth, y0: 0, y1: LAYOUT.room.door.top, z0: LAYOUT.room.door.z0, z1: LAYOUT.room.door.z1 }] : []),
      ...LAYOUT.privateRooms.map((room) => ({ axis: 'x', x: room.side * LAYOUT.hallHalfWidth, y0: 0, y1: room.door.top, z0: room.door.z0, z1: room.door.z1 })),
    ],
  });
  introSparkles = createSparkles(scene);
  // The fairy is the present's courier: a guest gets neither.
  if (house.present) introFairy = createFairy(scene);
  // The present's own props: the box the fairy carries, and the necklace inside it. The necklace is built
  // once and lives on her neck afterwards, so there is one necklace and not one per scene. A guest has no
  // present and no fairy (see src/guest.js), so neither is built -- and nothing downstream can show them.
  // An edition can leave the present out (edition.present === false): the fairy still flies the intro, but she
  // never comes back with a box, and there is no necklace to put on -- nothing below is built, so nothing shows.
  if (house.present && edition.present !== false) {
    giftBox = createGiftBox((o) => o);
    giftBox.visible = false;
    scene.add(giftBox.group);
    necklace = createNecklace((o) => o);
    necklace.worn.visible = false;
    introFairy.attachGiftBox(giftBox, giftBox.setOpen);
  }
  hero = createCouple(store.get().avatarColor, nightEdition ? LAYOUT.privateRooms : []);
  // One of them is already chosen when the start screen opens (from ?as=, or her by default), so the two in
  // front of the castle already stand the way the visitor will walk them in. Here, not at the top of the file:
  // `hero` does not exist until this line, and reading it earlier throws (see tests/startup-order.test.js).
  if (house.person) setSceneSwap(selectedPerson === 'him');
  syncBouquet(); // hangs her bouquet on her free arm (empty until she buys a rose)
  scene.add(hero.root);
  // The necklace hangs on her *body*, not on her root: `dressSpace` is the group the choker is built in,
  // which is what NECK's 1.68 is measured in (the body is scaled to 0.68, so it lands at chest height in
  // the world). Parenting it to the root instead would leave it unscaled and half a metre above her throat.
  // It still walks with her, because the body does.
  if (necklace) hero.dressSpace.add(necklace.worn);
  // Start in the garden, not at the origin: the origin is the middle of the door, and the couple sank into it before the walk began
  hero.root.position.copy(LAYOUT.spawn);
  // Their motorbike and track. A guest edition may also have the bike when it deliberately keeps both riders
  // visible (the nocturnal birthday house does); a solo guest edition still does not get a two-person vehicle.
  // Built before the environment map is handed out, so its paint and chrome get the same reflections as the characters.
  if (edition.motorbike && (!house.person || edition.keepPair === true)) {
    // the bike lives at its track, east of the garden, and is only ridden there
    motoTrack = buildMotoTrack(scene);
    setTrack({
      walkable: trackWalkable,
      solid: trackSolid,
      rideable,
      offroad: (x, z) => !trackInfo(x, z).onTrack,
    });
    lapTimer = createLapTimer();
    const park = TRACK.pit;
    motorbike = createMotorbike({ color: edition.motorbike.color, style: edition.motorbike.style });
    ride = createRide({ x: park.x, z: park.z, heading: park.heading }, motorbike.spec);
    motorbike.setStand(true);
    motorbike.pose(ride.state);
    scene.add(motorbike.group);
    setParkedBike(ride.state);
    bikeHud = createBikeHud(ride.spec);
  }
  // A soft studio reflection for the characters' glossy parts (hair, eyes, gold, shoes)
  const pmrem = new THREE.PMREMGenerator(renderer);
  hero.setEnvironment(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);
  pmrem.dispose();
  cats = createCats(scene, hero, { frames: world.frames, butterflies: () => (decor ? decor.butterflies : []) });
  // Her two cockatiels, who come back the first time she walks in through the front door (only in her own house:
  // a guest is not her)
  if (edition.birds && !house.person) {
    birds = createBirds({
      scene,
      renderer,
      audio,
      data: edition.birds,
      say: (el, text) => setEmojiText(el, text, edition.surprise?.emojiBase ?? ''),
      hearts: (x, y, z) => world.burstHearts(new THREE.Vector3(x, y, z), 3),
      onStart() {
        releaseLook();
        controls?.setJoystick(0, 0, false);
        controls?.setFilmRunning?.(true);
        dom.prompt.hidden = true;
      },
      onEnd() {
        controls?.setFilmRunning?.(false);
      },
    });
  }
  decor = buildDecor(scene, { hero });
  trail = createTrail(scene);
  houseSparkles = createHouseSparkles(scene);
  footprints = createFootprints(scene);

  // No letter in the guest house: no envelope standing at the end of the hall, and nothing to read.
  if (house.letter) envelope = createEnvelope(scene, {
    fromName: store.get().fromName,
    toName: store.get().toName,
    paragraphs: letterParagraphs,
    audio,
    // each beat fires its own burst of light where the envelope is, so the opening is not silent
    onBeat: (beat) => {
      // a small spill of light at the seal as it gives, and a fuller one as the flap comes up
      const sx = window.innerWidth / 2;
      if (beat === 'break') fx.burst(sx, window.innerHeight * 0.47, '#ffd2c4', 6);
      if (beat === 'flap') fx.burst(sx, window.innerHeight * 0.44, '#ffe0b0', 22);
    },
  });

  controls = createControls({
    camera,
    canvas: renderer.domElement,
    player: hero.root,
    // Not hero.root: the model object is what carries setFacing(), which is how a heading becomes a drawn
    // facing. Passing the root meant the call was skipped and she was never turned at all.
    playerModel: hero,
    isBlocked: lookBlocked,
    onTapFrame: tapFrame,
    // the mouse turns the view without a button held (pointer lock), in an edition that asks for it
    mouseLook: !!edition.mouseLook,
    onLockedClick: lockedClick,
    onLookLock: lookLockChanged,
  });
  controls.onHorn = () => audio.horn();

  // A few of the hall's frames are doors into the place the photo was taken (edition.trips). Only in her own
  // house, like the birds: the places are built for the two of them.
  if (edition.trips && !house.person) {
    trips = createTrips({
      scene,
      renderer,
      camera,
      controls,
      hero,
      audio,
      data: edition.trips,
      frames: world.frames,
      hooks: {
        onFilm(on) {
          controls?.setJoystick(0, 0, false);
          controls?.setFilmRunning?.(on);
          if (on) dom.prompt.hidden = true;
        },
        toast,
        say: (el, text) => setEmojiText(el, text, edition.surprise?.emojiBase ?? ''),
        birds: () => (birds?.with ? birds : null),
        setSolidOverride,
        releaseLook,
        // the portal home draws the hall from its own camera: the doorway culling is worked out for that one
        cullFor: (cam) => zoneCull?.update(cam),
        // walking into a frame on foot: only when nothing else has her (a dialog, the letter, a film, a dance)
        canEnter: () => mayWalkIntoFrame(),
        // the places get ready ahead (src/warmup.js) once the visit has begun and the camera has come down to her
        canPrepare: () => started && !transition,
      },
    });
  }

  // The wish lantern: a crate on the little cobbled square round the fountain. A solo guest does not get a
  // second-person interaction, but the birthday guest route deliberately keeps both friends present.
  // Build it before the warm-up below, so its shaders are ready with the rest.
  if (edition.lantern && (!house.person || edition.keepPair === true)) {
    lantern = createGardenLantern({
      scene,
      camera,
      controls,
      hero,
      audio,
      data: edition.lantern,
      plaza: LAYOUT.fountainSquare,
      hallLength: LAYOUT.hallLength,
      hooks: {
        toast,
        say: (el, text) => setEmojiText(el, text, edition.surprise?.emojiBase ?? ''),
        onFilm(on) {
          controls?.setJoystick(0, 0, false);
          controls?.setFilmRunning?.(on);
          if (on) dom.prompt.hidden = true;
        },
        releaseLook,
        canShow: () => mayWalkIntoFrame() && !trips?.active && !transition,
      },
    });
    setGardenProps([crateSpot(LAYOUT.fountainSquare)]);
  }

  // Compile every shader now, while the loading screen is still up. Left to itself, three.js compiles a
  // material the first time it is *drawn*, which is why the game hitches when the couple first reach the
  // castle, or when the fairy's box appears: that is a shader being built on the frame it is first seen.
  // Nothing in the world is hidden at this point except the props above, so they are made visible for a
  // moment, compiled, and put back exactly as they were.
  warmUpShaders();
}

function warmUpShaders() {
  if (!renderer) return;
  // the props that are hidden at start-up, so their first draw is not also their first compile
  const props = [giftBox && giftBox.group, necklace && necklace.worn, necklace && necklace.group]
    .filter((o) => o && o.isObject3D);
  const was = props.map((o) => o.visible);
  props.forEach((o) => { o.visible = true; });
  try {
    renderer.compile(scene, camera);
  } catch {
    // A compile failure here is not fatal: a material still compiles when it is first drawn, exactly as it
    // used to. Never let the warm-up stop the game from starting.
  } finally {
    props.forEach((o, i) => { o.visible = was[i]; });
  }
}

function anyDialogOpen() {
  return !!document.querySelector('dialog[open]');
}

// ---------- toast --------------------------------------------------------

let toastTimer = 0;
function toast(text, ms = 2800) {
  // the edition's emoji as pictures where it ships them (🏮 has no glyph on many phones)
  const base = edition.surprise?.emojiBase;
  if (base) setEmojiText(dom.toast, text, base);
  else dom.toast.textContent = text;
  dom.toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => dom.toast.classList.remove('is-visible'), ms);
}

// ---------- dialogs ------------------------------------------------------

let lastFocus = null;
function openDialog(dialog) {
  if (dialog.open) return;
  // anything opened has buttons on it: a captured mouse has no cursor to press them with
  releaseLook();
  const active = document.activeElement;
  if (active && active !== document.body) lastFocus = active;
  dialog.showModal();
}
function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}
document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('close', () => {
    if (lastFocus && typeof lastFocus.focus === 'function' && !anyDialogOpen()) lastFocus.focus();
    lastFocus = null;
  });
  dialog.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', () => closeDialog(dialog)));
});

// Memory
let memoryIndex = 0;
const memoryPhoto = $('#memory-photo');
const memoryFrame = $('#memory-frame');

function showMemory(index) {
  const count = allMemories.length;
  memoryIndex = (index + count) % count;
  const memory = allMemories[memoryIndex];
  // The card is the photograph and the pager. No name, no line, no caption -- what the frame shows is the
  // picture, as large as the window allows (see the memory-sheet rules in src/style.css). The photo still
  // needs an accessible name, so the fallback title it has always carried is what `alt` gets.
  $('#memory-count').textContent = `${formatNumber(memoryIndex + 1)} از ${formatNumber(count)}`;
  memoryFrame.style.setProperty('--frame', memory.frame.color);
  memoryPhoto.alt = memory.title;
  memoryPhoto.hidden = false;
  memoryPhoto.src = memory.image;
  memoryPhoto.onerror = () => {
    memoryPhoto.alt = 'این عکس پیدا نشد';
    memoryPhoto.hidden = true;
  };
  syncMemoryTrip();
}

// The viewer's door: under a photo that is one of the walk-in frames, a button that goes into it from here
let memoryTripBtn = null;
function syncMemoryTrip() {
  if (!trips) return;
  if (!memoryTripBtn) {
    memoryTripBtn = document.createElement('button');
    memoryTripBtn.type = 'button';
    memoryTripBtn.className = 'chip memory-trip';
    setEmojiText(memoryTripBtn, edition.trips.viewer, edition.surprise?.emojiBase ?? '');
    memoryTripBtn.addEventListener('click', enterFromViewer);
    dom.memory.querySelector('.memory-bar')?.after(memoryTripBtn);
  }
  const memory = allMemories[memoryIndex];
  memoryTripBtn.hidden = !trips.has(memory?.id);
}
function enterFromViewer() {
  const memory = allMemories[memoryIndex];
  const target = world?.frames.find((f) => f.memory.id === memory?.id);
  if (!trips || !target || trips.active || riding || benchSeated || glitch || letterView || birds?.showing) return;
  // where the picture really is on the screen: the element is laid out object-fit: contain, so it may be wider or
  // taller than the photo it shows
  const r = memoryPhoto.getBoundingClientRect();
  const a = memoryPhoto.naturalWidth / memoryPhoto.naturalHeight || 0;
  let rect = null;
  if (r.width > 0 && a > 0) {
    let w = r.width;
    let h = w / a;
    if (h > r.height) { h = r.height; w = h * a; }
    rect = { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h };
  }
  closeDialog(dom.memory);
  trips.enter(target, rect);
}

function openMemory(index) {
  showMemory(index);
  openDialog(dom.memory);
  $('#memory-next').focus({ preventScroll: true });
}

// ---------- the surprise: "Nazanin, we messed up" (edition.surprise, src/surprise.js) ----------------------
//
// Near the end of the hall, just before the letter, the house breaks: the picture shakes, tears and fills with
// static, goes black, and the boys' apology is there, full screen. The only way on is to forgive them.
// Every visit (every time the page is opened), the first time she gets to the end of the hall. It used to be
// remembered on the device once forgiven, which read as "it never comes" to anyone who had seen it once.
const surpriseDialog = document.getElementById('surprise-dialog');
let glitch = null; // { t } while the house is being "hacked"
let glitchFx = null;
let forgiven = false; // for this visit
let noTries = 0; // how many goes at "نمی‌بخشم" (NO_STEPS in src/surprise.js)
let noBusy = false; // a step is still playing: the next go waits for it
let noHome = null; // where the button sits in the layout, before it starts running

function checkSurprise(dt) {
  if (glitch) {
    glitch.t += dt;
    glitchFx?.update(glitch.t);
    if (glitch.t >= GLITCH_SECONDS) openSurprise();
    return;
  }
  const s = edition.surprise;
  if (!s || !surpriseDialog || !hero) return;
  if (trips?.active) return; // not while she is in a photo, or on the way in or out of one (src/memory-trips.js)
  const { x, z } = hero.root.position;
  if (!surpriseReady({
    started, forgiven, running: surpriseDialog.open,
    inZone: inSurpriseZone(x, z, { zoneZ: s.zoneZ }),
    // (and not over the birds' film or their goodbye: the hack waits until they are done)
    busy: riding || benchSeated || !!gift || !!letterView || anyDialogOpen() || !!birds?.showing,
  })) return;
  startGlitch();
}

function startGlitch() {
  if (glitch || !surpriseDialog) return;
  glitch = { t: 0 };
  releaseLook();
  controls?.setJoystick(0, 0, false);
  controls?.setFilmRunning?.(true);
  dom.prompt.hidden = true;
  if (!glitchFx) {
    glitchFx = createGlitchFx({
      target: renderer.domElement,
      overlay: $('#glitch'),
      canvas: $('#glitch-canvas'),
      term: $('#glitch-term'),
      alert: $('#glitch-alert'),
      label: $('#glitch-label'),
    });
  }
  glitchFx.start();
  audio.glitch(GLITCH_SECONDS);
  // the photo is loaded while the screen is breaking, so it is all there the moment it appears
  new Image().src = edition.surprise.image;
}

function openSurprise() {
  const s = edition.surprise;
  glitch = null;
  glitchFx?.stop();
  setEmojiText($('#surprise-kicker'), s.kicker, s.emojiBase);
  setEmojiText($('#surprise-title'), s.title, s.emojiBase);
  setEmojiText($('#surprise-ok'), s.ok, s.emojiBase);
  const noBtn = $('#surprise-no');
  noTries = 0;
  noBusy = false;
  noHome = null;
  noBtn.hidden = false;
  noBtn.className = 'surprise-no';
  setEmojiText(noBtn, s.no, s.emojiBase);
  noBtn.style.transform = '';
  noBtn.style.scale = '';
  $('#surprise-ok').style.transform = '';
  const img = $('#surprise-photo');
  img.alt = s.alt;
  img.src = s.image;
  openDialog(surpriseDialog);
  $('#surprise-ok').focus({ preventScroll: true });
  audio.boing();
}

// Something left behind where the button was a moment ago (its ghost, or ACCESS DENIED), fixed over the card
function leaveBehind(rect, className, content, ms) {
  const el = document.createElement('div');
  el.className = className;
  el.setAttribute('aria-hidden', 'true');
  if (content instanceof Node) el.append(content);
  else el.textContent = content;
  Object.assign(el.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  surpriseDialog.append(el);
  setTimeout(() => el.remove(), ms);
}
// The effects run through the Web Animations API and use `translate`/`scale`/`filter`, never `transform` or the
// `animation` property: the button is placed with an inline transform, and both the card and the button already
// have a CSS entrance animation that would replay if a class swapped it out.
const GLITCH_KEYS = [
  { filter: 'none', clipPath: 'inset(0 0 0 0)', translate: '0 0' },
  { filter: 'drop-shadow(4px 0 #ff2a6d) drop-shadow(-4px 0 #05d9e8) hue-rotate(90deg)', clipPath: 'inset(0 0 55% 0)', translate: '-10px 0' },
  { filter: 'invert(1)', clipPath: 'inset(45% 0 0 0)', translate: '12px 0' },
  { filter: 'drop-shadow(-5px 0 #ff2a6d) drop-shadow(5px 0 #05d9e8)', clipPath: 'inset(20% 0 30% 0)', translate: '-6px 2px' },
  { filter: 'none', clipPath: 'inset(0 0 0 0)', translate: '0 0' },
];
const SHAKE_KEYS = [0, -14, 12, -9, 7, -4, 0].map((x) => ({ translate: `${x}px 0` }));
const CAUGHT_KEYS = [0, -6, 6, -6, 6, -4, 4, 0].map((x, i) => ({ translate: `${x}px 0`, rotate: `${i % 2 ? 4 : -4}deg` }));
const play = (el, keys, ms, easing = 'steps(1, end)') => el.animate?.(keys, { duration: ms, easing });

// A go at "نمی‌بخشم". Each one is more of a show than the last (NO_STEPS), and the last turns it into «می‌بخشم».
function dodgeNo(event) {
  event?.preventDefault?.();
  const noBtn = $('#surprise-no');
  if (noBtn.classList.contains('is-turned')) { forgive(); return; } // it says «می‌بخشم» now
  if (noBusy || noTries >= NO_STEPS.length) return;
  const step = NO_STEPS[noTries];
  noTries += 1;
  noBusy = true;
  const base = edition.surprise.emojiBase;
  const was = noBtn.getBoundingClientRect();
  if (!noHome) noHome = was; // still in its place: nothing has moved it yet
  $('#surprise-ok').style.transform = `scale(${Math.min(1.4, 1 + noTries * 0.08).toFixed(2)})`;
  let ms = 420;
  if (step.fx === 'glitch') {
    leaveBehind(was, 'surprise-ghost', noBtn.cloneNode(true), 600);
    play(noBtn, GLITCH_KEYS, 420);
    audio.zap();
  } else if (step.fx === 'denied') {
    leaveBehind(was, 'surprise-denied', 'ACCESS DENIED', 1100);
    play(surpriseDialog, SHAKE_KEYS, 450, 'ease-out');
    play(noBtn, GLITCH_KEYS, 420);
    audio.denied();
  } else if (step.fx === 'tiny') {
    noBtn.style.scale = '0.55';
    audio.whoosh();
  } else if (step.fx === 'crack') {
    noBtn.style.scale = '';
    noBtn.classList.add('is-cracked');
    play(noBtn, CAUGHT_KEYS, 600, 'linear');
    play(surpriseDialog, SHAKE_KEYS, 300, 'ease-out');
    audio.crack();
    ms = 650;
  }
  if (step.fx === 'turn') {
    // the «ن» struck off and falling: two halves held together with joiners, so the word still joins up
    const n = document.createElement('span');
    n.className = 'no-n';
    n.textContent = 'ن\u200d';
    const rest = document.createElement('span');
    rest.textContent = '\u200dمی‌بخشم';
    noBtn.replaceChildren(n, rest);
    audio.chime(659.25);
    setTimeout(() => {
      setEmojiText(noBtn, step.line, base);
      noBtn.classList.remove('is-cracked');
      noBtn.classList.add('is-turned');
      const r = noBtn.getBoundingClientRect();
      fx.burst(r.left + r.width / 2, r.top + r.height / 2, '#ff758f', 26);
      audio.chime(987.77);
      noBusy = false;
    }, 1000);
    return;
  }
  setEmojiText(noBtn, step.line, base);
  if (step.move) {
    const { dx, dy } = dodgeTarget(surpriseDialog.getBoundingClientRect(), noHome);
    // a whole number of turns when it spins away: it stays where it lands for the last two goes, so it must land upright
    const spin = step.fx === 'tiny' ? 720 : (Math.random() - 0.5) * 24;
    noBtn.style.transform = `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) rotate(${spin.toFixed(0)}deg)`;
  }
  setTimeout(() => { noBusy = false; }, ms);
}

function forgive() {
  forgiven = true;
  closeDialog(surpriseDialog);
  controls?.setFilmRunning?.(false);
  fx.burst(window.innerWidth * 0.3, window.innerHeight * 0.4, '#ff758f', 40);
  fx.burst(window.innerWidth * 0.7, window.innerHeight * 0.4, '#ffd98a', 40);
  audio.fanfare();
  toast(edition.surprise.after, 5200);
  birds?.event('forgiven');
}

if (surpriseDialog) {
  // the only way out is to forgive: Esc does not close it
  surpriseDialog.addEventListener('cancel', (event) => event.preventDefault());
  $('#surprise-ok').addEventListener('click', forgive);
  const noBtn = $('#surprise-no');
  // with a mouse it runs as soon as the pointer gets near it; on a touch screen, when it is tapped
  noBtn.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse' && !noBtn.classList.contains('is-turned') && !noBtn.classList.contains('is-cracked')) dodgeNo(e);
  });
  noBtn.addEventListener('click', dodgeNo);
}

dom.memory.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    showMemory(memoryIndex + 1);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    showMemory(memoryIndex - 1);
  }
});
$('#memory-prev').addEventListener('click', () => showMemory(memoryIndex - 1));
$('#memory-next').addEventListener('click', () => showMemory(memoryIndex + 1));

// Finale: the anniversary note. It has no button of its own any more (the bar's «جشن سالگرد» chip was taken out
// of the house), so it is not opened by the game itself -- the dialog and this function stay, and the dev hook at
// the bottom of this file can still show it.
function openFinale() {
  const s = store.get();
  $('#finale-message').textContent = s.anniversaryMsg;
  $('#finale-title').textContent = edition.finaleTitle;
  // The frame count in the stats is the number of frames this house really has, not a number kept in the page:
  // fourteen memories line the hall and each friend has a portrait in her bedroom.
  const frames = $('#finale-frames');
  if (frames) frames.textContent = formatNumber(allMemories.length);
  openDialog(dom.finale);
  audio.fanfare();
  fx.show(7, 0.45);
}
$('#finale-photo').addEventListener('click', () => openPostcard());

// Letter (shown after the envelope opens)
function fillLetter(state) {
  $('#letter-title').textContent = edition.letterGreeting ?? `برای ${state.toName}`;
  const signaturePrefix = $('#letter-sign-prefix');
  if (signaturePrefix) signaturePrefix.textContent = edition.letterSignPrefix ?? 'با تمام قلب و وجودم،';
  $('#letter-from-sign').textContent = edition.letterAuthor ? edition.letterAuthor + '.' : state.fromName;
  $('#letter-body').replaceChildren(
    ...letterParagraphs.map((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    })
  );
}
fillLetter(store.get());

// A camera move of its own, laid over the follow camera while the envelope opens or is being read.
let letterView = null;

// The reader opens in the same colours, border and font as the paper in 3D (see
// style.css), and it grows in from where the sheet sits in the hall rather than sliding up from the
// bottom of the screen, so the letter does not jump from a prop to a web page.
function openLetter({ fromScreen = false } = {}) {
  audio.chime(523.25);
  const dialog = dom.letter;
  dialog.dataset.fromPaper = fromScreen ? 'yes' : 'no';
  openDialog(dialog);
  if (fromScreen) {
    // The reader is over a sheet that is still in front of the camera; a quick lift into place, then
    // out of the way of the text.
    dialog.animate?.(
      [
        { transform: 'translateY(7vh) scale(0.5)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 460, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }
    );
  }
}

// Bring the camera to the letter. The envelope offers a pose (`focus`) and this eases the real camera
// onto it: the same eased hand-off the intro uses, so the opening is a scene rather than something
// happening three metres away. The envelope itself never touches the camera.
function watchLetter() {
  if (!started || !envelope) return;
  // the letter takes the camera and then opens a reader with a close button: let the mouse go now
  releaseLook();
  // stop the walk: the stick is held outside the game loop, so it has to be let go of explicitly
  controls?.setJoystick(0, 0, false);
  // already coming in, or watching: nothing to do. On the way out, come back.
  if (letterView && letterView.phase !== 'out') return;
  const place = envelope.focus(window.innerWidth / Math.max(1, window.innerHeight));
  letterView = {
    phase: 'in',
    fromPos: camera.position.clone(),
    fromLook: controls ? controls.focus.clone() : place.look.clone(),
    toPos: place.from,
    toLook: place.look,
    seen: false, // has the reader been open yet?
    elapsed: 0,
    // the envelope's own opening takes 2.3 s, so the move is over before there is something to read
    duration: 1.7,
  };
}

let ending = null;
function playEnding() {
  if (ending || !started || !envelope || candleShow?.active || trips?.active || riding || glitch) return;
  releaseLook();
  controls.setJoystick(0, 0, false);
  transition = null;
  if (dom.letter.open) dom.letter.close();
  ending = startEnding({
    scene, camera, hero, world, audio, crow, dialog: $('#ending-film'),
    finish() {
      ending = null;
      letterView = null;
      readEnvelope();
    },
  });
}
$('#replay-ending')?.addEventListener('click', playEnding);

function openEnvelope() {
  hero?.celebrate?.(6);
  if (!envelope || ending || envelope.isBusy || letterView) return;
  if (edition.id === 'nocturnal-think' && !envelope.isOpen) {
    playEnding();
    return;
  }
  readEnvelope();
}

function readEnvelope() {
  if (envelope.isOpen) {
    // already opened once: come back to the letter and read it again
    watchLetter();
    openLetter({ fromScreen: true });
    return;
  }
  if (envelope.isBusy) return;
  watchLetter();
  envelope.open(() => {
    fx.burst(window.innerWidth / 2, window.innerHeight * 0.44, '#ffd98a', 30);
    decor?.celebrate();
    openLetter({ fromScreen: true });
  });
}

// Postcard
let postcardUrl = null;
let postcardBusy = false;
async function openPostcard() {
  if (!renderer || postcardBusy) return;
  postcardBusy = true;
  ['finale-dialog', 'memory-dialog', 'letter-dialog', 'help-dialog', 'video-dialog'].forEach((id) => closeDialog(document.getElementById(id)));
  const img = $('#postcard-img');
  const busy = $('#postcard-busy');
  busy.hidden = false;
  img.hidden = true;
  openDialog(dom.postcard);

  // Flash and shutter sound, then capture the current view.
  dom.flash.classList.remove('is-firing');
  void dom.flash.offsetWidth;
  dom.flash.classList.add('is-firing');
  audio.shutter();

  renderer.render(scene, camera);
  const snapshot = renderer.domElement.toDataURL('image/png');
  const s = store.get();
  try {
    const canvas = await composePostcard({
      snapshot,
      title: edition.brand,
      names: edition.postcardNames ?? `${s.fromName} & ${s.toNameJoint ?? s.toName}`,
      subtitle: edition.postcardSubtitle,
    });
    const blob = await canvasToBlob(canvas);
    if (postcardUrl) URL.revokeObjectURL(postcardUrl);
    postcardUrl = URL.createObjectURL(blob);
    img.src = postcardUrl;
    $('#postcard-download').href = postcardUrl;
    $('#postcard-download').download = edition.postcardFile;
    img.hidden = false;
  } catch {
    toast('ساخت کارت پستال انجام نشد. دوباره امتحان کن.');
    closeDialog(dom.postcard);
  } finally {
    busy.hidden = true;
    postcardBusy = false;
  }
}
$('#photo-btn').addEventListener('click', () => openPostcard());
dom.postcard.addEventListener('close', () => {
  if (postcardUrl) {
    URL.revokeObjectURL(postcardUrl);
    postcardUrl = null;
    $('#postcard-img').removeAttribute('src');
  }
});

// Help
$('#help-btn').addEventListener('click', () => openDialog(dom.help));

// ---------- world interaction --------------------------------------------

function tapFrame(ndc) {
  if (!world || !started) return;
  raycaster.setFromCamera(ndc, camera);
  // in a memory: the golden frame is the way home, and nothing of the castle is there to be tapped
  if (trips?.active) return trips.tap(raycaster);
  if (edition.id === 'nocturnal-think') {
    if(crow?.pet(raycaster)){toast("سایه سرشو کج کرد تا بیشتر نازش کنی 🖤",1900);return true;}
    const petted = cats?.pet(raycaster);
    if (petted) {
      audio.catPurr(petted === 'barfi' ? 0 : (petted === 'pastil' ? -0.22 : 0.22));
      toast(petted === 'barfi' ? 'برفی از نوازشت خوشش آمد 🐾' : (petted === 'pastil' ? 'پاستیل از نوازشت خوشش آمد 🐾' : 'پشمک با رضایت خرخر کرد 🐾'), 1900);
      return true;
    }
  }
  const pc = nearbyComputer();
  if (pc && raycaster.intersectObject(pc.screen, false).length) {
    useComputer(pc);
    return true;
  }
  const hits = raycaster.intersectObjects(world.frames.filter(frameInArea).map((f) => f.photo), false);
  if (hits.length && hits[0].distance < 12) {
    const frame = world.frames.find((f) => f.photo === hits[0].object);
    if (frame) openMemory(frame.index);
    return true;
  }
  if (world.video && nearVideoScreen()) {
    const videoHits = raycaster.intersectObject(world.video.screen, false);
    if (videoHits.length && videoHits[0].distance < VIDEO_RADIUS + 2) {
      openVideo();
      return true;
    }
  }
  if (world.flowers && nearFlowerShop()) {
    const shopHits = raycaster.intersectObject(world.flowers.shop.group, true);
    if (shopHits.length && shopHits[0].distance < world.flowers.radius + 2.5) {
      buyFlower();
      return true;
    }
  }
  if (envelope) {
    const envHits = raycaster.intersectObjects(envelope.hitTargets, false);
    if (envHits.length && envHits[0].distance < 14) { openEnvelope(); return true; }
  }
  return false;
}

function frameInArea(frame) {
  if (LAYOUT.room || !controls) return true;
  // Never reach a photograph through the bedroom wall from the opposite side.
  const x = controls.position.x;
  if (Math.abs(x) <= LAYOUT.hallHalfWidth) return Math.abs(frame.center.x) <= LAYOUT.hallHalfWidth;
  return Math.sign(x) * frame.center.x > LAYOUT.hallHalfWidth;
}

function nearbyComputer() {
  return !riding && controls && world?.bedrooms.nearby(controls.position);
}
function useComputer(pc) {
  if (pc !== nearbyComputer() || anyDialogOpen() || !started || letterView || glitch) return;
  controls.setJoystick(0, 0, false);
  openComputer(pc, $('#pc-dialog'), openDialog, hz => audio.chime(hz));
}

function nearestFrame() {
  if (!world || !controls) return -1;
  let best = -1;
  let bestDist = INTERACT_RADIUS;
  world.frames.forEach((frame) => {
    if (!frameInArea(frame)) return;
    const d = Math.hypot(controls.position.x - frame.center.x, controls.position.z - frame.center.z);
    if (d < bestDist) {
      bestDist = d;
      best = frame.index;
    }
  });
  return best;
}

function nearEnvelope() {
  const { x, z } = LAYOUT.envelope;
  return !!controls && controls.isNear(x, z, ENVELOPE_RADIUS);
}

// ---------- the motorbike -------------------------------------------------
const BIKE_RADIUS = 2.0;
function nearBike() {
  if (!motorbike || !controls || riding) return false;
  return controls.isNear(ride.state.x, ride.state.z, BIKE_RADIUS);
}
// Where they step off: beside the bike on its stand side (its left), or the other side, or behind it
function stepOffSpot() {
  const st = ride.state;
  const fx = Math.sin(st.heading);
  const fz = Math.cos(st.heading);
  const spots = [[fz, -fx, 1.1], [-fz, fx, 1.1], [-fx, -fz, 1.6], [fx, fz, 1.7]];
  for (const [dx, dz, d] of spots) {
    const x = st.x + dx * d;
    const z = st.z + dz * d;
    if (!isSolid(x, 0, z) && !isSolid(x + dx * 0.95, 0, z + dz * 0.95)) return { x, z };
  }
  return { x: st.x + fz * 1.1, z: st.z - fx * 1.1 };
}
function toggleRide() {
  if (!motorbike || !controls || !hero) return;
  if (!riding) {
    if (gift || benchSeated) return;
    if (hero.isHolding()) hero.toggleHolding(); // (setRide ends a dance in progress)
    riding = true;
    setParkedBike(null);
    motorbike.setStand(false);
    controls.setRide(ride);
    lapTimer?.reset();
    bikeHud?.show(true);
    audio.chime(392);
    toast(coarse
      ? 'سوار شدیم 🏍️ جوی‌استیک: بالا گاز، پایین ترمز، چپ و راست فرمون — دکمه‌ی پرش بوق می‌زنه'
      : 'سوار شدیم 🏍️ W گاز · S ترمز · A و D فرمون · Space بوق', 5200);
  } else {
    // (rolling forward, no; paddling it backwards with his feet is slow enough to just put the stand down)
    if (ride.state.speed > 1.2) { toast('اول وایسا، بعد پیاده شو 🙂', 1800); return; }
    riding = false;
    ride.state.speed = 0;
    ride.state.steer = 0;
    ride.state.lean = 0;
    const spot = stepOffSpot();
    controls.setRide(null, spot);
    hero.root.position.set(spot.x, 0, spot.z);
    motorbike.setStand(true);
    setParkedBike(ride.state);
    bikeHud?.show(false);
    audio.engine(false);
    toast('موتور رو پارک کردیم ✨', 2000);
  }
  updatePrompt();
}
function updateBike(dt) {
  if (!motorbike) return;
  motorbike.pose(ride.state, dt);
  motorbike.group.updateMatrixWorld(true);
  hero.setRide(riding ? { bike: motorbike, lean: ride.state.lean, speed: ride.state.speed } : null);
  if (riding) {
    if (lapTimer) {
      const ev = lapTimer.update(ride.state.x, ride.state.z, dt);
      if (ev.start) toast('🏁 زمان‌گیری شروع شد', 1600);
      if (ev.lap) {
        toast(`دور ${formatNumber(ev.lap)}: ${lapClock(ev.time)}${ev.record ? ' — رکورد! 🏆' : ''}`, 2600);
        if (ev.record) audio.chime(880);
      }
    }
    bikeHud?.update(ride, lapTimer);
    audio.engine(true, ride.state.rpm, ride.state.throttle);
  }
  motoTrack?.update(dt, { racing: riding && !!lapTimer?.running });
}
function lapClock(t) {
  const m = Math.floor(t / 60);
  const sec = t - m * 60;
  return `${formatNumber(m)}:${sec < 10 ? '۰' : ''}${formatNumber(Number(sec.toFixed(1)))}`;
}

let benchSeated = false;
function toggleBench() {
  if (!controls || !hero) return;
  benchSeated = !benchSeated;
  controls.setBenchSeated(benchSeated);
  hero.setSitting(benchSeated);
  if (benchSeated) {
    world.burstHearts(new THREE.Vector3(GARDEN_BENCH.x, 1.1, GARDEN_BENCH.z), 5);
    audio.chime(523.25);
    toast(edition.interactionCopy?.bench ?? 'یه لحظه‌ی آروم، فقط برای ما دوتا ❤️', 3500);
  } else {
    toast('دوباره بریم خونه‌مون رو بگردیم ✨', 2200);
  }
  updatePrompt();
}

let promptTarget = null;
// The clip in the photo room, played large on a panel (silent, like the clip itself).
// A short tap on the screen in the room opens it too, so a phone needs no keyboard.
const VIDEO_RADIUS = 3.0;
function nearVideoScreen() {
  if (!world || !controls) return false;
  return !!world.video && world.video.isNear(controls.position.x, controls.position.z, VIDEO_RADIUS);
}

let videoPanelTimer = 0;
const VIDEO_SRC = soloVideo.src;
function openVideo() {
  if (!world) return;
  window.clearTimeout(videoPanelTimer); // the panel may be reopening while it unloads
  const player = dom.videoPlayer;
  // The clip lives in this element (index.html) and downloads with the page, so opening the panel is
  // an instant play rather than the start of a 1 MB download. Only set it if something cleared it.
  if (!player.getAttribute('src')) player.src = VIDEO_SRC;
  player.currentTime = 0;
  openDialog(dom.video);
  // The clip has no sound track: it stays muted so it can start on its own, on any phone.
  player.muted = true;
  const attempt = player.play();
  if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
}

function closeVideoPanel() {
  const player = dom.videoPlayer;
  if (!player.paused) player.pause();
  window.clearTimeout(videoPanelTimer);
  // The stream is kept, not dropped: it is already downloaded and dropping it means the next tap has
  // to fetch 1 MB again. Only one of the two copies is ever playing, so the decoder is not doubled.
  videoPanelTimer = 0;
}

dom.video.addEventListener('close', closeVideoPanel);

// The walk to town: when the couple reaches the gate's doorstep, the town's own clock says hello
// once per visit, and they turn back for home.
const TOWN_RADIUS = 3.6;
let townVisited = false;
function checkTownWalk() {
  if (!world?.town || !controls || townVisited || benchSeated || trips?.active) return;
  const gate = world.town.gate;
  if (!controls.isNear(gate.x, gate.z, TOWN_RADIUS)) return;
  townVisited = true;
  const line = world.town.greeting();
  toast(line, 6500);
  world.burstHearts(new THREE.Vector3(gate.x, 1.4, gate.z), 6);
  audio.chime(659.25);
  // a breath later, the couple turns back toward the house — unless they came to the flower shop,
  // which stands on this same square: turning them round mid-purchase would be rude
  window.setTimeout(() => {
    const home = { x: 0, z: 12 };
    if (controls && !benchSeated && !nearFlowerShop()) controls.faceToward(home.x, home.z);
  }, 1400);
  window.setTimeout(() => {
    toast('برگردیم خونه؟ ✨', 3200);
    townVisited = false; // they may come back another time
  }, 9000);
}

// ---------- the present: the fairy comes back --------------------------------
//
// The scene belongs to one moment: the first time the couple step out of the castle after they have been
// in it. They walk in, they look around, they come back out — and the fairy is waiting over the garden
// with a box. See src/gift.js for the schedule and src/necklace.js for the gold.

const CASTLE_INSIDE_Z = -1.5; // well inside the hall, so the doorway itself does not count
const CASTLE_OUTSIDE_Z = 1.2; // clear of the door, back on the garden path

function inHallNow() {
  const z = hero.root.position.z;
  return Math.abs(hero.root.position.x) < LAYOUT.hallHalfWidth + 0.6 && z < CASTLE_INSIDE_Z && z > -LAYOUT.hallLength;
}
// The rule used to be "out of the hall", written as `z > 1.2 || |x| > hallHalfWidth + 2` -- "out the front
// door, or past the walls". But the hall's west wall has a doorway in it into the photo room, so coming back out
// of that room put her at x -4.15, past the walls, and the film played in the middle of the castle. What matters
// is not where she is but which door she went through, and the castle has exactly one way out of the building:
// the front door. The room is an annex sealed inside it, with no outside door of its own.
//
// Measured: the front door is at z 0.12, and the walkable strip in front of it is continuous from x -6 to x 6,
// so nothing props her away from it.
const FRONT_DOOR_REACH = LAYOUT.doorHalfWidth + 2.5; // she must be near the front door, not round a corner
const CASTLE_FAR_END = -LAYOUT.hallLength + 1;

// How far out of the building she is, in z, on this frame: at or past 1.2 she is on the path in front of it.
function outOfHallNow() {
  const { x, z } = hero.root.position;
  if (z < CASTLE_OUTSIDE_Z) return false;
  // Only in front of the facade. There is no way out of the castle at the sides or the back, so a position out
  // there can only be a glitch or a teleport, and it must not be mistaken for the walk she is meant to make.
  return Math.abs(x) <= FRONT_DOOR_REACH;
}

// The front door's own plane, and the side she was on last frame. Walking out of the castle is a *step*
// through this plane, not a place: the garden threshold she has to reach is a metre further on, so no single
// frame can be both "crossed the door" and "out on the path". So the crossing arms the exit and the flag stays
// armed until she crosses back in.
const FRONT_DOOR_Z = 0.12;
let frontDoorSide = null; // -1 inside, +1 outside, null unknown
let leftThroughFrontDoor = false;

function updateFrontDoor() {
  const { x, z } = hero.root.position;
  if (Math.abs(x) > FRONT_DOOR_REACH) { frontDoorSide = null; return; }
  const side = z >= FRONT_DOOR_Z ? 1 : -1;
  if (frontDoorSide === -1 && side === 1) leftThroughFrontDoor = true; // walked out
  else if (frontDoorSide === 1 && side === -1) leftThroughFrontDoor = false; // walked back in
  frontDoorSide = side;
}

function beginGift() {
  if (!introFairy || !necklace || !giftBox) return;
  const p = hero.root.position;
  gift = { t: 0, beat: 'arrive', worn: false, lastLine: null };
  // the player's own walking is ignored for the length of the film, so the framing cannot be walked out of
  controls?.setFilmRunning?.(true);
  // the fairy's flight is built from where the couple are standing, so she arrives in front of them
  introFairy.beginReturn({ x: p.x, z: p.z + 0.2 });
  // the necklace starts inside the box, invisible until the lid lifts
  necklace.worn.visible = false;
  necklace.group.visible = true;
  giftBox.group.visible = true;
  giftBox.setOpen(0);
  audio.chime(783.99);
}

// Where the box is, and where the necklace should hover, in world space, at this instant.
function giftAnchors(outBox, outHold, outNeck) {
  const p = hero.root.position;
  const yaw = hero.root.rotation.y;
  // a point in front of her, at chest height: the box hangs there and the necklace rises to it
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  outBox.set(p.x + fx * 1.35, 1.5, p.z + fz * 1.35);
  // It turns in the air *in front of* her, not over her shoulder. The box opens at 1.35 m in front of her (the
  // fairy holds it at arm's length), and the necklace used to come back to 0.75 m -- i.e. back over her own
  // head, where a camera that wants to be in the garden cannot get within three metres of it, and a pendant at
  // three metres is nine pixels. Held out at 1.5 m it is in the open, on the camera's side of her: the shot can
  // stand 1.2 m away without going near the wall, and the stone fills the frame. From there it drops onto her
  // neck, which is a move of half a metre rather than a metre.
  // 1.62 m: her own eye level. At 2.05 it turned *above* both their heads, which put it in the same part of the
  // sky as the balloons and read as a decoration hanging from nothing. At her eye level it is being held out to
  // her, which is what is happening.
  // held a little to her side, away from him, so the chain is seen against the castle instead of across his face
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  outHold.set(p.x + fx * 1.5 + rx * 0.35, 1.62, p.z + fz * 1.5 + rz * 0.35);
  // where it settles: her own neck, in her body's frame (NECK_POSE in gift.js), converted to world
  outNeck.set(0, NECK_POSE.y, NECK_POSE.z);
  hero.dressSpace.localToWorld(outNeck);
  return { boxAt: outBox, holdAt: outHold, neckAt: outNeck };
}

function updateGift(dt) {
  // The necklace's own shimmer runs for the rest of the game, once she is wearing it.
  if (giftGiven && necklace) necklace.update(clock.elapsedTime, dt, 1, null);
  if (!gift || !introFairy) return;
  gift.t += dt;
  const t = gift.t;
  const beat = giftBeat(t);

  // the couple face the fairy while she presents, and the walk keys are theirs again at the end
  if (beat === 'present' && gift.beat !== 'present') {
    const box = giftBox.group.position;
    controls.faceToward(box.x, box.z);
  }
  if (GIFT_LINES[beat] && gift.lastLine !== beat) {
    gift.lastLine = beat;
    toast(GIFT_LINES[beat], 4200);
    audio.chime(659.25);
  }
  gift.beat = beat;

  // the necklace: in the box, through the air, then on her neck
  const anchors = giftAnchors(giftBoxAt, giftHoldAt, giftNeck);
  const pose = necklacePose(t, anchors);
  if (t < 9.8) {
    // Not on her yet: the *chain* lives in the world, in front of the couple. In the air its parent is the
    // scene, which has no scale, so the world size has to be set here -- and it has to be her body's scale,
    // because that is the size it will be the instant it is handed to her (and stays that size: no pop).
    if (necklace.group.parent !== scene) scene.add(necklace.group);
    necklace.group.position.set(pose.x, pose.y, pose.z);
    necklace.group.scale.setScalar(pose.scale * airScale());
    necklace.group.rotation.set(0.15, pose.spin, 0);
    necklace.group.visible = t >= 5.4;
  } else {
    // it settles on her neck: from here on the necklace is a part of her body, so it moves with her.
    // The chain is placed *exactly* where the flight aimed it (her neck, in her body's frame) with no
    // rotation of its own: the motion it still has is the pendant's swing, which the necklace's own
    // update eases into place.
    if (necklace.worn.parent !== hero.dressSpace) hero.dressSpace.add(necklace.worn);
    if (necklace.group.parent !== necklace.worn) necklace.worn.add(necklace.group);
    necklace.group.position.set(0, NECK_POSE.y, NECK_POSE.z);
    necklace.group.scale.setScalar(pose.scale);
    necklace.group.rotation.set(0, 0, 0);
    necklace.group.visible = true;
    necklace.worn.visible = true;
    gift.worn = true;
  }
  necklace.update(t, dt, gift.worn ? 1 : 0.55, gift.worn ? null : pose.swing ?? null);
  // the film needs to know where it is: the pendant's own world position, which is what has to be in focus
  // (the group's origin is the chain's centre, not the stone)
  necklace.group.updateWorldMatrix(true, true);
  (necklace.gem ?? necklace.group).getWorldPosition(giftCamNecklace);

  // The garden answers at 'glow': the castle's own lights come up to full, then settle. They are left at
  // 1, which is the state they are in for the whole game anyway, so there is nothing to put back.
  if (beat === 'glow') {
    const k = Math.min(1, (t - 11.6) / 0.9);
    world.castle.setLit(Math.min(1, 0.85 + 0.15 * k));
  }

  if (t >= GIFT_SECONDS) finishGift();
}

function finishGift() {
  if (!gift) return;
  controls?.setFilmRunning?.(false);
  giftGiven = true;
  gift = null;
  // the necklace stays exactly where it is: on her neck, forever
  if (necklace.worn.parent !== hero.dressSpace) hero.dressSpace.add(necklace.worn);
  if (necklace.group.parent !== necklace.worn) {
    necklace.worn.add(necklace.group);
    necklace.group.position.set(0, NECK_POSE.y, NECK_POSE.z);
  }
  necklace.group.visible = true;
  necklace.worn.visible = true;
  introFairy.attachGiftBox(null, null);
  giftBox.group.visible = false;
  giftBox.setOpen(0);
  toast(GIFT_AFTER, 6500);
  audio.fanfare();
  updatePrompt();
}

// The film's camera, blended over the walking camera. `giftCamFrom` is whatever the walking camera had
// on the frame the film began, so the very first blend frame is the same view with no jump; the film's own
// last pose is the walking camera's pose, so the way back has nothing to travel either.
function placeGiftCamera(dt) {
  if (!gift) return;
  const blend = giftCameraBlend(gift.t);
  if (!gift.fromCaptured) {
    // The pose the walking camera was at when the film began: the blend's starting point. Captured once
    // and then left alone -- re-reading it every frame would make the blend chase its own output.
    gift.fromCaptured = true;
    giftCamFrom.copy(camera.position);
    giftCamLookFrom.copy(giftCameraLookFrom());
    giftCamLook.copy(giftCamLookFrom);
  }
  // The film is framed against her real throat and against the *walking* camera it takes over from and hands
  // back to, both measured this frame. That camera's pose has to be the one the walk put there before the film
  // touched it: `giftWalkPose` is copied from it right after controls.update, never from the film's own
  // output, which would feed the film back into itself.
  const frame = giftCamera(gift.t, {
    x: hero.root.position.x,
    z: hero.root.position.z,
    yaw: hero.root.rotation.y,
    neckY: giftNeckY(),
    focusY: giftWalkPose.focusY,
    follow: giftWalkPose,
    // the castle's door faces +z: that is the direction that is actually out of the building
    outYaw: 0,
    // ...but the close-up has to see her *face*, and if she has turned round to look at the castle then those
    // two are opposite directions. `solid` is the game's own collision function: the film uses it to work out
    // which way round her front is reachable from, so it never ends up filming the back of her head.
    solid: (x, y, z) => isSolid(x, y, z, 0.22),
  },
  introFairy.returning ? introFairy.position : null,
  // where the necklace actually is this frame: in the box, in the air, or on her neck. From 5.4 s it is the
  // subject of the shot, so the film is pointed at it -- not at the couple, and not at the butterfly.
  giftCamNecklace,
  giftCamFrame);
  if (blend <= 0) return; // the walking camera has the view back: do not write over it
  // The film's own pose is checked against the castle the same way the walking camera's is: cast from the aim
  // point out and stop before the first wall. This is a backstop, not the composition -- the move is already
  // measured clear from everywhere the scene can start -- and it can only shorten the shot, never move it
  // somewhere else. See keepCameraClear.
  keepCameraClear(frame.position, frame.look, (x, y, z) => isSolid(x, y, z, 0.22), giftCamClear);
  camera.position.lerpVectors(giftCamFrom, giftCamClear, blend);
  giftCamLook.copy(giftCamLookFrom).lerp(frame.look, blend);
  camera.lookAt(giftCamLook);
  // the film's own whisper of roll, for the close shot
  camera.rotateZ(frame.roll * blend);
  // the soft aperture: a vignette while the film is tight on her, gone when it is wide
  setGiftVignette(frame.closeness * blend);
}

// How big her body is in the world, which is the size the necklace has to be while it is in the air.
const giftBodyScale = new THREE.Vector3();
function airScale() {
  return hero.dressSpace.getWorldScale(giftBodyScale).x || 1;
}

// Where her throat is in the world, this frame, straight off her own body.
const giftNeckWorld = new THREE.Vector3();
function giftNeckY() {
  giftNeckWorld.set(0, NECK_POSE.y, 0);
  hero.dressSpace.localToWorld(giftNeckWorld);
  return giftNeckWorld.y;
}

// The look target the follow camera is using right now, so the film's blend starts from the same frame.
const giftLookScratch = new THREE.Vector3();
function giftCameraLookFrom() {
  return controls?.focus || giftLookScratch.set(hero.root.position.x, 1.45, hero.root.position.z);
}

// A vignette drawn on the fx canvas, so the close shot has an aperture without a new render pass.
let giftVignetteShown = false;
function setGiftVignette(amount) {
  const on = amount > 0.02;
  if (on === giftVignetteShown && !on) return;
  giftVignetteShown = on;
  const el = document.getElementById('gift-vignette');
  if (!el) return;
  el.style.opacity = on ? String(Math.min(0.85, amount * 0.8)) : '0';
}

// The trigger, checked every frame: she has been inside the castle, and then she walks out of its front door.
// The exit is a crossing, not a position, so the room's side door -- and anything else that moves her about
// inside the building -- can no longer start the film.
function checkGift() {
  if (edition.present === false) return;
  updateFrontDoor();
  // While the trigger is not being watched, a crossing is still recorded -- but the *exit* is not: a dialog
  // opening while she is out on the path, or a film running, must not be mistaken for her walking out again.
  if (!started || gift || giftGiven || !introFairy || letterView || anyDialogOpen()) {
    leftThroughFrontDoor = false;
    return;
  }
  if (trips?.active) {
    leftThroughFrontDoor = false;
    return;
  }
  if (inHallNow()) {
    wasInsideCastle = true;
    return;
  }
  // the front door is the only way out, so her last crossing of it has to have been outward
  const outThroughTheFrontDoor = leftThroughFrontDoor && outOfHallNow();
  if (!giftReady({ wasInside: wasInsideCastle, isOutside: outThroughTheFrontDoor, alreadyGiven: giftGiven, sceneActive: !!gift })) return;
  beginGift();
}

// ---------- the flower shop at the end of the walk ------------------------

function nearFlowerShop() {
  if (!world?.flowers || !controls) return false;
  return world.flowers.isNear(controls.position.x, controls.position.z);
}

// The bouquet hangs off her free arm (the one on the side away from the boy), and the arm swings
// out to make room for it. Nothing here touches her dress: the roses sit in front of her shoulder.
function syncBouquet() {
  if (!hero) return;
  if (!bouquet) bouquet = createBouquet(hero.bouquetGroup);
  hero.setFlowerPose(Math.min(1, rosesBought / 3));
}

// Her flower arm's swing is folded into her own animation (see flowerArmPose and characters.js):
// one rose already takes the arm most of the way out of her side, so the stems never touch the
// dress. This only eases that pose in, so buying a rose does not snap her arm.
let bouquetPoseApplied = 0;
function updateBouquetPose(dt = 0.016) {
  if (!hero) return;
  const pose = flowerArmPose(rosesBought);
  const target = rosesBought > 0 ? Math.min(1, 0.55 + 0.45 * (rosesBought / 5)) : 0;
  bouquetPoseApplied += (target - bouquetPoseApplied) * Math.min(1, dt * 4);
  hero.setFlowerPose(bouquetPoseApplied);
  // the arm itself is posed in the walk cycle; the bouquet only needs its own steady tilt
  // the tilt always leans out to her side (negative), easing further out as the bouquet fills
  if (bouquet) bouquet.group.rotation.z = -0.3 - pose.sway * bouquetPoseApplied;
}

function buyFlower() {
  if (!world?.flowers || reflection) return;
  const result = world.flowers.shop.buy();
  if (result.index < 0) {
    toast(SHOP_EMPTY_LINE, 4000);
    return;
  }
  rosesBought += 1;
  syncBouquet();
  // the rose she keeps is the one she took off the counter: same colour, so the bunch ends up mixed
  const picked = ROSE_COLOURS[(result.index >= 0 ? result.index : 0) % ROSE_COLOURS.length];
  const rose=bouquet.add({ petalColor: picked.petal });
  if(nightEdition){
    hero.celebrate();
    const source=hero.root.getObjectByName('Mahshid_Steampunk_GLTF')?.getObjectByName('Hand_L');
    if(source){
      const origin=new THREE.Vector3(),end=rose.position.clone(),begin=performance.now();
      function offer(now){
        const k=THREE.MathUtils.smoothstep(now-begin,150,1120);
        source.getWorldPosition(origin);
        bouquet.group.worldToLocal(origin);
        rose.position.lerpVectors(origin,end,k);
        rose.position.y+=.21*Math.sin(Math.PI*k);
        if(k<1) requestAnimationFrame(offer);
      }
      offer(begin);
    }
  }
  toast(buyLine(rosesBought), 3200);
  audio.chime([523.25, 587.33, 659.25, 783.99, 880][Math.min(rosesBought, 5) - 1] || 880);
  world.burstHearts(new THREE.Vector3(world.flowers.centre.x, 1.5, world.flowers.centre.z + 0.4), 3);
  updatePrompt();
}

/** She may walk into a magic frame on foot: nothing else has her (a dialog, the letter, a film, a dance, the bike). */
function mayWalkIntoFrame() {
  return started && !anyDialogOpen() && !glitch && !letterView && !birds?.showing && !hero.danceName?.() && !riding;
}

function updatePrompt() {
  if (!started || anyDialogOpen() || letterView || glitch || birds?.showing || lantern?.flying) {
    dom.prompt.hidden = true;
    return;
  }
  if (trips?.active) {
    // in a memory (or on the way in or out): only what the place offers -- its seat, and the golden frame home
    nearFrame = -1;
    const p = trips.prompt();
    promptTarget = p ? { type: 'trip' } : null;
    if (p) setEmojiText(dom.promptLabel, p.label, edition.surprise?.emojiBase ?? '');
    dom.prompt.hidden = !promptTarget;
    return;
  }
  nearFrame = nearestFrame();
  const pc = nearbyComputer();
  const wish = !riding && lantern?.prompt();
  if (wish) {
    // the crate on the square round the fountain
    promptTarget = { type: 'lantern' };
    setEmojiText(dom.promptLabel, wish, edition.surprise?.emojiBase ?? '');
  } else if (riding || nearBike()) {
    promptTarget = { type: 'bike' };
    dom.promptLabel.textContent = riding ? 'پیاده شدن' : 'سوار موتور بشیم 🏍️';
  } else if (benchSeated || controls.isNear(GARDEN_BENCH.x, GARDEN_BENCH.z, 2.5)) {
    promptTarget = { type: 'bench' };
    dom.promptLabel.textContent = benchSeated ? 'بلند شدن' : 'کنار هم بشینیم';
  } else if (nearFlowerShop()) {
    promptTarget = { type: 'flowers' };
    const left = world.flowers.shop.remaining;
    dom.promptLabel.textContent = left > 0
      ? `خریدن گل (${formatNumber(left)} تا مانده)`
      : 'گل‌های فروخته‌شده';
  } else if (pc) {
    promptTarget = { type: 'computer', pc };
    dom.promptLabel.textContent = pc.label;
  } else if (nearVideoScreen()) {
    promptTarget = { type: 'video' };
    dom.promptLabel.textContent = 'دیدن ویدیو بزرگ‌تر';
  } else if (nearFrame >= 0 && trips?.has(world.frames[nearFrame].memory.id) && !hero.danceName?.()) {
    // a walk-in frame: the prompt goes in (a tap on the photo still opens it in the viewer)
    promptTarget = { type: 'enter', index: nearFrame };
    setEmojiText(dom.promptLabel, edition.trips.enter, edition.surprise?.emojiBase ?? '');
  } else if (nearFrame >= 0) {
    promptTarget = { type: 'frame', index: nearFrame };
    dom.promptLabel.textContent = `دیدن خاطره‌ی ${formatNumber(nearFrame + 1)}`;
  } else if (nearEnvelope()) {
    promptTarget = { type: 'envelope' };
    dom.promptLabel.textContent = envelope?.isOpen ? 'خواندن نامه' : 'باز کردن نامه';
  } else {
    promptTarget = null;
  }
  dom.prompt.hidden = !promptTarget;
}

function interact() {
  if (!promptTarget || reflection || mapHud?.expanded) return;
  if (promptTarget.type === 'bike') {
    toggleRide();
  } else if (promptTarget.type === 'bench') {
    toggleBench();
  } else if (promptTarget.type === 'frame') {
    openMemory(promptTarget.index);
  } else if (promptTarget.type === 'enter') {
    if (!anyDialogOpen() && !glitch && !letterView && !birds?.showing) trips?.enter(world.frames[promptTarget.index]);
  } else if (promptTarget.type === 'trip') {
    trips?.interact();
  } else if (promptTarget.type === 'envelope') {
    openEnvelope();
  } else if (promptTarget.type === 'computer') {
    useComputer(promptTarget.pc);
  } else if (promptTarget.type === 'video') {
    openVideo();
  } else if (promptTarget.type === 'flowers') {
    buyFlower();
  } else if (promptTarget.type === 'lantern') {
    if (!anyDialogOpen() && !glitch && !letterView && !birds?.showing) lantern?.open();
  }
}
dom.promptBtn.addEventListener('click', interact);

// With the mouse captured (edition.mouseLook) a click is "do it": the prompt's action, or the frame in the middle
function lockedClick() {
  if (!started || anyDialogOpen() || letterView || glitch) return;
  if (promptTarget) interact();
  else tapFrame(new THREE.Vector2(0, 0));
}
// The mouse stays captured only while she is walking: not before the start, not under a dialog, not while
// the letter has the camera (the rescue game is played before `started`). Hoisted: the controls are made in the start-up block.
function lookBlocked() {
  return !started || mapHud?.expanded || !!reflection || anyDialogOpen() || !!letterView || !!glitch;
}
function releaseLook() {
  if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock?.();
}
function lookLockChanged(on) {
  document.body.classList.toggle('look-locked', on);
  if (on && lookHintShown < 1) {
    lookHintShown += 1;
    toast('موس رو تکون بده تا دوربین بچرخه · کلیک = دکمه‌ی پایین صفحه · Esc موس رو آزاد می‌کنه', 4200);
  } else if (!on && started && !anyDialogOpen() && lookHintShown < 3) {
    lookHintShown += 1;
    toast('برای چرخوندن دوربین با موس، یه بار روی صفحه کلیک کن', 2600);
  }
}

window.addEventListener('keydown', (event) => {
  if (!started || reflection || mapHud?.expanded || anyDialogOpen() || candleShow?.active) return;
  if (birds?.showing) {
    // the birds' film has the screen; Esc, Enter or Space skip it
    if (['Escape', 'Enter', 'Space'].includes(event.code)) { event.preventDefault(); birds.skip(); }
    return;
  }
  if (letterView || glitch) return; // the letter (or the surprise) has the screen: keys wait until it has let go
  if (lantern?.flying) return; // and so does a wish lantern in the air
  if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return;
  if (trips?.busy) {
    // the way into a photo or back out of it is playing: Esc, Enter or Space skip it
    if (['Escape', 'Enter', 'Space'].includes(event.code)) { event.preventDefault(); trips.skip(); }
    return;
  }
  if (trips?.active && event.code === 'Escape') { event.preventDefault(); trips.leave(); return; }
  if (event.code === 'KeyF' && benchSeated && birds?.with) {
    event.preventDefault();
    birds.feed(); // a handful of seeds for Joli and Boomer
  } else if (event.code === 'KeyE') {
    event.preventDefault();
    interact();
  } else if (event.code === 'KeyG') {
    event.preventDefault();
    toggleHold();
  } else if (event.code === 'KeyR') {
    event.preventDefault();
    cycleDance();
  } else if (event.code === 'KeyH') {
    openDialog(dom.help);
  }
});

// ---------- HUD ----------------------------------------------------------

// ---------- hand holding and dances ---------------------------------------

let coupleUiKey = '';
function syncCoupleUi() {
  if (!hero) return;
  const copy = edition.interactionCopy ?? {};
  const holding = hero.isHolding();
  const dance = hero.danceName();
  const key = `${holding}|${dance}`;
  if (key === coupleUiKey) return;
  coupleUiKey = key;
  dom.holdBtn.textContent = holding
    ? (copy.holdReleaseLabel ?? 'ول کن')
    : (copy.holdLabel ?? 'دست بگیر');
  dom.holdBtn.setAttribute('aria-pressed', String(holding));
  dom.danceBtn.textContent = dance
    ? `${copy.danceActivePrefix ?? 'رقص: '}${dance}`
    : (copy.danceLabel ?? 'رقص');
  dom.danceBtn.setAttribute('aria-pressed', String(!!dance));
}

function toggleHold() {
  if (!hero || trips?.busy) return;
  // The birthday guest page keeps both friends in the scene; other guest houses still have one character only.
  if (house.person && edition.keepPair !== true) {
    toast(edition.interactionCopy?.holdUnavailable ?? 'اینجا تنها قدم می‌زنی ✨', 2200);
    return;
  }
  if (riding) { toast('دستاش به فرمونه 🏍️', 2000); return; }
  const on = hero.toggleHolding();
  const copy = edition.interactionCopy ?? {};
  toast(on ? (copy.holdOn ?? 'دستش را گرفت') : (copy.holdOff ?? 'دستش را رها کرد'), 2200);
  syncCoupleUi();
}

function cycleDance() {
  if (!hero) return;
  // Only editions that keep both characters can offer this pair interaction on the guest route.
  if (house.person && edition.keepPair !== true) {
    toast(edition.interactionCopy?.danceUnavailable ?? 'رقص دو نفره است؛ اینجا تنهایی ✨', 2200);
    return;
  }
  if (trips?.busy) return;
  if (benchSeated || trips?.seated) { toast('برای رقص اول از نیمکت بلند شو ✨'); return; }
  if (riding) { toast('برای رقص اول از موتور پیاده شو ✨'); return; }
  const name = hero.nextDance();
  const copy = edition.interactionCopy ?? {};
  toast(name
    ? `${copy.danceStartLead ?? 'رقص'} «${name}»${copy.danceStartSuffix ?? ''}`
    : (copy.danceOff ?? 'رقص تمام شد'), 2600);
  syncCoupleUi();
}

dom.holdBtn.addEventListener('click', toggleHold);
dom.danceBtn.addEventListener('click', cycleDance);

$('#letter-btn').addEventListener('click', () => openDialog(dom.letter));
// Read from the bar's chip (no envelope camera): closing it is "the letter has been read" for the birds too. From the
// envelope, the camera's way back fires it instead (letterView, in frame()), once the view is hers again.
dom.letter.addEventListener('close', () => { if (!letterView) birds?.event('letter'); });

// A solo guest edition without a letter does not offer the letter, hand-holding or pair dances. The birthday
// route has its own letter and keeps both friends, so it returns here without hiding those controls.
function hideGuestButtons() {
  if (house.letter) return;
  // The help card lists E as "the frames and the envelope at the end of the hall"; a guest has no envelope.
  const envelopeLine = [...document.querySelectorAll('#help-dialog .help-list li')]
    .find((li) => li.textContent.includes('پاکت'));
  if (envelopeLine) {
    envelopeLine.innerHTML = '<kbd>E</kbd> نزدیک قاب‌ها، تعامل را شروع می‌کند';
  }
  // The two lines about taking her hand and dancing: there is nobody beside them to do either with.
  [...document.querySelectorAll('#help-dialog .help-list li')].forEach((li) => {
    if (li.textContent.includes('دست') || li.textContent.includes('رقص')) li.hidden = true;
  });
  ['#letter-btn', '#hold-btn', '#dance-btn'].forEach((sel) => {
    const btn = $(sel);
    if (btn) btn.hidden = true;
  });
}
hideGuestButtons();

function setMusicUi() {
  dom.musicBtn.setAttribute('aria-pressed', String(audio.musicOn));
  dom.musicBtn.classList.toggle('is-off', !audio.musicOn);
}
dom.musicBtn.addEventListener('click', () => {
  audio.setMusic(!audio.musicOn);
  setMusicUi();
});

// ---------- joystick (touch) ----------------------------------------------
// edition.stickLeft: the stick goes under the left thumb (style.css), so the right one is free to drag the view
document.body.classList.toggle('stick-left', !!edition.stickLeft);

const JOY_RADIUS = 56;
let joyPointer = null;
function joyMove(event) {
  const rect = dom.joystick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = event.clientX - cx;
  let dy = event.clientY - cy;
  const len = Math.hypot(dx, dy);
  if (len > JOY_RADIUS) {
    dx = (dx / len) * JOY_RADIUS;
    dy = (dy / len) * JOY_RADIUS;
  }
  dom.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  let x = dx / JOY_RADIUS;
  let y = -dy / JOY_RADIUS;
  const dead = 0.14;
  if (Math.abs(x) < dead) x = 0;
  if (Math.abs(y) < dead) y = 0;
  controls?.setJoystick(x, y, true);
}
function joyEnd() {
  joyPointer = null;
  dom.knob.style.transform = 'translate(0, 0)';
  controls?.setJoystick(0, 0, false);
}
dom.joystick.addEventListener('pointerdown', (event) => {
  joyPointer = event.pointerId;
  dom.joystick.setPointerCapture(event.pointerId);
  joyMove(event);
});
dom.joystick.addEventListener('pointermove', (event) => {
  if (event.pointerId === joyPointer) joyMove(event);
});
dom.joystick.addEventListener('pointerup', (event) => {
  if (event.pointerId === joyPointer) joyEnd();
});
dom.joystick.addEventListener('pointercancel', joyEnd);

// Jump button for touch screens: one tap, one jump
dom.jump.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  controls?.jump();
});

// ---------- start --------------------------------------------------------

function setFormError(message) {
  dom.error.textContent = message;
  dom.error.hidden = !message;
}

  dom.setup.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!renderer || starting) return;
  const { patch } = readForm();
  setFormError('');
  const state = store.set(patch);
  audio.unlock();
  // Fall to a dark curtain first, so the camera's swing to the tour happens out of sight
  starting = true;
  if(nightEdition){start(state);return;}
  dom.curtain.classList.add('is-on');
  window.setTimeout(() => {
    start(state);
    // Lift the curtain while the camera glides into the tour
    window.setTimeout(() => dom.curtain.classList.remove('is-on'), 200);
  }, 850);
});

function start(state) {
  started = true;
  // the click that started the game is still a user gesture, so the mouse can be captured right away
  if (edition.mouseLook) controls?.lockLook();
  townVisited = false;
  audio.unlock();
  if (edition.id === 'nocturnal-think') audio.ambience('rain');
  setMusicUi();

  // The guest house is not theirs: its HUD keeps the line its page gives it, and never their names.
  if (edition.hudSubtitle) dom.hudSub.textContent = edition.hudSubtitle;
  else if (house.person) dom.hudSub.textContent = 'برای مهمان‌ها';
  else dom.hudSub.textContent = `از طرف ${state.fromName} برای ${state.toName}`;
  if (world) world.setDedication(state.dedication);
  // A guest opens on the castle, so the song starts with the visit itself. The family's house starts it at the
  // gate of their 2-D game, which a guest never plays.
  if (!house.rescue) audio.startSong();
  setHerDress(state.avatarColor);
  // Which way round the two walk in. A guest's choice, so it is applied here as well as on the tap that made
  // it: the second character is beside her right hand unless the visitor chose to walk in as him.
  if (house.person) setSceneSwap(selectedPerson === 'him');
  fillLetter(state);
  if (envelope) envelope.setNames(state.fromName, state.toName, letterParagraphs);

  // Glide from the intro view into the follow camera: both the position and the look target
  transition = { from: camera.position.clone(), lookFrom: introLook.clone(), elapsed: 0, duration: 1.8 };

  dom.intro.classList.add('is-leaving');
  dom.hud.hidden = false;
  dom.joystick.hidden = !coarse;
  dom.jump.hidden = !coarse;
  window.setTimeout(() => {
    dom.intro.hidden = true;
  }, 900);
  const touchHint = edition.stickLeft ? 'با جوی‌استیک سمت چپ راه برو · با انگشت راست صفحه رو بکش تا دوربین بچرخه' : 'با جوی‌استیک پایین صفحه حرکت کن';
  toast(coarse ? touchHint : 'با W A S D حرکت کن و با E نزدیک قاب‌ها بشو', 4200);
  if (edition.id === 'nocturnal-think') {
    window.setTimeout(() => toast('برفی و پشمک همراهتان می‌آیند؛ نزدیکشان شوید و رویشان بزنید تا نوازش شوند 🐾', 3600), 4500);
  }
}

store.subscribe((state) => {
  if (world) world.setDedication(state.dedication);
});

// Plaque text: draw once fonts are ready so Persian renders correctly
if (world) {
  const draw = () => {
    world.setDedication(store.get().dedication);
    if (envelope) envelope.setNames(store.get().fromName, store.get().toName, letterParagraphs);
  };
  document.fonts.ready.then(draw);
  document.fonts.load('800 96px "Vazirmatn Variable"').then(draw, draw);
  document.fonts.load('400 84px "Lalezar"').then(draw, draw);
}

// ---------- intro camera -------------------------------------------------

// The intro is a flight: the camera swoops down from high above the castle to the gate
// over INTRO_FLIGHT seconds of real time, then settles into the hover view.
const INTRO_FLIGHT = 8;
const INTRO_FROM = new THREE.Vector3(0, 42, 96);
const INTRO_TO_Z = 10.5;
const INTRO_LOOK_FROM = new THREE.Vector3(0, 18, 0);
const INTRO_LOOK_TO = new THREE.Vector3(0, 3.6, -2);

function easeInOutCubic(p) {
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

function introCamera(t) {
  const p = Math.min(1, t / INTRO_FLIGHT);
  const e = easeInOutCubic(p);
  const hover = Math.sin(t * 0.14) * 0.9;
  const endX = Math.sin(hover) * 8.5;
  // A sweeping arc to the side while descending, then the gentle hover
  const arc = Math.sin(p * Math.PI) * -14;
  camera.position.set(
    THREE.MathUtils.lerp(0, endX, e) + arc,
    THREE.MathUtils.lerp(INTRO_FROM.y, 2.6, e) + Math.sin(t * 0.3) * 0.2 * e,
    THREE.MathUtils.lerp(INTRO_FROM.z, INTRO_TO_Z, e),
  );
  const look = INTRO_LOOK_FROM.clone().lerp(INTRO_LOOK_TO, e);
  if(nightEdition){
    // Leave the player selector in control of the final handoff.
    const arrival=THREE.MathUtils.smoothstep(p,.44,1);
    camera.position.lerp(new THREE.Vector3(1.9,2.1,LAYOUT.spawn.z+5.25),arrival);
    look.lerp(new THREE.Vector3(0,1.3,LAYOUT.spawn.z),arrival);
  }
  introLook.copy(look);
  camera.lookAt(look);
  return p;
}

// Fairy dust fades in during the flight and out once the game starts; the fairy with her letter flies the flight with the camera
function updateSparkles(t, dt, p) {
  const target = started ? 0 : Math.min(1, p * 2.5);
  introSparkleLevel += (target - introSparkleLevel) * Math.min(1, dt * 2.5);
  introSparkles?.update(t, dt, introSparkleLevel);
  introFairy?.update(t, dt, p, started, camera);
}

function updateIntro(t, dt) {
  const p = introCamera(t);
  updateSparkles(t, dt, p);
  if (introStoryBridge) {
    introStoryBridge.update(p, performance.now());
    if (p >= 1) introStoryBridge = null;
  }
  world.castle.setLit(p);

  if (!introFired && t > 2.6) {
    introFired = true;
    fx.show(9, 0.55);
  }
  if (!introReady && p >= 1) {
    introReady = true;
    world.castle.setLit(1);
    dom.intro.classList.remove('flight-only'); // the names form and enter button appear now
    dom.intro.classList.add('is-ready');
    fx.show(5, 0.7);
  }
}

// ---------- resize & loop -------------------------------------------------

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 66 : 55;
  camera.updateProjectionMatrix();
  if (renderer) renderer.setSize(w, h, false); // setSize keeps the current pixel ratio
}
window.addEventListener('resize', onResize);

// The A/B switch for the frame-rate work (see src/perf.js). It does nothing unless the URL asks for it.
showPerfBadge();

// `?perf=hud` / `?perf=half`: where the frame actually goes, measured on the machine that is running it.
// Null (and free) unless the URL asks.
const frameCost = perf.hud ? createFrameCost() : null;

// ---------- adaptive resolution --------------------------------------------

function adaptQuality(dt) {
  // The decision itself is in src/quality.js, where it can be tested: it targets 60 fps, steps down after
  // 0.6 s of slow frames and up after 2.5 s of fast ones, and ignores a single long frame as a hitch.
  const scale = quality.update(dt);
  if (scale === null) return;
  renderer.setPixelRatio(scale);
}

// ---------- Joli and Boomer (edition.birds, src/birds.js) ------------------------------------------------------
// Every frame, after the walking camera is placed: they are told where she is and what is going on, and while
// their film runs its camera is mixed over the walking one (all of it from a moment after the start to a moment
// before the end, so it eases in and hands back).
const birdCamPos = new THREE.Vector3();
const birdCamLook = new THREE.Vector3();
const birdCatPos = new THREE.Vector3();
const birdShoulders = [new THREE.Vector3(), new THREE.Vector3()];
function placeBirds(dt) {
  if (!hero) return;
  const { x, y, z } = hero.root.position;
  if (birdHeadY === null) {
    hero.root.updateMatrixWorld(true);
    // the top of her head, not of her tiara (measured: 1.87 with it, the head itself about a quarter metre lower)
    birdHeadY = Math.min(1.8, Math.max(1, hero.measure().princessTop - y - 0.25));
  }
  // which side of her Danial is, so they perch on her and not on him
  const boy = hero.root.getObjectByName('boy');
  let away = null;
  if (boy?.visible && !riding) {
    boy.getWorldPosition(birdCatPos);
    const dx = x - birdCatPos.x;
    const dz = z - birdCatPos.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.3 && d < 3) away = { x: dx / d, z: dz / d };
  }
  const busy = riding || benchSeated || !!gift || !!letterView || !!glitch || anyDialogOpen() || !!trips?.active;
  const c = {
    x, z,
    yaw: hero.drawnFacing?.() ?? hero.root.rotation.y,
    // on the bike her head is higher; sitting on the bench, lower
    headY: y + birdHeadY + (riding ? 0.35 : 0) - (benchSeated || trips?.seated ? 0.42 : 0),
    riding,
    seated: benchSeated,
    // where the seeds go when she feeds them: the ground in front of the bench (it faces the castle, -z)
    feedSpot: benchSeated ? { x: GARDEN_BENCH.x, y: 0, z: GARDEN_BENCH.z - 1.0 } : null,
    away,
    busy,
    // the two of them dancing (the dance button): Joli and Boomer dance round them, on the music's beat
    dancing: !riding && !benchSeated && !!hero.danceName?.(),
    beat: audio.beat,
    bpm: edition.music?.bpm,
    // the tops of her sleeves, for a bird to stand on (only she has them: a guest house has no birds)
    shoulders: birds.with && hero.perchPoints ? hero.perchPoints(birdShoulders) : null,
    quiet: !!letterView || !!glitch || anyDialogOpen(),
    cameraPos: camera.position,
    aspect: camera.aspect,
  };
  birds.update(dt, c);
  const shot = birds.shot(c);
  if (shot && shot.blend > 0) {
    const followLook = controls.focus;
    camera.position.lerp(birdCamPos.set(shot.pos.x, shot.pos.y, shot.pos.z), shot.blend);
    camera.lookAt(followLook.lerp(birdCamLook.set(shot.look.x, shot.look.y, shot.look.z), shot.blend));
  }
  if (!birds.with) return;
  // the moments they have something to say about
  const room = LAYOUT.room;
  if (room ? x < room.x1 - 0.3 && x > room.x0 && z > room.z0 && z < room.z1
    : LAYOUT.privateRooms.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) birds.event('room');
  if (riding) birds.event('ride');
  if (benchSeated) birds.event('bench');
  if (trips?.inside && !trips.busy) birds.event('trip');
  if (!trips?.active && cats?.group.visible && cats.group.children.some((cat) => cat.visible && cat.getWorldPosition(birdCatPos).distanceTo(hero.root.position) < 2.2)) {
    birds.event('cats');
  }
}

const clock = new THREE.Clock();
const audioForward = new THREE.Vector3();
// The castle entrance, see buildWorld (the front doors are centred on this z)
const DOOR_Z = 0.12;
let lastDoorZ = null;

const grassBoyPosition = new THREE.Vector3();
const grassCatPositions = [new THREE.Vector3(), new THREE.Vector3()];
const grassActors = [];
function frame() {
  requestAnimationFrame(frame);
  const realDt = clock.getDelta();
  const dt = Math.min(0.05, realDt);
  const t = clock.elapsedTime;
  // Before any early return: the overlay measures the loop as it is, whether or not this frame draws the
  // world (the rescue game and the gate have their own screens). It is given the *unclamped* interval, so a
  // frame that took 200 ms is reported as 200 ms.
  const frameStart = performance.now();
  if (frameCost) frameCost.end(realDt * 1000);
  if (!renderer) return;
  if (rescueActive) return; // the rescue game is on screen
  if(nightEdition) {
    const free=started && !transition && !ending && !reflection && !glitch && !letterView && !anyDialogOpen() && !candleShow?.active && !birds?.showing && !trips?.active && !gift;
    mapHud.draw(t,free,hero,world,motorbike?.group,cats?.group);
    const quiet = letterView || reflection || anyDialogOpen() || benchSeated || nearFlowerShop();
    audio.musicLevel(ending ? 0 : quiet ? .22 : riding ? .78 : .62);
  }
  if(reflection){
    reflection.update(Math.min(realDt,.15));
    zoneCull?.update();
    renderer.render(scene,camera);
    return;
  }
  if (ending) {
    ending.update(Math.min(realDt, 0.5));
    if (ending) {
      zoneCull?.update();
      renderer.render(scene, camera);
      return;
    }
  }
  gothicNight?.update(dt, t, started);

  if (started) {
    // The letter's camera. While it is moving, or while the letter is open, the follow camera is not
    // asked for a view of its own: this is the one scene in the house that is watched, not walked
    // through. When the reader closes, the follow camera takes the view back with the same ease.
    // The present's camera. While the film owns the view, the follow camera still updates underneath it
    // (so its own easing never jumps when the film hands back) but the camera is placed by the film.
    // the candle show has the camera too: while it runs, the follow camera is only kept up to date
    if ((!letterView || letterView.phase === 'out') && !candleShow?.active) controls.update(dt);
    else releaseLook();
    if (candleShow && !candleShow.done && !candleShow.active && !letterView && !transition
        && controls.position.z < -0.35 && world.frontDoorOpen) candleShow.start(camera, t);
    updateBike(dt);
    if (gift) recordWalkPose();
    placeGiftCamera(dt);
    // The letter's own clock is behind the camera's: it only starts when onOpened fires, so the wax
    // breaks before the camera has finished arriving and the paper comes out under it, not after it.
    if (started && envelope && !envelope.isOpen && !envelope.isBusy) envelope.update(t, dt);
    if (letterView) {
      const v = letterView;
      v.elapsed += dt;
      const k = Math.min(1, v.elapsed / v.duration);
      const e = k * k * (3 - 2 * k);
      if (v.phase === 'in') {
        camera.position.lerpVectors(v.fromPos, v.toPos, e);
        camera.lookAt(new THREE.Vector3().lerpVectors(v.fromLook, v.toLook, e));
        if (k >= 1) { v.phase = 'hold'; v.elapsed = 0; }
      } else if (v.phase === 'hold') {
        // Hold the pose we arrived at and wait for the reader to close. The reader only opens at the end
        // of the opening, which is after the camera has arrived, so "the dialog is not open yet" is not
        // the same as "the reader has been closed": the camera must wait until it has seen it open.
        camera.position.copy(v.toPos);
        camera.lookAt(v.toLook);
        if (dom.letter.open) v.seen = true;
        else if (v.seen) {
          v.phase = 'out';
          v.elapsed = 0;
          v.fromPos = camera.position.clone();
          v.fromLook = v.toLook.clone();
        }
      } else {
        // 'out': controls.update has just placed the follow camera, so ease from the held pose to it
        camera.position.lerpVectors(v.fromPos, camera.position.clone(), e);
        camera.lookAt(new THREE.Vector3().lerpVectors(v.fromLook, controls.focus, e));
        if (k >= 1) { letterView = null; birds?.event('letter'); }
      }
    }
    if (candleShow?.active) {
      if (candleShow.updateCamera(dt, t, camera)) {
        transition = { from: camera.position.clone(), lookFrom: candleShow.lastLook.clone(), elapsed: 0, duration: 1.6 };
      }
    }
    if (transition && !letterView) {
      transition.elapsed += dt;
      const k = Math.min(1, transition.elapsed / transition.duration);
      const e = k * k * (3 - 2 * k);
      // controls.update has just placed the follow camera; blend from the intro view to it
      const follow = camera.position.clone();
      camera.position.lerpVectors(transition.from, follow, e);
      camera.lookAt(new THREE.Vector3().lerpVectors(transition.lookFrom, controls.focus, e));
      // after the candle show, the hand-back never cuts across the cake
      if (candleShow?.done) candleShow.keepClear(camera.position);
      if (k >= 1) transition = null;
    }
    if (birds) placeBirds(dt);
    // walking into a photo: after the follow camera and the birds' film, so its own camera has the last word
    if (trips) trips.update(dt, t);
    // a wish lantern in the air has the camera after that (it never flies while she is in a memory)
    if (lantern) lantern.update(dt, t);
  } else if (introPlaying) {
    updateIntro(t - introT0, dt);
  } else {
    // Landing page: the castle stays still in its final view until the rescue is over
    if (!introSettled) {
      introSettled = true;
      dom.intro.classList.add('is-ready');
      world.castle.setLit(1);
    }
    introCamera(INTRO_FLIGHT);
  }
  if (started) updateSparkles(t, dt, 1);

  if (started) world.updateDoors(dt, hero.root.position.x, hero.root.position.z);
  // The photos are all downloading already, and the room's clip plays from the world's own update when the
  // couple is near its screen (see the video's shouldPlayVideo in src/world.js) -- nothing to tick here.
  updateBouquetPose(dt);
  // The couple stands still while the letter is being opened and read, and so do the effects that
  // follow their feet: they follow the couple's movement, not the camera's.
  const frozen = !!letterView && letterView.phase !== 'out';
  const walking = started && controls.moving && !frozen;
  hero.animate(dt, t, walking, controls.airborne);
  // In a memory, the castle's own followers wait where they are: the cats, the trail, the sparkles and the
  // footprints all live in the castle, and would otherwise run (or draw a line) across to the place and back.
  const away = !!trips?.inside;
  if (!away) cats?.update(dt, t, hero, started, benchSeated, { intro: introPlaying, doorOpen: world.frontDoorOpen });
  if(nightEdition && started){
    crow ??= createCrow(scene,hero,world,audio,toast);
    crow.update(dt,t,walking,away || riding || frozen || !hero.root.visible,cats?.group);
  }
  syncCoupleUi();
  if (!away) {
    trail?.update(dt, hero.root.position, walking, camera);
    houseSparkles?.update(dt, hero.root.position, walking);
    world?.rugGlint?.update(dt, t, hero.root.position, walking);
    world?.stoneGlint?.update(dt, t, hero.root.position, walking);
    footprints?.update(dt, hero, walking);
  }
  envelope?.update(t, dt);
  grassActors.length = 0;
  if (started) {
    grassActors.push(hero.root.position);
    const boy = hero.root.getObjectByName('boy');
    if (boy) grassActors.push(boy.getWorldPosition(grassBoyPosition));
    if (cats?.group.visible) cats.group.children.forEach((cat, i) => {
      if (i < grassCatPositions.length && cat.visible) grassActors.push(cat.getWorldPosition(grassCatPositions[i]));
    });
  }
  world.update(t, dt, started ? nearFrame : -1, started ? hero.root.position : null, grassActors);
  decor?.update(t, dt, hero.root.position, started && controls.moving, started && controls.airborne);
  // walking through the castle door: a crystal flash and petals
  if (started && !rescueActive) {
    const hz = hero.root.position.z;
    if (lastDoorZ !== null && Math.abs(hero.root.position.x) < LAYOUT.doorHalfWidth && (lastDoorZ - DOOR_Z) * (hz - DOOR_Z) < 0) {
      decor?.doorBurst();
    }
    if(nightEdition && !reflected && !riding && !trips?.active && !letterView && !transition && !candleShow?.active
       && firstExit(lastDoorZ,hz,hero.root.position.x,LAYOUT.doorHalfWidth,DOOR_Z)){
      reflected=true;
      releaseLook();
      const ui=[dom.hud,dom.joystick,dom.jump,dom.prompt];
      const saved=ui.map(el=>el.hidden);
      ui.forEach(el=>el.hidden=true);
      reflection=futurePool({scene,camera,renderer,hero,controls,audio,finish(){
        reflection=null;
        ui.forEach((el,i)=>el.hidden=saved[i]);
      }});
      lastDoorZ=hz;
      return;
    }
    lastDoorZ = hz;
  }
  if (started) updatePrompt();
  if (started && trips) trips.hall(dt, t, hero.root.position);
  // (the town, the present and the surprise each wait while she is in a photo: see trips?.active in them)
  if (started) checkTownWalk();
  if (started) checkGift();
  if (started) updateGift(dt);
  if (started) checkSurprise(dt);

  birds?.overlay(camera);
  adaptQuality(dt);
  // the castle's far side of the front doorway, only as much of it as can be seen through it (src/zone-cull.js)
  if (!trips?.scene) zoneCull?.update();
  if (started) {
    camera.getWorldDirection(audioForward);
    audio.setListener(camera.position, audioForward, camera.up);
  }
  // in a memory, the place is its own scene (its own sky, light and fog): the castle is not drawn at all
  if (trips?.scene) renderer.render(trips.scene, camera);
  else if (frameCost) frameCost.measureDraw(() => renderer.render(scene, camera), frameStart);
  else renderer.render(scene, camera);
  // the hack tears up a copy of the frame just drawn (it has to be read in the same task as the render)
  if (glitch) glitchFx?.draw(renderer.domElement);
}

if (renderer && frameCost) {
  frameCost.mount();
  frameCost.attach(renderer, quality);
  if (perf.half) frameCost.startComparing();
}

if (renderer) {
  world.setDedication(store.get().dedication);
  onResize();
  frame();
}

// The how-to page opens first. Its start button begins the rescue straight away;
// the intro, then the names form and the enter button come after the rescue.
if (house.rescue && edition.id === 'nocturnal-think') {
  // This birthday edition opens with a short chart prelude. The Teams-style story interrupts it; after
  // their two safe actions, one shared tap carries both friends straight from the glitch into the castle.
  // There is no chart winner screen, and the chart never returns after the interruption.
  rescueActive = true;
  audio.preloadSong();
  rescue = createChartDuel({
    portraits: NOCTURNAL_PERSON_ART,
    // Unlock on the shared portal tap so browser autoplay rules still allow the castle music to start.
    // The golden route begins in the glitch and hands directly into the castle flight.
    onDeparture() {
      audio.unlock();
      audio.musicLevel(0);
      audio.startSong();
      window.setTimeout(() => audio.musicLevel(.62), 500);
      setMusicUi();
    },
    onDone(quick, handoff) {
      finishRescue(quick, handoff);
    },
  });
  if (import.meta.env.DEV) window.__rescue = rescue;
} else if (house.rescue) {
  showHowTo({
    onPersonSelect(who) {
      chooseGuestCharacter(who);
    },
    onStart() {
      audio.unlock();
      beginRescue();
    },
  });
} else {
  // The guest house opens on its start screen: no instructions card, no 2-D game, no gate.
  beginRescue();
}

// Dev-only hook for automated checks
if (import.meta.env.DEV) {
  // `scene`, `renderer` and `world` are here for measurements taken from outside the page (the same
  // reason the rest of this hook exists): a frame-rate change has to be proved, not assumed.
  window.__home = { audio, controls, camera, isSolid, store, openMemory, openFinale, start: () => dom.setup.requestSubmit(), hero: () => hero, cats: () => cats, footprints: () => footprints, scene: () => scene, renderer: () => renderer, world: () => world, ride: () => ride, motorbike: () => motorbike, toggleRide, riding: () => riding, surprise: startGlitch, surpriseTick: (dt) => checkSurprise(dt), birds: () => birds, birdsTick: (dt) => placeBirds(dt), bench: () => toggleBench(), trips: () => trips, lantern: () => lantern, zoneCull: () => zoneCull };
}
