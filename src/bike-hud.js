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
    <div class="bike-hud-name">${spec.name}</div>`;
  document.body.appendChild(el);
  const speedEl = el.querySelector('.bike-hud-speed b');
  const gearEl = el.querySelector('.bike-hud-gear');
  const revEl = el.querySelector('.bike-hud-rev i');
  let last = '';
  return {
    el,
    show(on) {
      el.hidden = !on;
    },
    update(ride) {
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
    },
  };
}
