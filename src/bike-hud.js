// The motorbike's little dash on the screen while riding: speed in km/h, the gear, and a rev bar that turns red
// near the limiter. Built here rather than in each edition's HTML, because only an edition with a motorbike
// (edition.motorbike) ever shows it.
import { formatNumber } from './state.js';

export function createBikeHud(spec) {
  const el = document.createElement('div');
  el.className = 'bike-hud';
  el.hidden = true;
  el.setAttribute('aria-live', 'off');
  el.innerHTML = `
    <div class="bike-hud-speed"><b>۰</b><small>km/h</small></div>
    <div class="bike-hud-side">
      <span class="bike-hud-gear">دنده ۱</span>
      <span class="bike-hud-rev"><i></i></span>
    </div>
    <div class="bike-hud-lap" hidden><span class="bike-hud-lapno"></span><b class="bike-hud-laptime"></b><small class="bike-hud-best"></small></div>
    <div class="bike-hud-name">${spec.name}</div>`;
  document.body.appendChild(el);
  const speedEl = el.querySelector('.bike-hud-speed b');
  const gearEl = el.querySelector('.bike-hud-gear');
  const revEl = el.querySelector('.bike-hud-rev i');
  const lapEl = el.querySelector('.bike-hud-lap');
  const lapNoEl = el.querySelector('.bike-hud-lapno');
  const lapTimeEl = el.querySelector('.bike-hud-laptime');
  const bestEl = el.querySelector('.bike-hud-best');
  const clock = (t) => {
    const m = Math.floor(t / 60);
    const sec = t - m * 60;
    return `${formatNumber(m)}:${sec < 10 ? '۰' : ''}${formatNumber(Number(sec.toFixed(1)))}`;
  };
  let lastLap = '';
  let last = '';
  return {
    el,
    show(on) {
      el.hidden = !on;
    },
    // `laps` is the lap timer (src/moto-track.js), or nothing
    update(ride, laps) {
      const st = ride.state;
      const kmh = Math.round(ride.kmh);
      const gear = st.speed < -0.05 ? 'عقب' : `دنده ${formatNumber(st.gear)}`;
      const key = `${kmh}|${gear}`;
      if (key !== last) {
        last = key;
        speedEl.textContent = formatNumber(kmh);
        gearEl.textContent = gear;
      }
      const rev = Math.min(1, st.rpm / spec.redlineRpm);
      revEl.style.width = `${(rev * 100).toFixed(1)}%`;
      revEl.classList.toggle('hot', st.rpm > 9000);
      const showLap = !!laps && laps.running;
      lapEl.hidden = !showLap;
      if (showLap) {
        const lapKey = `${laps.lap}|${laps.time.toFixed(1)}|${laps.best}`;
        if (lapKey !== lastLap) {
          lastLap = lapKey;
          lapNoEl.textContent = `دور ${formatNumber(laps.lap)}`;
          lapTimeEl.textContent = clock(laps.time);
          bestEl.textContent = laps.best === null ? '' : `بهترین ${clock(laps.best)}`;
        }
      }
    },
  };
}
