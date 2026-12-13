import { TIMER_JS } from '../iframe-runtime';
import type { ToyBlueprint } from '../blueprint';
import timerCss from './timer.css?raw';
import { type ArchetypeParts, btn, rawCss } from './parts';

export function timerParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.timerSubject ?? 'pomodoro';
  const controls = [
    btn('start', '▶', 'Start', 'primary'),
    btn('reset', '↺', 'Reset'),
    btn('skip', '⏭', 'Skip'),
    btn('sound', '🔔', 'Chime'),
  ].join('');
  const stage = `<div class="tm">
  <div class="pp-tabs" role="tablist"><button class="pp-tab" data-tab="focus">⏱ ${subject === 'countdown' ? 'Countdown' : 'Focus'}</button><button class="pp-tab" data-tab="habits">🔥 Habits</button></div>
  <section class="pp-panel" id="tm-focus">
    <div class="tm-ring-wrap" id="tm-ring-wrap">
      <svg class="tm-ring" viewBox="0 0 260 260" aria-hidden="true"><defs><linearGradient id="tm-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--pp-primary)"/><stop offset="1" stop-color="var(--pp-secondary)"/></linearGradient></defs><circle class="tm-track" cx="130" cy="130" r="112"/><circle class="tm-prog" id="tm-prog" cx="130" cy="130" r="112"/></svg>
      <div class="tm-center"><div class="tm-time" id="tm-time">25:00</div><div class="tm-label" id="tm-label">Focus</div></div>
    </div>
    <div class="tm-presets" id="tm-presets"></div>
    <div class="tm-stats" id="tm-stats"></div>
  </section>
  <section class="pp-panel" id="tm-habits">
    <div class="tm-add"><input id="tm-new" placeholder="New habit… (e.g. Stretch 🧘)" maxlength="40" enterkeyhint="done"><button class="pp-btn primary" id="tm-add-btn" type="button">Add</button></div>
    <ul class="tm-list" id="tm-list"></ul>
  </section>
</div>`;
  const css = rawCss(timerCss);
  return {
    css, stage, controls, script: TIMER_JS,
    cfg: { timer: { subject, tab: subject === 'habit' ? 'habits' : 'focus' } },
  };
}
