import { MUSIC_JS } from '../iframe-runtime';
import type { ToyBlueprint } from '../blueprint';
import musicCss from './music.css?raw';
import { capitalize } from '../util';
import { type ArchetypeParts, btn, rawCss, slider } from './parts';

export function musicParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.audioSubject ?? 'beat';
  const tab = subject === 'piano' ? 'keys' : subject === 'theremin' ? 'pad' : 'seq';
  const waves: Array<[string, string]> = [['sine', '∿'], ['triangle', '△'], ['sawtooth', '⩘'], ['square', '⊓']];
  const controls = [
    btn('play', '▶', 'Play', 'primary'),
    ...waves.map(([w, ico]) => btn('wave', ico, capitalize(w === 'sawtooth' ? 'saw' : w), '', ` data-wave="${w}"`)),
    slider('mx-bpm', 'BPM', 60, 200, 1, subject === 'drum' ? 100 : 112),
    slider('mx-pitch', 'Pitch', -12, 12, 1, 0),
    btn('random', '🎲', 'Random'),
    btn('clear', '🧹', 'Clear'),
    btn('sound', '🔊', 'Mute'),
  ].join('');
  const stage = `<div class="mx">
  <canvas id="pp-scope" class="mx-scope" role="img" aria-label="Oscilloscope"></canvas>
  <div class="pp-tabs" role="tablist">
    <button class="pp-tab" data-tab="seq">🥁 Sequencer</button><button class="pp-tab" data-tab="keys">🎹 Keys</button><button class="pp-tab" data-tab="pad">🎛️ Pad</button>
  </div>
  <section class="pp-panel" id="mx-seq"><div class="mx-grid" id="mx-grid"></div></section>
  <section class="pp-panel" id="mx-keys"><div class="mx-keys" id="mx-keyrow"></div></section>
  <section class="pp-panel" id="mx-pad"><div class="mx-xy" id="mx-xy"><span class="mx-dot" id="mx-dot"></span><span class="mx-hint">Touch &amp; slide · X = pitch · Y = brightness</span></div></section>
</div>`;
  const css = rawCss(musicCss);
  return { css, stage, controls, script: MUSIC_JS, cfg: { music: { subject, tab } } };
}
