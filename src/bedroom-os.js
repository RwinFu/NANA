import { allMemories, soloVideo } from './memories.js';

export const WALLPAPERS = {
  fatemeh: [
    { name: 'ماه بنفش', background: 'radial-gradient(circle at 76% 18%, #fff1d9 0 2%, transparent 2.4%), radial-gradient(circle at 78% 20%, #d7b8ff 0 11%, transparent 11.5%), radial-gradient(circle at 20% 75%, #a67bd7 0 1px, transparent 2px), linear-gradient(135deg,#17112e,#49305f 58%,#171329)' },
    { name: 'شیشه‌ی رز', background: 'radial-gradient(ellipse at 18% 20%,#f3bfd866,transparent 36%), radial-gradient(ellipse at 82% 78%,#9f75c966,transparent 38%), linear-gradient(135deg,#24162e,#6b3e62 55%,#1a142d)' },
    { name: 'آسمان ستاره‌ای', background: 'radial-gradient(circle at 18% 23%,#fff0c9 0 1px,transparent 2px), radial-gradient(circle at 62% 16%,#fff0c9 0 2px,transparent 3px), radial-gradient(circle at 80% 60%,#d8c0ff 0 2px,transparent 3px), linear-gradient(145deg,#090f2b,#30295c 62%,#111329)' },
    { name: 'شبِ مخملی', background: 'radial-gradient(ellipse at 50% 0%,#9e70bd66,transparent 45%), linear-gradient(145deg,#160f24,#3c254b 55%,#0e1224)' },
  ],
  mahshid: [
    { name: 'ساعت برنجی', background: 'radial-gradient(circle at 76% 25%,#ffdb9a 0 1px,transparent 2px), radial-gradient(circle at 76% 25%,transparent 0 13%,#d9a65b66 13.5% 14%,transparent 14.5%), linear-gradient(135deg,#182b2a,#66503a 60%,#15201f)' },
    { name: 'کارگاه مکانیکی', background: 'radial-gradient(circle at 22% 30%,#e5b46d55 0 10%,transparent 10.5%), radial-gradient(circle at 82% 70%,#e5b46d44 0 16%,transparent 16.5%), linear-gradient(135deg,#101d20,#3d4b43 55%,#2b1d17)' },
    { name: 'زمرد و مس', background: 'radial-gradient(ellipse at 18% 20%,#7dc5a055,transparent 40%), radial-gradient(ellipse at 86% 76%,#c77d4d55,transparent 38%), linear-gradient(135deg,#102b29,#284b42 55%,#17221f)' },
    { name: 'کاغذ کهنه', background: 'radial-gradient(ellipse at 50% 10%,#f0ca8a66,transparent 45%), linear-gradient(135deg,#3b2b21,#82613e 55%,#1d2825)' },
  ],
};

const SETTINGS_PREFIX = 'nana:bedroom-os:';
const SECRET_CODE = 'NANA';
const BUILTIN_PHOTOS = [
  'friends-sunflowers.jpg', 'friends-mirror.jpg', 'friends-plaid-selfie.jpg',
  'friends-white-sweater.jpg', 'fatemeh.jpg', 'mahshid.jpg',
];
const CHAT = [
  { from: 'فاطمه', text: 'مهشید، فکر کنم ستاره‌ی پنجم یه جای مخفی رو نشون می‌ده…', time: '۲۰:۱۴', side: 'left' },
  { from: 'مهشید', text: 'پس منم ساعت رو تنظیم می‌کنم. امشب نباید حتی یک لحظه رو از دست بدیم.', time: '۲۰:۱۶', side: 'right' },
  { from: 'فاطمه', text: 'بعدش بریم پشت‌بوم؟ آسمون امشب خیلی قشنگه.', time: '۲۰:۱۸', side: 'left' },
  { from: 'مهشید', text: 'قرارمون همینه؛ تا آخر شب کنار هم. ✨', time: '۲۰:۱۹', side: 'right' },
  { from: 'فاطمه', text: 'این پیام رو نگه دار. یه روز دوباره می‌خونیمش و می‌خندیم.', time: '۲۰:۲۱', side: 'left' },
];
const TRACKS = [
  { id: 'moon', name: 'لالاییِ ماه', description: 'ملودی آرام و شبانه', notes: [440, 523.25, 659.25, 523.25, 392, 523.25, 587.33, 659.25], wave: 'sine' },
  { id: 'clock', name: 'والسِ چرخ‌دنده‌ها', description: 'والس کوتاه با حال‌وهوای مکانیکی', notes: [293.66, 369.99, 440, 523.25, 440, 369.99, 329.63, 246.94], wave: 'triangle' },
];

export function isSecretCode(value) {
  return String(value || '').trim().toUpperCase() === SECRET_CODE;
}

export function createMemoryDeck(seed = 20261220) {
  const symbols = ['🌙', '⚙️', '🔑', '⭐', '🕯️', '💎'];
  const deck = symbols.flatMap((symbol) => [symbol, symbol]);
  let state = (Number(seed) >>> 0) || 1;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function readSettings(owner) {
  const defaults = { wallpaper: 0, secretUnlocked: false, showHidden: false, volume: 0.42 };
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_PREFIX + owner) || '{}');
    return { ...defaults, ...saved };
  } catch {
    return defaults;
  }
}

function writeSettings(owner, settings) {
  try { localStorage.setItem(SETTINGS_PREFIX + owner, JSON.stringify(settings)); } catch { /* private browsing can disable storage */ }
}

let dbPromise;
const fallbackMedia = new Map();
function openMediaDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB unavailable'));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('nana-bedroom-media', 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('media')) request.result.createObjectStore('media', { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open media library'));
    });
  }
  return dbPromise;
}

async function listMedia(owner) {
  try {
    const db = await openMediaDb();
    const rows = await new Promise((resolve, reject) => {
      const request = db.transaction('media', 'readonly').objectStore('media').getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    return rows.filter((row) => row.owner === owner).sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [...fallbackMedia.values()].filter((row) => row.owner === owner);
  }
}

async function saveMedia(owner, file) {
  const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : null;
  if (!kind) throw new Error('این نوع فایل پشتیبانی نمی‌شود.');
  const row = {
    id: owner + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9),
    owner, kind, name: file.name, type: file.type, size: file.size, blob: file, createdAt: Date.now(),
  };
  try {
    const db = await openMediaDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('media', 'readwrite');
      tx.objectStore('media').put(row);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('ذخیره انجام نشد.'));
    });
  } catch {
    fallbackMedia.set(row.id, row);
  }
  return row;
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function actionButton(label, className, action) {
  const button = el('button', className || 'pc-os-button', label);
  button.type = 'button';
  button.addEventListener('click', action);
  return button;
}

function appHeading(title, subtitle) {
  const wrap = el('div', 'pc-os-app-heading');
  wrap.append(el('h3', '', title), el('p', '', subtitle));
  return wrap;
}

export function openBedroomOS(pc, dialog, show, chime) {
  const shell = dialog.querySelector('.pc-os-shell');
  if (!shell) return;
  const owner = pc.id;
  const isFatemeh = owner === 'fatemeh';
  const ownerName = isFatemeh ? 'فاطمه' : 'مهشید';
  const wallpapers = WALLPAPERS[owner] || WALLPAPERS.mahshid;
  let settings = readSettings(owner);
  let currentApp = 'desktop';
  let galleryTab = 'photos';
  let imported = [];
  let urls = [];
  let activeAudio = null;
  let audioContext = null;
  let synthGain = null;
  let synthTimer = null;
  let matchGame = null;
  let matchTimer = null;
  let gameView = 'menu';
  let toastTimer = 0;
  let closed = false;

  const desktop = dialog.querySelector('#pc-os-desktop');
  const appWindow = dialog.querySelector('#pc-os-window');
  const content = dialog.querySelector('#pc-os-content');
  const windowTitle = dialog.querySelector('#pc-os-window-title');
  const windowSubtitle = dialog.querySelector('#pc-os-window-subtitle');
  const appName = dialog.querySelector('#pc-os-taskbar-app');
  const clock = dialog.querySelector('#pc-os-clock');
  const toast = dialog.querySelector('#pc-os-toast');
  const viewer = dialog.querySelector('#pc-os-viewer');

  shell.dataset.owner = owner;
  shell.dataset.wallpaper = String(settings.wallpaper || 0);
  dialog.dataset.owner = owner;
  dialog.querySelector('#pc-os-title').textContent = isFatemeh ? 'MOON DESK' : 'CLOCKWORK DESK';
  dialog.querySelector('#pc-os-subtitle').textContent = 'سیستم‌عامل شخصی ' + ownerName;
  dialog.querySelector('#pc-os-welcome-title').textContent = 'سلام ' + ownerName + '!';
  dialog.querySelector('#pc-os-welcome-copy').textContent = isFatemeh
    ? 'آرشیو ماه، ستاره‌ها و خاطره‌های شبانه‌ات آماده است.'
    : 'کارگاه دیجیتال، ساعت‌ها و پرونده‌های مکانیکی‌ات آماده است.';
  applyWallpaper();

  function notify(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
  }

  function applyWallpaper() {
    const index = Math.max(0, Math.min(wallpapers.length - 1, Number(settings.wallpaper) || 0));
    settings.wallpaper = index;
    shell.dataset.wallpaper = String(index);
    desktop.style.background = wallpapers[index].background;
    pc.setWallpaper?.(index);
    writeSettings(owner, settings);
  }

  function updateClock() {
    clock.textContent = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(new Date());
  }
  updateClock();
  const clockTimer = window.setInterval(updateClock, 15000);

  function makeObjectUrl(row) {
    if (!row.url) {
      row.url = URL.createObjectURL(row.blob);
      urls.push(row.url);
    }
    return row.url;
  }

  function stopMusic() {
    window.clearInterval(synthTimer);
    synthTimer = null;
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.src = '';
      activeAudio = null;
    }
    if (audioContext) {
      audioContext.close().catch(() => {});
      audioContext = null;
      synthGain = null;
    }
  }

  function setVolume(value) {
    settings.volume = Math.max(0, Math.min(1, Number(value)));
    if (activeAudio) activeAudio.volume = settings.volume;
    if (synthGain) synthGain.gain.setTargetAtTime(settings.volume * 0.2, audioContext.currentTime, 0.04);
    writeSettings(owner, settings);
  }

  async function playSynth(track) {
    stopMusic();
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) { notify('مرورگر این دستگاه پخش موسیقی را پشتیبانی نمی‌کند.'); return; }
    try {
      audioContext = new AudioCtor();
      await audioContext.resume();
      synthGain = audioContext.createGain();
      synthGain.gain.value = settings.volume * 0.2;
      synthGain.connect(audioContext.destination);
      let step = 0;
      const note = () => {
        if (!audioContext || closed) return;
        const now = audioContext.currentTime;
        const osc = audioContext.createOscillator();
        const env = audioContext.createGain();
        osc.type = track.wave;
        osc.frequency.setValueAtTime(track.notes[step % track.notes.length], now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.65, now + 0.035);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        osc.connect(env);
        env.connect(synthGain);
        osc.start(now);
        osc.stop(now + 0.46);
        step += 1;
      };
      note();
      synthTimer = window.setInterval(note, 470);
      notify('در حال پخش: ' + track.name);
    } catch {
      stopMusic();
      notify('پخش موسیقی شروع نشد؛ دوباره امتحان کن.');
    }
  }

  async function playImported(row) {
    stopMusic();
    const audio = new Audio(makeObjectUrl(row));
    audio.loop = true;
    audio.volume = settings.volume;
    activeAudio = audio;
    try {
      await audio.play();
      notify('در حال پخش: ' + row.name);
    } catch {
      notify('برای پخش، یک بار دیگر روی آهنگ بزن.');
    }
  }

  function openViewer(src, kind, title) {
    viewer.replaceChildren();
    viewer.hidden = false;
    const panel = el('div', 'pc-os-viewer-panel');
    const close = actionButton('×', 'pc-os-viewer-close', () => { viewer.hidden = true; viewer.replaceChildren(); });
    close.setAttribute('aria-label', 'بستن پیش‌نمایش');
    panel.append(close, el('h3', '', title));
    if (kind === 'video') {
      const video = el('video', 'pc-os-viewer-video');
      video.src = src;
      video.controls = true;
      video.playsInline = true;
      video.autoplay = true;
      panel.append(video);
    } else {
      const image = el('img', 'pc-os-viewer-image');
      image.src = src;
      image.alt = title;
      panel.append(image);
    }
    viewer.append(panel);
  }

  function importFiles(accept, successMessage) {
    const input = el('input', 'pc-os-file-input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = true;
    input.addEventListener('change', async () => {
      const files = [...(input.files || [])];
      if (!files.length) return;
      let saved = 0;
      for (const file of files) {
        try {
          await saveMedia(owner, file);
          saved += 1;
        } catch { /* one unsupported file does not stop the rest */ }
      }
      imported = await listMedia(owner);
      notify(saved ? successMessage.replace('{n}', String(saved)) : 'فایلی ذخیره نشد.');
      if (!appWindow.hidden) renderCurrentApp();
    });
    dialog.append(input);
    input.click();
    window.setTimeout(() => input.remove(), 30000);
  }

  function renderGallery() {
    content.append(appHeading('گالری خاطره‌ها', 'قاب‌های ثبت‌شده و فایل‌هایی که به آرشیو اضافه می‌کنی.'));
    const tabs = el('div', 'pc-os-tabs');
    const photosTab = actionButton('عکس‌ها', galleryTab === 'photos' ? 'pc-os-tab is-active' : 'pc-os-tab', () => { galleryTab = 'photos'; renderCurrentApp(); });
    const videosTab = actionButton('ویدیوها', galleryTab === 'videos' ? 'pc-os-tab is-active' : 'pc-os-tab', () => { galleryTab = 'videos'; renderCurrentApp(); });
    tabs.append(photosTab, videosTab);
    content.append(tabs);
    const toolbar = el('div', 'pc-os-toolbar');
    toolbar.append(el('span', 'pc-os-muted', 'فایل‌های شخصی فقط روی همین مرورگر ذخیره می‌شوند.'));
    toolbar.append(actionButton('＋ افزودن فایل', 'pc-os-primary', () => importFiles(galleryTab === 'photos' ? 'image/*' : 'video/*', '{n} فایل به آرشیو اضافه شد.')));
    content.append(toolbar);
    const grid = el('div', 'pc-os-gallery-grid');
    if (galleryTab === 'photos') {
      const memories = allMemories.filter((memory) => BUILTIN_PHOTOS.some((file) => String(memory.image).endsWith(file)));
      for (const memory of memories) {
        const card = actionButton('', 'pc-os-gallery-card', () => openViewer(memory.image, 'image', memory.title));
        const image = el('img', '', '');
        image.src = memory.image;
        image.alt = memory.title;
        image.loading = 'lazy';
        const caption = el('span', '', memory.title);
        card.append(image, caption);
        grid.append(card);
      }
      for (const row of imported.filter((item) => item.kind === 'image')) {
        const card = actionButton('', 'pc-os-gallery-card', () => openViewer(makeObjectUrl(row), 'image', row.name));
        const image = el('img', '', '');
        image.src = makeObjectUrl(row);
        image.alt = row.name;
        image.loading = 'lazy';
        card.append(image, el('span', '', row.name));
        grid.append(card);
      }
    } else {
      const videos = [];
      if (soloVideo?.src) videos.push({ name: 'ویدیوی شب آرزوها', src: soloVideo.src, builtin: true });
      imported.filter((item) => item.kind === 'video').forEach((item) => videos.push({ name: item.name, src: makeObjectUrl(item), size: item.size }));
      if (!videos.length) {
        const empty = el('div', 'pc-os-empty');
        empty.append(el('strong', '', 'هنوز ویدیویی در آرشیو نیست'), el('p', '', 'می‌توانی ویدیوهای خاطره‌انگیز را از دستگاهت اضافه کنی.'));
        grid.append(empty);
      }
      for (const video of videos) {
        const card = el('article', 'pc-os-video-card');
        const player = el('video', '', '');
        player.src = video.src;
        player.controls = true;
        player.playsInline = true;
        player.preload = 'metadata';
        card.append(player, el('strong', '', video.name));
        if (video.size) card.append(el('small', 'pc-os-muted', formatSize(video.size)));
        grid.append(card);
      }
    }
    content.append(grid);
  }

  function renderMessages() {
    content.append(appHeading('پیام‌های قدیمی', 'گفت‌وگوی ذخیره‌شده‌ی فاطمه و مهشید.'));
    const thread = el('div', 'pc-os-chat');
    for (const message of CHAT) {
      const bubble = el('article', 'pc-os-message ' + (message.side === 'right' ? 'is-right' : 'is-left'));
      bubble.append(el('strong', '', message.from), el('p', '', message.text), el('time', '', message.time));
      thread.append(bubble);
    }
    content.append(thread);
    content.append(el('p', 'pc-os-muted pc-os-note', 'این گفت‌وگو بخشی از روایت داستانی بازی است.'));
  }

  function renderFiles() {
    content.append(appHeading('مدیریت فایل‌ها', 'پوشه‌های شخصی این سیستم‌عامل.'));
    const grid = el('div', 'pc-os-folder-grid');
    const folders = [
      ['gallery', '▧', 'تصاویر خاطره', 'عکس‌ها و ویدیوهای جشن', 'pc-folder-purple'],
      ['messages', '✉', 'پیام‌های قدیمی', 'گفت‌وگوی ذخیره‌شده', 'pc-folder-gold'],
      ['music', '♫', 'موسیقی', 'آهنگ‌های شبانه', 'pc-folder-teal'],
      ['games', '✧', 'بازی‌ها', 'مینی‌گیم‌های داخل کامپیوتر', 'pc-folder-pink'],
    ];
    for (const [app, icon, name, desc, style] of folders) {
      const folder = actionButton('', 'pc-os-folder ' + style, () => openApp(app));
      folder.append(el('span', 'pc-os-folder-icon', icon), el('strong', '', name), el('small', '', desc));
      grid.append(folder);
    }
    const locked = actionButton('', 'pc-os-folder pc-folder-locked', () => renderLockedFolder());
    locked.append(el('span', 'pc-os-folder-icon', settings.secretUnlocked ? '▣' : '▤'),
      el('strong', '', settings.secretUnlocked ? 'آرشیو خصوصی' : 'پوشه‌ی رمزدار'),
      el('small', '', settings.secretUnlocked ? 'پرونده‌های بازشده' : 'برای ورود به رمز نیاز داری'));
    grid.append(locked);
    if (settings.showHidden) {
      const hidden = actionButton('', 'pc-os-folder pc-folder-hidden', () => renderHiddenFiles());
      hidden.append(el('span', 'pc-os-folder-icon', '◈'), el('strong', '', 'فایل‌های مخفی'), el('small', '', 'فقط برای چشم‌های کنجکاو'));
      grid.append(hidden);
    }
    content.append(grid);
    const toggle = el('label', 'pc-os-toggle');
    const checkbox = el('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !!settings.showHidden;
    checkbox.addEventListener('change', () => {
      settings.showHidden = checkbox.checked;
      writeSettings(owner, settings);
      renderCurrentApp();
    });
    toggle.append(checkbox, el('span', '', 'نمایش فایل‌های مخفی'));
    content.append(toggle);
  }

  function renderLockedFolder() {
    content.replaceChildren(appHeading('پوشه‌ی رمزدار', 'یک پرونده‌ی کوچک پشت قفل مانده است.'));
    if (settings.secretUnlocked) {
      content.append(el('div', 'pc-os-secret-file', '✦'));
      content.append(el('h3', '', 'یادداشتِ پشتِ ستاره‌ها'));
      content.append(el('p', 'pc-os-secret-copy', isFatemeh
        ? 'فاطمه، هر بار که به آسمان نگاه می‌کنی، یادت باشد بعضی خاطره‌ها حتی از دور هم روشن می‌مانند. — مهشید'
        : 'مهشید، بعضی لحظه‌ها را نمی‌شود با هیچ ساعتی اندازه گرفت؛ فقط باید نگه‌شان داشت. — فاطمه'));
      content.append(actionButton('بازگشت به پوشه‌ها', 'pc-os-button', () => openApp('files')));
      return;
    }
    const form = el('form', 'pc-os-lock-form');
    form.append(el('p', '', 'راهنما: رمز، اسم کوتاه همین بازی است؛ چهار حرف لاتین.'));
    const input = el('input');
    input.type = 'password';
    input.autocomplete = 'off';
    input.maxLength = 12;
    input.placeholder = 'رمز عبور';
    input.setAttribute('aria-label', 'رمز پوشه');
    const error = el('p', 'pc-os-error', '');
    const submit = el('button', 'pc-os-primary', 'باز کردن پوشه');
    submit.type = 'submit';
    form.append(input, submit, error);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!isSecretCode(input.value)) { error.textContent = 'رمز درست نیست؛ دوباره امتحان کن.'; input.select(); return; }
      settings.secretUnlocked = true;
      writeSettings(owner, settings);
      renderLockedFolder();
      notify('پوشه‌ی خصوصی باز شد.');
    });
    content.append(form);
    input.focus();
  }

  function renderHiddenFiles() {
    content.replaceChildren(appHeading('فایل‌های مخفی', 'چیزهایی که در دسکتاپ نمایش داده نمی‌شوند.'));
    const files = [
      ['.night-key', 'کلید شب', 'یک یادداشت کوتاه درباره‌ی رمزها و ستاره‌ها.'],
      ['.last-promise', 'قول آخر شب', 'هر دو نفر تا پایان ماجراجویی کنار هم می‌مانند.'],
    ];
    for (const [name, title, copy] of files) {
      const row = el('article', 'pc-os-file-row');
      row.append(el('span', 'pc-os-file-icon', '✦'), el('div', '', title), el('small', '', name), el('p', '', copy));
      content.append(row);
    }
    content.append(actionButton('بازگشت به پوشه‌ها', 'pc-os-button', () => openApp('files')));
  }

  function renderMusic() {
    content.append(appHeading('موسیقی‌پلیر', 'یک موسیقی برای حال‌وهوای اتاق انتخاب کن.'));
    const player = el('div', 'pc-os-player');
    player.append(el('div', 'pc-os-disc', isFatemeh ? '☾' : '⚙'));
    player.append(el('strong', '', 'پخش‌کننده‌ی شبانه'), el('p', 'pc-os-muted', 'آهنگ‌های ساخته‌شده برای فضای بازی'));
    const controls = el('div', 'pc-os-track-list');
    for (const track of TRACKS) {
      const row = actionButton('', 'pc-os-track', () => playSynth(track));
      row.append(el('span', 'pc-os-track-icon', track.id === 'moon' ? '☾' : '⚙'),
        el('span', '', track.name), el('small', '', track.description));
      controls.append(row);
    }
    const uploaded = imported.filter((item) => item.kind === 'audio');
    for (const row of uploaded) {
      const trackButton = actionButton('', 'pc-os-track', () => playImported(row));
      trackButton.append(el('span', 'pc-os-track-icon', '♫'), el('span', '', row.name), el('small', '', formatSize(row.size)));
      controls.append(trackButton);
    }
    const volumeLabel = el('label', 'pc-os-volume');
    volumeLabel.append(el('span', '', 'بلندی صدا'));
    const volume = el('input');
    volume.type = 'range'; volume.min = '0'; volume.max = '1'; volume.step = '0.01'; volume.value = String(settings.volume);
    volume.addEventListener('input', () => setVolume(volume.value));
    volumeLabel.append(volume);
    player.append(controls, volumeLabel);
    player.append(actionButton('■ توقف پخش', 'pc-os-button', () => { stopMusic(); notify('پخش متوقف شد.'); }));
    player.append(actionButton('＋ افزودن آهنگ از دستگاه', 'pc-os-primary', () => importFiles('audio/*', '{n} آهنگ به فهرست اضافه شد.')));
    content.append(player);
    content.append(el('p', 'pc-os-muted pc-os-note', 'فایل‌های صوتی واردشده فقط در همین مرورگر نگهداری می‌شوند.'));
  }

  function renderWallpapers() {
    content.append(appHeading('شخصی‌سازی دسکتاپ', 'والپیپر موردعلاقه‌ات را انتخاب کن.'));
    const grid = el('div', 'pc-os-wallpaper-grid');
    wallpapers.forEach((wallpaper, index) => {
      const choice = actionButton('', 'pc-os-wallpaper' + (Number(settings.wallpaper) === index ? ' is-selected' : ''), () => {
        settings.wallpaper = index;
        applyWallpaper();
        renderCurrentApp();
        notify('والپیپر جدید اعمال شد.');
      });
      const preview = el('span', 'pc-os-wallpaper-preview');
      preview.style.background = wallpaper.background;
      choice.append(preview, el('strong', '', wallpaper.name));
      grid.append(choice);
    });
    content.append(grid);
  }

  function renderCharacterPuzzle() {
    gameView = 'puzzle';
    content.replaceChildren();
    content.append(appHeading(isFatemeh ? 'نقشه‌ی ستاره‌ها' : 'ساعت قلعه', isFatemeh
      ? 'ستاره‌ها را از ۱ تا ۵ به ترتیب روشن کن.'
      : 'هر چرخ‌دنده را بچرخان تا عقربه‌ها رو به بالا قرار بگیرند.'));
    const board = el('div', 'pc-os-puzzle-board ' + (isFatemeh ? 'is-stars' : 'is-clock'));
    const status = el('p', 'pc-os-status', '');
    const digits = ['۱', '۲', '۳', '۴', '۵'];
    const buttons = [];
    const refresh = () => {
      buttons.forEach((button, index) => {
        const lit = isFatemeh ? index < pc.puzzle.state.stars : pc.puzzle.state.dials[index] === 0;
        button.classList.toggle('is-lit', lit);
        button.disabled = pc.puzzle.solved || (isFatemeh && lit);
        if (!isFatemeh) button.style.setProperty('--angle', (pc.puzzle.state.dials[index] * 90) + 'deg');
      });
      status.textContent = pc.puzzle.solved
        ? (isFatemeh ? 'ستاره‌ها روشن شدند؛ آسمان اتاق را نگاه کن ✨' : 'ساعت دوباره به کار افتاد؛ چرخ‌دنده‌های دیوار را ببین.')
        : (isFatemeh ? 'ستاره‌ی بعدی: ' + digits[pc.puzzle.state.stars] : 'چرخ‌دنده‌ها را یکی‌یکی تنظیم کن.');
    };
    for (let i = 0; i < (isFatemeh ? 5 : 3); i += 1) {
      const button = actionButton(isFatemeh ? digits[i] : '', 'pc-os-puzzle-key', () => {
        if (!pc.puzzle.press(i)) { status.textContent = 'ترتیب درست نیست؛ از ستاره‌ی بعدی شروع کن.'; chime(220); return; }
        pc.syncWall();
        chime(pc.puzzle.solved ? 880 : 360 + i * 75);
        if (pc.puzzle.solved) pc.activate();
        refresh();
      });
      buttons.push(button);
      board.append(button);
    }
    content.append(board, status);
    if (pc.puzzle.solved) content.append(el('p', 'pc-os-success', 'این معما قبلاً حل شده است.'));
    content.append(actionButton('بازگشت به بازی‌ها', 'pc-os-button', () => openApp('games')));
    refresh();
  }

  function renderMemoryGame() {
    gameView = 'match';
    content.replaceChildren();
    if (!matchGame) matchGame = { deck: createMemoryDeck(Date.now()), open: [], matched: [], moves: 0 };
    content.append(appHeading('جفت‌های پنهان', 'کارت‌های هم‌شکل را پیدا کن؛ شش جفت در انتظار توست.'));
    const meta = el('p', 'pc-os-status', 'حرکت‌ها: ' + matchGame.moves + ' · جفت‌ها: ' + matchGame.matched.length / 2 + ' از ۶');
    const board = el('div', 'pc-os-match-board');
    matchGame.deck.forEach((symbol, index) => {
      const isOpen = matchGame.open.includes(index) || matchGame.matched.includes(index);
      const card = actionButton(isOpen ? symbol : '✦', 'pc-os-match-card' + (matchGame.matched.includes(index) ? ' is-matched' : '') + (isOpen ? ' is-open' : ''), () => {
        if (matchGame.open.length >= 2 || isOpen) return;
        matchGame.open.push(index);
        if (matchGame.open.length === 2) {
          matchGame.moves += 1;
          const [a, b] = matchGame.open;
          if (matchGame.deck[a] === matchGame.deck[b]) {
            matchGame.matched.push(a, b);
            matchGame.open = [];
          } else {
            renderCurrentApp();
            matchTimer = window.setTimeout(() => {
              if (matchGame) matchGame.open = [];
              renderCurrentApp();
            }, 720);
            return;
          }
        }
        renderCurrentApp();
      });
      card.setAttribute('aria-label', isOpen ? 'کارت ' + symbol : 'کارت پنهان');
      board.append(card);
    });
    content.append(meta, board);
    if (matchGame.matched.length === matchGame.deck.length) content.append(el('p', 'pc-os-success', 'آفرین! همه‌ی جفت‌ها را پیدا کردی ✨'));
    content.append(actionButton('شروع دوباره', 'pc-os-button', () => {
      window.clearTimeout(matchTimer);
      matchTimer = null;
      matchGame = { deck: createMemoryDeck(Date.now()), open: [], matched: [], moves: 0 };
      renderCurrentApp();
    }));
    content.append(actionButton('بازگشت به بازی‌ها', 'pc-os-button', () => openApp('games')));
  }

  function renderGames() {
    gameView = 'menu';
    content.replaceChildren();
    content.append(appHeading('مینی‌گیم‌ها', 'هر اتاق یک معمای اختصاصی دارد؛ یک بازی حافظه هم اینجاست.'));
    const cards = el('div', 'pc-os-game-grid');
    const puzzleCard = actionButton('', 'pc-os-game-card', () => renderCharacterPuzzle());
    puzzleCard.append(el('span', 'pc-os-game-icon', isFatemeh ? '✧' : '⚙'), el('strong', '', isFatemeh ? 'معمای اختصاصی فاطمه' : 'معمای اختصاصی مهشید'),
      el('small', '', pc.puzzle.solved ? 'حل‌شده ✓' : 'برای باز کردن جایزه تلاش کن'));
    const memoryCard = actionButton('', 'pc-os-game-card', () => { matchGame = null; renderMemoryGame(); });
    memoryCard.append(el('span', 'pc-os-game-icon', '▦'), el('strong', '', 'جفت‌های پنهان'), el('small', '', '۱۲ کارت و ۶ جفت'));
    cards.append(puzzleCard, memoryCard);
    content.append(cards);
  }

  function renderCurrentApp() {
    if (closed) return;
    content.replaceChildren();
    if (currentApp === 'gallery') renderGallery();
    else if (currentApp === 'messages') renderMessages();
    else if (currentApp === 'music') renderMusic();
    else if (currentApp === 'files') renderFiles();
    else if (currentApp === 'games') {
      if (gameView === 'puzzle') renderCharacterPuzzle();
      else if (gameView === 'match') renderMemoryGame();
      else renderGames();
    }
    else if (currentApp === 'settings') renderWallpapers();
    else if (currentApp === 'locked') renderLockedFolder();
    else if (currentApp === 'hidden') renderHiddenFiles();
  }

  function setActiveNav(app) {
    dialog.querySelectorAll('[data-pc-app]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.pcApp === app);
    });
  }

  function openDesktop() {
    currentApp = 'desktop';
    desktop.hidden = false;
    appWindow.hidden = true;
    content.replaceChildren();
    appName.textContent = 'دسکتاپ';
    setActiveNav('desktop');
  }

  function openApp(app) {
    currentApp = app;
    desktop.hidden = true;
    appWindow.hidden = false;
    const labels = {
      gallery: ['گالری خاطره‌ها', 'آرشیو عکس و ویدیو'],
      messages: ['پیام‌های قدیمی', 'گفت‌وگوی فاطمه و مهشید'],
      music: ['موسیقی‌پلیر', 'آهنگ‌های اتاق'],
      files: ['مدیریت فایل‌ها', 'پوشه‌ها و پرونده‌ها'],
      games: ['مینی‌گیم‌ها', 'بازی‌های داخل کامپیوتر'],
      settings: ['شخصی‌سازی', 'والپیپر دسکتاپ'],
      locked: ['پوشه‌ی رمزدار', 'آرشیو خصوصی'],
      hidden: ['فایل‌های مخفی', 'پرونده‌های پنهان'],
    };
    const label = labels[app] || ['دسکتاپ', ''];
    windowTitle.textContent = label[0];
    windowSubtitle.textContent = label[1];
    appName.textContent = label[0];
    setActiveNav(app);
    renderCurrentApp();
  }

  dialog.querySelectorAll('[data-pc-app]').forEach((button) => {
    button.onclick = () => {
      const app = button.dataset.pcApp;
      if (app === 'desktop') openDesktop();
      else openApp(app);
    };
  });
  dialog.querySelector('#pc-os-window-close').onclick = openDesktop;
  dialog.querySelector('#pc-os-window-back').onclick = openDesktop;
  dialog.querySelector('#pc-os-lock').onclick = () => {
    if (settings.secretUnlocked) openApp('locked');
    else openApp('files');
  };
  dialog.querySelector('#pc-os-viewer-close')?.addEventListener('click', () => { viewer.hidden = true; viewer.replaceChildren(); });

  const desktopWallpaper = dialog.querySelector('#pc-os-desktop-wallpaper');
  desktopWallpaper.textContent = isFatemeh ? '☾' : '⚙';
  dialog.querySelector('#pc-os-desktop-owner').textContent = ownerName;
  openDesktop();
  show(dialog);

  listMedia(owner).then((rows) => {
    if (closed) return;
    imported = rows;
    if (currentApp !== 'desktop') renderCurrentApp();
  }).catch(() => {});
  dialog.addEventListener('close', () => {
    closed = true;
    window.clearInterval(clockTimer);
    window.clearTimeout(toastTimer);
    window.clearTimeout(matchTimer);
    stopMusic();
    for (const url of urls) URL.revokeObjectURL(url);
    viewer.hidden = true;
  }, { once: true });
}
