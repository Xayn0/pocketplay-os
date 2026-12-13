import { CONVERTER_JS } from '../iframe-runtime';
import type { ToyBlueprint } from '../blueprint';
import converterCss from './converter.css?raw';
import { type ArchetypeParts, btn, rawCss } from './parts';

export function converterParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.converterSubject ?? 'wheel';
  const controls = [
    btn('go', subject === 'dice' ? '🎲' : subject === 'units' ? '💾' : '🎡', subject === 'dice' ? 'Roll' : subject === 'units' ? 'Save' : 'Spin', 'primary'),
    btn('clearhist', '🧹', 'Clear history'),
    btn('sound', '🔊', 'Sound'),
  ].join('');
  const stage = `<div class="cv">
  <div class="pp-tabs" role="tablist"><button class="pp-tab" data-tab="wheel">🎡 Wheel</button><button class="pp-tab" data-tab="dice">🎲 Dice</button><button class="pp-tab" data-tab="units">🔁 Convert</button></div>
  <section class="pp-panel" id="cv-wheel">
    <div class="cv-wheel-wrap"><canvas id="cv-wheel-canvas" role="img" aria-label="Decision wheel"></canvas><div class="cv-pointer">▼</div></div>
    <div class="cv-result" id="cv-wheel-result">Tap Spin!</div>
    <textarea id="cv-options" rows="2" aria-label="Wheel options (comma separated)">Pizza, Tacos, Sushi, Burgers, Salad, Pasta</textarea>
  </section>
  <section class="pp-panel" id="cv-dice">
    <div class="cv-dtypes" id="cv-dtypes"></div>
    <div class="cv-count"><button class="pp-btn" id="cv-minus" type="button" aria-label="Fewer dice">−</button><span id="cv-n">2</span><button class="pp-btn" id="cv-plus" type="button" aria-label="More dice">+</button></div>
    <div class="cv-dice" id="cv-dice-out"></div>
    <div class="cv-result" id="cv-total">Tap Roll!</div>
  </section>
  <section class="pp-panel" id="cv-units">
    <select id="cv-cat" aria-label="Category"></select>
    <div class="cv-row"><input id="cv-in" type="number" inputmode="decimal" value="1" aria-label="Value"><select id="cv-from" aria-label="From unit"></select></div>
    <button class="pp-btn cv-swap" id="cv-swap" type="button" aria-label="Swap units">⇅</button>
    <div class="cv-row"><output id="cv-out">–</output><select id="cv-to" aria-label="To unit"></select></div>
    <div class="cv-row cv-calc"><input id="cv-expr" placeholder="Quick calc: (12.5 + 3) * 4" aria-label="Quick calculator"><output id="cv-expr-out"></output></div>
  </section>
  <div class="cv-history"><h3>History</h3><ul id="cv-hist"></ul></div>
</div>`;
  const css = rawCss(converterCss);
  return { css, stage, controls, script: CONVERTER_JS, cfg: { tool: { subject } } };
}
