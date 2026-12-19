import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  DUEL, DUEL_PLAYERS, PHISHING_EVENT, MINI_GAME_SKIP_CODE, advanceMiniGameSkipSequence,
  phishingIncidentStage, phishingVisibleMessageCount, phishingTypingVisible, phishingTerminalVisibleCount,
  duelTurnState, createMarket, createTrader, openPosition, closePosition, settleTurnPosition,
  checkLiquidation, pnlOf, equityOf, liquidationPrice, notionalOf, createRng, tradeExpired,
  reenter, tickLock, CHART, chartSlotCount, layoutChartCandles, chartPriceDomain, createChartMarket,
  drawCryptoChart,
} from '../src/chart-duel.js';

// «چارتِ شب» is a short opening scene, not a contest: the shared seeded market is interrupted by the in-game
// Teams message and the two story actions carry both friends to the castle. Pure market mechanics stay covered
// here too, while source assertions guard the no-winner hand-off and the fully in-game safety flow.

const source = await readFile(new URL('../src/chart-duel.js', import.meta.url), 'utf8');
const mainSource = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const nocturnalContentSource = await readFile(new URL('../src/nocturnal-content.js', import.meta.url), 'utf8');
const nocturnalBuildSource = await readFile(new URL('../scripts/build-nocturnal.mjs', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
const rezaImage = await readFile(new URL('../nocturnal-public/memories/reza.png', import.meta.url));
const exchangeLogo = await readFile(new URL('../nocturnal-public/memories/tabdeal-logo.png', import.meta.url));

function recordingContext() {
  const strokeWidths = [];
  const state = { lineWidth: 1, lineDash: [] };
  const gradient = { addColorStop() {} };
  const ctx = new Proxy(state, {
    get(target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
      if (key === 'measureText') return (text) => ({ width: String(text).length * 5 });
      if (key === 'setLineDash') return (dash) => { target.lineDash = dash; };
      if (key === 'stroke') return () => { strokeWidths.push(target.lineWidth); };
      if (key in target) return target[key];
      return () => {};
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  return { ctx, strokeWidths };
}

test('the opening chart is a short, unscored introduction with the trade mechanics intact', () => {
  assert.equal(DUEL.seconds, 60, 'the market clock no longer has enough room for its intro');
  assert.equal(DUEL.startEquity, 1000);
  assert.deepEqual([...DUEL.leverages], [1, 2, 5, 10, 20]);
  for (let i = 1; i < DUEL.leverages.length; i += 1) {
    assert.ok(DUEL.leverages[i] > DUEL.leverages[i - 1], 'the leverage ladder is not ascending');
  }
  assert.equal(DUEL_PLAYERS.length, 2, 'the story is not for both friends');
  assert.equal(PHISHING_EVENT.atSeconds, 22);
  assert.ok(PHISHING_EVENT.atSeconds < DUEL.seconds, 'the story waits for a full chart round');
  assert.match(source, /چارت فقط مقدمه‌ی کوتاهِ قصه است، نه مسابقه/);
  const titleStart = source.indexOf('function showTitle()');
  const titleEnd = source.indexOf('function currentTurn()', titleStart);
  const titleCopy = source.slice(titleStart, titleEnd);
  assert.doesNotMatch(titleCopy, /رضا|پیام|برنمی‌گردید/, 'the chart intro gives away the story interruption');
  assert.match(source, /شروع مقدمه‌ی چارت/);
  assert.match(source, /۱٬۰۰۰ دلار خیالی/, 'the starting balance is not explained');
  assert.match(source, /«خرید» یعنی پیش‌بینیِ بالا رفتن/);
  assert.match(source, /«فروش» یعنی پایین‌آمدن/);
  assert.match(source, /لوریج تا ×۲۰؛ سود و زیان را بزرگ‌تر می‌کند/);
  assert.match(source, /countdown: 3/, 'the three-second countdown was removed');
  assert.match(source, /ورود دوباره با ۲۰۰ دلار/, 'the re-entry rule is missing');
  assert.match(source, /هر موقعیت با پایان نوبتِ صاحبش بسته می‌شود/, 'turn-end position settlement is not explained');
  assert.doesNotMatch(source, /winnerOf|saveRecord|duel-result|duel-victory|data-act="again"|localStorage/,
    'a chart result, winner, replay, or record is still implemented');
});

test('the exchange-inspired screen stays fictional, responsive, and uses the supplied logo crop locally', () => {
  assert.match(source, /duel-exchange-nav/);
  assert.match(source, /duel-market-pair/);
  assert.match(source, /BTC \/ USDT/);
  assert.match(source, /id="duel-market-price"/);
  assert.match(source, /duel-chart-toolbar/);
  assert.match(source, /id="duel-orderbook-asks"/);
  assert.match(source, /id="duel-orderbook-bids"/);
  assert.match(source, /دفتر سفارش کاملاً ساختگی است · بدون اتصال بیرونی/);
  assert.match(source, /function syncMarketUi\(\)/);
  assert.match(source, /const levels = 5/);
  assert.match(styles, /grid-template-areas: 'pair current clock' 'change volume volume' 'cards cards cards'/);
  assert.match(styles, /\.duel-top \{[\s\S]*grid-column: 1 \/ -1[\s\S]*width: 54%; max-width: 840px; min-width: 0; margin-left: auto/);
  assert.match(styles, /@media \(max-width: 1480px\)[\s\S]*?\.duel-top \{ width: 100%; max-width: none; margin-left: 0; \}/,
    'the compact desktop header is not full width on smaller screens');
  assert.match(styles, /\.duel-market-strip \{[\s\S]*width: 100%; min-width: 0; min-height: 58px/);
  assert.match(styles, /\.duel-market-strip \.duel-clock \{ width: 50px; min-height: 48px/);
  assert.match(styles, /@media \(max-width: 1024px\)/);
  assert.match(styles, /\.duel-orderbook[\s\S]*?grid-column: 2; grid-row: 3/);
  assert.match(nocturnalContentSource, /exchangeLogo: assetUrl\('memories\/tabdeal-logo\.png'\)/);
  assert.match(nocturnalBuildSource, /memories\/tabdeal-logo\.png/);
  assert.equal(exchangeLogo.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'the cropped exchange mark is not a PNG');
  assert.equal(exchangeLogo.readUInt32BE(16), 112, 'the source screenshot logo crop width changed');
  assert.equal(exchangeLogo.readUInt32BE(20), 46, 'the source screenshot logo crop height changed');
  assert.doesNotMatch(source, /href=|window\.open|location\.href|fetch\(|XMLHttpRequest|https?:\/\//,
    'the market UI makes a real exchange link or request');
});

test('the anonymous Teams alert keeps Reza hidden until his staggered chat appears, then opens the co-op portal', () => {
  assert.equal(PHISHING_EVENT.atSeconds, 22);
  assert.deepEqual([...PHISHING_EVENT.chartAnomalyAtSeconds], [17.7, 20.2]);
  assert.equal(PHISHING_EVENT.chartAnomalyDurationSeconds, 0.38);
  assert.ok(PHISHING_EVENT.chartAnomalyAtSeconds[1] + PHISHING_EVENT.chartAnomalyDurationSeconds < PHISHING_EVENT.atSeconds);
  assert.equal(PHISHING_EVENT.offerNudgeSeconds, 7);
  assert.equal(PHISHING_EVENT.chartGlitchSeconds, 0.26);
  assert.equal(PHISHING_EVENT.glitchIntroSeconds, 0.86);
  assert.equal(phishingIncidentStage(-1), 'chart-glitch');
  assert.equal(phishingIncidentStage(PHISHING_EVENT.chartGlitchSeconds), 'fullscreen-glitch');
  assert.equal(phishingIncidentStage(PHISHING_EVENT.chartGlitchSeconds + PHISHING_EVENT.glitchIntroSeconds), 'static');
  assert.equal(PHISHING_EVENT.terminalSceneSeconds, 10);
  assert.deepEqual([...PHISHING_EVENT.messageRevealSeconds], [0, 0.8, 2.55, 4.8]);
  const messageGaps = PHISHING_EVENT.messageRevealSeconds.slice(1).map((time, i) => time - PHISHING_EVENT.messageRevealSeconds[i]);
  assert.ok(new Set(messageGaps).size > 1, 'Reza’s messages arrive like a metronome');
  assert.equal(phishingVisibleMessageCount(-0.1), 0);
  assert.equal(phishingVisibleMessageCount(0), 1);
  assert.equal(phishingVisibleMessageCount(0.79), 1);
  assert.equal(phishingVisibleMessageCount(0.8), 2);
  assert.equal(phishingVisibleMessageCount(4.8), 4);
  assert.equal(phishingTypingVisible(0.5), true);
  assert.equal(phishingTypingVisible(0.72), false);
  assert.equal(phishingTypingVisible(2.12), true);
  assert.equal(phishingTypingVisible(2.38), false);
  assert.deepEqual([...PHISHING_EVENT.terminalRevealSeconds], [0, 0.4, 1.2, 2.4, 3.5, 4.6, 5.7, 6.8, 8, 9.2]);
  assert.equal(phishingTerminalVisibleCount(-0.1), 0);
  assert.equal(phishingTerminalVisibleCount(0), 1);
  assert.equal(phishingTerminalVisibleCount(0.39), 1);
  assert.equal(phishingTerminalVisibleCount(0.4), 2);
  assert.equal(phishingTerminalVisibleCount(9.19), 9);
  assert.equal(phishingTerminalVisibleCount(9.2), 10);
  assert.equal(PHISHING_EVENT.puzzlePromptSeconds, 15.5);
  assert.ok(PHISHING_EVENT.puzzlePromptSeconds > PHISHING_EVENT.terminalSceneSeconds + PHISHING_EVENT.messageRevealSeconds.at(-1));
  assert.match(nocturnalContentSource, /rezaImage:\s*assetUrl\('memories\/reza\.png'\)/);
  assert.match(source, /src="\$\{edition\.rezaImage\}"/);
  assert.equal(rezaImage.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Reza’s profile photo is missing or not a PNG');
  assert.equal(rezaImage.readUInt32BE(16), 640, 'the supplied 640px portrait was unexpectedly altered');
  assert.equal('autoRecoverySeconds' in PHISHING_EVENT, false, 'a timer can bypass the two safe actions');
  assert.match(source, /Microsoft Teams/);
  assert.match(source, /Reza Pirghomi <small>\$\{\[/, 'Reza is not identified in the actual chat');
  const toastStart = source.indexOf('<section class="duel-phish-toast"');
  const toastEnd = source.indexOf('</section>', toastStart) + '</section>'.length;
  const toastMarkup = source.slice(toastStart, toastEnd);
  assert.ok(toastStart >= 0 && toastEnd > toastStart, 'the fake Teams prompt is missing');
  assert.match(toastMarkup, /aria-modal="true"/);
  assert.match(toastMarkup, /اعلان شب‌چارت/);
  assert.match(toastMarkup, /یک اعلان غیرمنتظره/);
  assert.doesNotMatch(toastMarkup, /۲۰۰ دلار|واریزیِ اضافه/, 'the alert reveals the twist before the story message arrives');
  assert.doesNotMatch(toastMarkup, /Reza|رضا|پیام رضا/, 'the sender is revealed before the actual chat arrives');
  assert.match(toastMarkup, /data-phish-action="claim"/, 'there is no required in-game lure button');
  assert.doesNotMatch(toastMarkup, /data-phish-action="(?:report|dismiss)"/, 'the lure can be skipped before the glitch');

  const incidentStart = source.indexOf('<section class="duel-incident"');
  const incidentEnd = source.indexOf('</section>', incidentStart) + '</section>'.length;
  const incidentMarkup = source.slice(incidentStart, incidentEnd);
  assert.match(incidentMarkup, /aria-modal="true"/);
  assert.match(incidentMarkup, /<div class="duel-incident-card" hidden>/, 'all story UI must remain hidden during the code-only prelude');
  const terminalStart = incidentMarkup.indexOf('<div class="duel-incident-terminal"');
  const terminalEnd = incidentMarkup.indexOf('</div>\n      <div class="duel-incident-static"', terminalStart) + '</div>'.length;
  const terminalMarkup = incidentMarkup.slice(terminalStart, terminalEnd);
  assert.match(terminalMarkup, /aria-hidden="true"/);
  assert.doesNotMatch(terminalMarkup, /FEED LOST|STORY SIMULATION|Microsoft Teams|رضا|گزارش|پیام|ثانیه|درگاه/);
  assert.match(incidentMarkup, /data-phish-action="report"/);
  assert.match(incidentMarkup, /data-phish-action="disconnect"/);
  assert.match(incidentMarkup, /data-phish-action="enter-castle"/);
  assert.doesNotMatch(incidentMarkup, /duel-incident-cut|continue/);
  assert.match(source, /incidentEl\.classList\.add\('is-glitching'\)/);
  assert.match(source, /phishingIncidentStage\(phishingElapsed\)/);
  assert.match(source, /syncPhishingChat\(messageElapsed\)/);
  assert.match(source, /is-chart-glitch/);
  assert.match(source, /appendIncidentLog/);
  assert.match(incidentMarkup, /duel-incident-typing/);
  assert.match(incidentMarkup, /duel-incident-timeline/);
  assert.match(incidentMarkup, /فقط شبیه‌سازی محلی · بدون ارسال داده/);
  assert.match(incidentMarkup, /duel-incident-terminal/);
  assert.match(incidentMarkup, /duel-terminal-code-main/);
  assert.match(incidentMarkup, /duel-terminal-code-side/);
  assert.match(incidentMarkup, /duel-terminal-code-lower/);
  assert.match(incidentMarkup, /7A/);
  assert.match(incidentMarkup, /1C/);
  assert.match(incidentMarkup, /data-puzzle-answer="E4"/);
  assert.match(incidentMarkup, /duel-incident-puzzle/);
  assert.doesNotMatch(incidentMarkup, /LOCAL SCENE · REMOTE: NONE · DATA OUT: 0/);
  assert.doesNotMatch(incidentMarkup, /NO OS ACCESS/);
  assert.doesNotMatch(incidentMarkup, /id="duel-incident-countdown"/);
  assert.doesNotMatch(incidentMarkup, /aria-valuemax="10"/);
  assert.match(source, /syncTerminalFeed\(\)/);
  const phishingAdvanceStart = source.indexOf('function advancePhishing(dt)');
  const phishingAdvanceEnd = source.indexOf('function onPhishingAction', phishingAdvanceStart);
  const phishingAdvanceSource = source.slice(phishingAdvanceStart, phishingAdvanceEnd);
  assert.match(source, /incidentEl\.setAttribute\('aria-hidden', 'true'\)/);
  assert.match(phishingAdvanceSource, /if \(phishingElapsed >= PHISHING_EVENT\.terminalSceneSeconds && incidentCard\.hidden\) \{[\s\S]*incidentEl\.removeAttribute\('aria-hidden'\);\s*incidentCard\.hidden = false/);
  assert.match(phishingAdvanceSource, /if \(!incidentCard\.hidden\) \{[\s\S]*syncPhishingChat\(messageElapsed\)/);
  assert.match(phishingAdvanceSource, /messageElapsed = Math\.max\(0, phishingElapsed - PHISHING_EVENT\.terminalSceneSeconds\)/);
  assert.match(phishingAdvanceSource, /یک پیام تازه در گفت‌وگو ظاهر شد/);
  assert.match(source, /phishingElapsed >= PHISHING_EVENT\.puzzlePromptSeconds/);
  assert.match(source, /function completeIncidentPuzzle\(button\)/);
  assert.match(source, /button\?\.dataset\.puzzleAnswer !== '1C'/);
  assert.match(source, /phishingPuzzleStep === 1/);
  assert.match(source, /incidentTerminalPattern\.classList\.toggle\('is-visible', visibleStages >= 8\)/);
  assert.match(source, /phishingSafeSteps === 0/);
  assert.match(source, /phishingSafeSteps === 1/);
  assert.match(source, /phishingState !== 'opened' \|\| phishingSafeSteps !== 2/);
  assert.match(source, /فاطمه پیام را گزارش کرد و مهشید اتصال ساختگی را قطع کرد/);
  assert.match(source, /این ماجرا برنده و بازنده ندارد؛ مسیر با همکاری خودتان باز شد/);
  assert.match(source, /یک لمس مشترک مستقیم وارد قلعه شوید/);
  assert.match(source, /این صحنه فقط در بازی شبیه‌سازی می‌شود/);
  assert.match(source, /هیچ داده‌ای ارسال نشد/);
  assert.match(source, /هیچ حساب یا دستگاه واقعی درگیر نبود/);
  assert.match(source, /if \(phishingPaused\) \{\s*advancePhishing\(dt\);/, 'the story does not advance while its scene is paused');
  assert.match(source, /if \(phishingPaused \|\|/, 'trading inputs are not blocked during the incident');

  const incidentCssStart = styles.indexOf('.chart-duel .duel-incident {');
  const incidentCssEnd = styles.indexOf('@media (max-width: 520px)', incidentCssStart);
  const incidentCss = styles.slice(incidentCssStart, incidentCssEnd);
  const terminalCssStart = styles.indexOf('/* Ten seconds of code-only');
  const terminalCss = styles.slice(terminalCssStart);
  assert.match(styles, /\.duel-signal-monitor/);
  assert.match(styles, /\.is-signal-anomaly/);
  assert.match(styles, /\.is-chart-glitch/);
  assert.match(styles, /duel-chart-tear/);
  assert.match(styles, /\.duel-terminal-code-pane/);
  assert.match(styles, /\.duel-terminal-code-pattern\.is-visible/);
  assert.match(styles, /\.duel-incident-puzzle/);
  assert.match(styles, /\.duel-puzzle-actions button\.is-wrong/);
  assert.match(incidentCss, /\.duel-incident-timeline/);
  assert.match(incidentCss, /\.duel-incident-typing/);
  assert.match(incidentCss, /\.duel-incident-terminal/);
  assert.match(terminalCss, /\.duel-incident-terminal \{[\s\S]*grid-template-columns: minmax\(0, 1\.55fr\) minmax\(0, 1fr\)/);
  assert.match(terminalCss, /\.duel-terminal-code-main \{ grid-column: 1; grid-row: 1 \/ span 2/);
  assert.match(terminalCss, /\.duel-terminal-code \{[\s\S]*white-space: pre/);
  assert.match(incidentCss, /position: fixed; inset: 0; z-index: 20/, 'the glitch does not cover the full game screen');
  assert.match(incidentCss, /\.duel-incident\.is-glitching/);
  assert.match(incidentCss, /linear-gradient\(135deg, #b31871/);
  assert.match(incidentCss, /\.duel-incident\.is-beacon/);
  assert.match(incidentCss, /grid-template-columns: repeat\(12, minmax\(0, 1fr\)\)/, 'messages are still a rigid column');
  assert.match(incidentCss, /duel-incident-message:nth-child\(2\) \{ grid-column: 3 \/ span 10/);
  assert.match(styles, /\.chart-duel \.duel-reza-avatar \{[\s\S]*?object-fit: cover/);
  assert.doesNotMatch(incidentCss, /is-blackout|duel-incident-cut|background:\s*#000/,
    'the story still uses the rejected black-screen effect');
  assert.match(styles, /prefers-reduced-motion: reduce/, 'the glitch has no reduced-motion fallback');
  assert.match(source, /STORY_BRIDGE\.handoffProgress/, 'the portal no longer hands off to the castle flight');
  assert.doesNotMatch(source, /autoRecoverySeconds|phishingAutoRecovery|finishPhishingIncident|data-phish-action="continue"/,
    'an automatic path returns to the chart or bypasses co-op');
  assert.doesNotMatch(source, /href=|window\.open|location\.href|fetch\(|XMLHttpRequest|https?:\/\//,
    'the simulated prompt opens a real link or sends data');
});

test('the chart clock alternates six ten-second turns, three per player', () => {
  assert.equal(DUEL.turnSeconds, 10);
  const expected = [
    ['her', 1], ['him', 1], ['her', 2], ['him', 2], ['her', 3], ['him', 3],
  ];

  expected.forEach(([playerId, turnNumber], index) => {
    const start = duelTurnState(index * DUEL.turnSeconds);
    assert.equal(start.index, index);
    assert.equal(start.playerId, playerId);
    assert.equal(start.turnNumber, turnNumber);
    assert.equal(start.turnsPerPlayer, 3);
    assert.equal(start.secondsRemaining, 10);
    assert.equal(start.progress, 0);

    const justBeforeEnd = duelTurnState((index + 1) * DUEL.turnSeconds - 0.001);
    assert.equal(justBeforeEnd.index, index, 'a turn switched before its ten seconds ended');
    assert.equal(justBeforeEnd.secondsRemaining, 1);
  });

  assert.deepEqual(duelTurnState(10), {
    index: 1, playerId: 'him', playerName: 'مهشید', playerIndex: 1,
    turnNumber: 1, turnsPerPlayer: 3, secondsRemaining: 10, progress: 0,
  });
  assert.equal(duelTurnState(DUEL.seconds).index, 5);
  assert.equal(duelTurnState(DUEL.seconds).playerId, 'him');
  assert.equal(duelTurnState(DUEL.seconds).secondsRemaining, 0);
  assert.equal(duelTurnState(-5).index, 0, 'negative elapsed time escaped the start');
  assert.equal(duelTurnState(DUEL.seconds + 10).index, 5, 'elapsed time escaped the last turn');
});

test('each player keeps distinct keyboard controls for the active turn', () => {
  const keys = DUEL_PLAYERS.map((p) => p.keys);
  const all = keys.flatMap((k) => Object.values(k));
  assert.equal(new Set(all).size, all.length, 'the two players share a key');
  for (const k of keys) {
    for (const action of ['buy', 'sell', 'close', 'leverage']) {
      assert.ok(k[action], `a player has no key for ${action}`);
    }
  }
  assert.match(source, /id !== currentTurn\(\)\.playerId/, 'the game logic accepts off-turn input');
  assert.match(source, /btn\.disabled = t\.liquidated \|\|/, 'off-turn controls are not disabled');
  assert.match(source, /turnName\.textContent = turn\.playerName/, 'the active player is not announced');
});

test('an open position is settled at its owner\'s turn boundary and stops affecting equity', () => {
  const openedAt = DUEL.turnSeconds - 0.5;
  const endingTurn = duelTurnState(openedAt);
  const nextTurn = duelTurnState(DUEL.turnSeconds);
  const trader = createTrader('her');
  assert.equal(openPosition(trader, 1, 100, 5), true);
  trader.position.age = 0.5;
  const markedBeforeClose = equityOf(trader, 101);
  const settlement = settleTurnPosition(trader, 101);

  assert.equal(endingTurn.playerId, 'her');
  assert.equal(nextTurn.playerId, 'him', 'the next player did not take over at the boundary');
  assert.equal(settlement.equity, markedBeforeClose, 'the position was not marked at the turn-end price');
  assert.equal(trader.position, null, 'the old player retained market exposure after her turn');
  assert.equal(trader.equity, markedBeforeClose);
  assert.equal(equityOf(trader, 130), markedBeforeClose, 'settled equity still follows later market moves');
  assert.equal(DUEL.tradeSeconds, DUEL.turnSeconds);
  assert.equal(tradeExpired({ age: DUEL.tradeSeconds }), true, 'the safety cap does not match the turn boundary');

  const liveLoopStart = source.indexOf('const turnChanged = nextTurn.index !== activeTurnIndex');
  const liveLoopEnd = source.indexOf('if (phishingState === \'waiting\'', liveLoopStart);
  const transition = source.slice(liveLoopStart, liveLoopEnd);
  assert.match(transition, /if \(turnChanged\) \{[\s\S]*settleTurnPosition\(endingTrader, price\(\)\)/,
    'the turn transition does not settle the outgoing player');
  assert.match(source, /function showPhishingOffer\(\) \{[\s\S]*settleTurnPosition\(trader, price\(\)\)/,
    'the market interruption leaves an open position frozen in the story');
});

test('the seeded walk is the same market on every machine', () => {
  const run = (seed) => {
    const m = createMarket({ seed });
    for (let i = 0; i < 60 * 30; i += 1) m.step(1 / 30);
    return m;
  };
  const a = run(1234);
  const b = run(1234);
  assert.equal(a.price, b.price, 'the same seed drew two different markets');
  assert.deepEqual(a.candles.at(-1), b.candles.at(-1));
  assert.notEqual(run(1235).price, a.price, 'the seed does nothing');
  // sixty seconds of two-second candles: thirty of them, plus the one it opens on
  assert.equal(a.candles.length, 1 + Math.floor(DUEL.seconds / DUEL.candleSeconds));
  // the walk stays positive: a price below zero would break every piece of arithmetic downstream
  assert.ok(a.candles.every((c) => c.l > 0), 'the price went negative');
});

test('market pace and seeded candles are independent of display frame rate', () => {
  const run = (fps) => {
    const market = createMarket({ seed: DUEL.seed, start: 100, seconds: DUEL.seconds });
    for (let frame = 0; frame < fps * 22; frame += 1) market.step(1 / fps);
    return market;
  };
  const at30 = run(30);
  const at60 = run(60);
  const at120 = run(120);
  const at144 = run(144);
  assert.equal(at30.price, at60.price);
  assert.equal(at60.price, at120.price);
  assert.equal(at120.price, at144.price);
  assert.deepEqual(at30.candles, at60.candles);
  assert.deepEqual(at60.candles, at120.candles);
  assert.deepEqual(at120.candles, at144.candles);
  assert.ok(Math.abs((at60.price / 100 - 1) * 100) < 1.5,
    'the default 22-second market move is still too large for the short demo');
});

test('a chart keeps fixed-width slots and right-aligns early candles', () => {
  const width = 1400;
  const slots = chartSlotCount(width);
  const three = [
    { o: 100, h: 101, l: 99, c: 100.5 },
    { o: 100.5, h: 101.2, l: 100, c: 100.2 },
    { o: 100.2, h: 100.8, l: 99.8, c: 100.6 },
  ];
  const early = layoutChartCandles(three, 0, width, slots);
  assert.equal(early.length, 3);
  assert.ok(Math.abs((early[1].x - early[0].x) - width / slots) < 1e-9);
  assert.ok(early[0].x > width - (early.length * width) / slots, 'new candles were stretched across the whole plot');
  assert.equal(early.at(-1).index, 2);
  const full = layoutChartCandles(Array.from({ length: slots + 8 }, (_, i) => ({ c: i })), 0, width, slots);
  assert.equal(full.length, slots);
  assert.equal(full[0].index, 8, 'old candles did not scroll off the left edge');
});

test('a chart scale has readable minimum range and includes live price plus wicks', () => {
  const flat = [{ o: 67_250, h: 67_250, l: 67_250, c: 67_250 }];
  const compact = chartPriceDomain(flat, 67_250);
  assert.ok(compact.max - compact.min >= 67_250 * CHART.minRangeFraction * (1 + 2 * CHART.rangePadding));
  assert.ok(compact.min < 67_250 && compact.max > 67_250);

  const domain = chartPriceDomain([{ o: 100, h: 108, l: 96, c: 105 }], 110);
  assert.ok(domain.min < 96 && domain.max > 110, 'the chart clipped a wick or the current quote');
});

test('the demo exchange tape has seeded history, synthetic volume, and no gap at the open', () => {
  const a = createChartMarket({ seed: 481 });
  const b = createChartMarket({ seed: 481 });
  assert.equal(a.history.length, Math.ceil(CHART.historySeconds / DUEL.candleSeconds));
  assert.ok(a.history.length >= CHART.maxSlots, 'the exchange starts without a full chart window');
  assert.deepEqual(a.history, b.history);
  assert.ok(a.history.some((candle) => candle.v > 0), 'volume bars have no volume');
  assert.ok(a.history.every((candle) => [candle.o, candle.h, candle.l, candle.c, candle.v].every(Number.isFinite)));
  assert.equal(a.history.at(-1).c, a.market.candles[0].o, 'the live feed starts with a price gap');
  assert.equal(a.market.price, a.history.at(-1).c);
});

test('the renderer strokes exchange lines at chart scale, never candle-width scale', () => {
  const { ctx, strokeWidths } = recordingContext();
  const candles = Array.from({ length: 3 }, (_, i) => ({
    o: 100 + i * 0.2, h: 101 + i * 0.2, l: 99 + i * 0.2, c: 100.4 + i * 0.2, v: i + 1,
  }));
  const layout = drawCryptoChart(ctx, {
    frame: { left: 0, right: 1400, top: 0, bottom: 400 },
    candles,
    currentPrice: 100.8,
  });
  assert.equal(layout.slots.length, 3);
  assert.ok(strokeWidths.length > 0);
  assert.ok(strokeWidths.every((width) => width <= 2), `a chart stroke was ${Math.max(...strokeWidths)}px wide`);
});

test('the last seconds are the wild ones', () => {
  const m = createMarket({ seed: 99 });
  const prices = [];
  for (let i = 0; i < 60 * 30; i += 1) {
    m.step(1 / 30);
    prices.push(m.price);
  }
  const range = (from, to) => {
    const slice = prices.slice(from, to);
    return Math.max(...slice) - Math.min(...slice);
  };
  const opening = range(0, 300); // the first ten seconds
  const closing = range(prices.length - 300, prices.length); // the last ten
  assert.ok(closing > opening, 'the finish is not more volatile than the open');
});

test('the same three multiply: margin, leverage, and the move', () => {
  assert.equal(notionalOf(1000, 10), 10000);
  const position = { side: 1, entry: 100, leverage: 10, notional: 10000 };
  assert.equal(pnlOf(position, 110), 1000, 'a long ignores the move');
  assert.equal(pnlOf({ ...position, side: -1 }, 110), -1000, 'a short goes the wrong way');
  assert.equal(pnlOf(null, 110), 0);
});

test('the liquidation price is one over the leverage away, and it is where a wick finds you', () => {
  assert.equal(liquidationPrice({ side: 1, entry: 100, leverage: 10 }), 90);
  assert.equal(liquidationPrice({ side: -1, entry: 100, leverage: 10 }), 110);
  assert.equal(liquidationPrice({ side: 1, entry: 100, leverage: 1 }), 0);
  assert.equal(liquidationPrice(null), null);

  const trader = createTrader('her');
  assert.equal(trader.equity, DUEL.startEquity);
  openPosition(trader, 1, 100, 10);
  assert.equal(trader.equity, 0, 'the money is not in the trade');
  assert.equal(equityOf(trader, 90), 0);
  assert.equal(checkLiquidation(trader, 90.5), false, 'a position died above its liquidation price');
  assert.equal(checkLiquidation(trader, 89.9), true, 'a wick through the liquidation price did not take her out');
  assert.equal(trader.equity, 0);
  assert.equal(trader.liquidated, true);
  assert.equal(trader.position, null);
  assert.equal(openPosition(trader, 1, 100, 20), false, 'a liquidated trader can open again');
});

test('one position at a time, all of the money in it, and closing keeps what it made', () => {
  const trader = createTrader('him');
  assert.equal(openPosition(trader, 1, 100, 10), true);
  assert.equal(openPosition(trader, -1, 100, 1), false, 'a second position was allowed');
  assert.equal(equityOf(trader, 105), 1500);
  const done = closePosition(trader, 105);
  assert.deepEqual(done, { pnl: 500, equity: 1500 });
  assert.equal(trader.equity, 1500);
  assert.equal(trader.position, null);
  assert.equal(openPosition(trader, -1, 100, 1), true, 'she cannot trade again after closing');

  // and a close can never leave the trader in debt: the loss stops at the margin
  const losing = createTrader('her');
  openPosition(losing, 1, 100, 20);
  assert.equal(closePosition(losing, 94).equity, 0);
});

test('the position timer is a final safety cap, not a license to cross turns', () => {
  const trader = createTrader('her');
  assert.equal(openPosition(trader, 1, 100, 5), true);
  assert.equal(trader.position.age, 0);
  trader.position.age = DUEL.tradeSeconds - 0.01;
  assert.equal(tradeExpired(trader.position), false, 'the safety cap expired early');
  trader.position.age = DUEL.tradeSeconds;
  assert.equal(tradeExpired(trader.position), true, 'the fallback safety cap did not close');
  assert.equal(tradeExpired(null), false);
  assert.match(source, /t\.position\.age \+= dt/, 'position age is not tracked');
  assert.match(source, /if \(!t\.position \|\| !tradeExpired\(t\.position\)\) return/,
    'the safety cap is not processed on the market clock');
});

test('a wipe-out is a deposit, not the end of the round', () => {
  // Fifty seconds of watching would be worse than losing: a wiped trader is back with a fifth of the money
  // (and a short lock, so the deck cannot be mashed back into the same wick).
  assert.equal(DUEL.reentry, 200);
  assert.ok(DUEL.reentry > 0 && DUEL.reentry < DUEL.startEquity, 'the deposit is not a real penalty');

  const trader = createTrader('her');
  openPosition(trader, 1, 100, 20);
  assert.equal(checkLiquidation(trader, 94), true);
  assert.equal(trader.liquidated, true);
  reenter(trader);
  assert.equal(trader.wipes, 1);
  assert.equal(trader.equity, DUEL.reentry);
  assert.equal(openPosition(trader, 1, 100, 2), false, 'a wiped trader traded through the lock');
  tickLock(trader, DUEL.reentryAfter - 0.5);
  assert.equal(trader.liquidated, true);
  tickLock(trader, 1);
  assert.equal(trader.liquidated, false, 'the lock never cleared');
  assert.equal(trader.lock, 0);
  assert.equal(openPosition(trader, 1, 100, 2), true, 'the deck did not come back');
  assert.equal(trader.margin, DUEL.reentry);
});

test('typing MFA skips the chart mini-game into the existing castle intro', () => {
  let progress = '';
  for (const key of ['M', 'F', 'A']) progress = advanceMiniGameSkipSequence(progress, key);
  assert.equal(MINI_GAME_SKIP_CODE, 'mfa');
  assert.equal(progress, MINI_GAME_SKIP_CODE, 'the sequence is case-insensitive');
  assert.equal(advanceMiniGameSkipSequence('mf', 'x'), '', 'a wrong key clears the partial sequence');
  assert.equal(advanceMiniGameSkipSequence('mf', 'm'), 'm', 'a new first key can restart the sequence');

  const skipStart = source.indexOf('function skipToMainGame');
  const skipEnd = source.indexOf('function beginCastleEntry', skipStart);
  const skip = source.slice(skipStart, skipEnd);
  assert.match(skip, /phase = 'departure'/);
  assert.match(skip, /onDeparture\(\)/, 'the normal audio unlock still runs on the keyboard gesture');
  assert.match(skip, /onDone\(true\)/, 'the existing main-game intro handles the hand-off');

  const keyStart = source.indexOf('function onKey');
  const keyEnd = source.indexOf('// ---------- the two balance cards', keyStart);
  const onKey = source.slice(keyStart, keyEnd);
  assert.match(onKey, /advanceMiniGameSkipSequence/);
  assert.match(onKey, /MINI_GAME_SKIP_KEY_CODES\[event\.code\] \?\? event\.key/);
  assert.match(onKey, /MINI_GAME_SKIP_WINDOW_MS/);
  assert.match(onKey, /target\?\.isContentEditable/);
});

test('one shared portal tap takes both players straight to the existing castle flight', () => {
  assert.match(source, /data-phish-action="enter-castle"/);
  assert.match(source, /else if \(action === 'enter-castle'\) beginCastleEntry\(\)/);
  const entryStart = source.indexOf('function beginCastleEntry');
  const entryEnd = source.indexOf('// ---------- the active player\'s turn ----------', entryStart);
  const entry = source.slice(entryStart, entryEnd);
  assert.match(entry, /phishingState !== 'recovered'/, 'the castle opens before both safe actions finish');
  assert.match(entry, /phishingState = 'departing'/);
  assert.match(entry, /phase = 'departure'/);
  assert.match(entry, /incidentStar\.getBoundingClientRect\(\)/, 'the portal is not the route origin');
  assert.match(entry, /onDeparture\(\)/);
  assert.match(entry, /onDone\(false, \{ origin: departureOrigin, progress: STORY_BRIDGE\.handoffProgress \}\)/);
  assert.match(mainSource, /onDone\(quick, handoff\)\s*\{\s*finishRescue\(quick, handoff\)/);
  assert.match(mainSource, /introStoryBridge = handoff\?\.origin \? createStoryBridge\(handoff\) : null/);
  assert.match(mainSource, /rescue\.reveal\(quick\)/, 'the castle flight does not replace the chart');
  assert.match(source, /setAttribute\('aria-label', 'چارت شب/);
  assert.doesNotMatch(source, /winnerOf|saveRecord|phase\s*=\s*'over'|function end\(|data-act="again"|onPersonSelect/,
    'a winner screen, chart replay, or winner-selected lead remains');
  assert.doesNotMatch(source, /href=|window\.open|location\.href|fetch\(|XMLHttpRequest|https?:\/\//,
    'the chart reaches outside the story');
});

test('the random generator is seeded, not `Math.random`', () => {
  const a = createRng(7);
  const b = createRng(7);
  for (let i = 0; i < 20; i += 1) assert.equal(a(), b());
  assert.doesNotMatch(source.slice(0, source.indexOf('export function createChartDuel')), /Math\.random/, 'the walk is not seeded');
});
