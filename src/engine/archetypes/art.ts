import { ART_JS } from '../iframe-runtime';
import type { ToyBlueprint } from '../blueprint';
import artCss from './art.css?raw';
import { type ArchetypeParts, btn, rawCss, slider } from './parts';

export function artParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.artSubject ?? 'mandala';
  const controls = [
    slider('art-size', 'Size', 1, 40, 1, subject === 'pixel' ? 14 : 6),
    slider('art-sym', 'Symmetry', 1, 16, 1, subject === 'pixel' ? 2 : 8),
    btn('undo', '↶', 'Undo'),
    btn('clear', '🧹', 'Clear'),
    btn('save', '⬇️', 'Save PNG', 'primary'),
  ].join('');
  const stage = `<canvas id="pp-canvas" role="img" aria-label="Drawing canvas"></canvas>
<div class="art-bar">
  <div class="pp-tabs art-tools"><button class="pp-tab" data-tab="mandala">🌸 Mandala</button><button class="pp-tab" data-tab="pixel">👾 Pixel</button><button class="pp-tab" data-tab="fluid">✨ Glow</button></div>
  <div class="art-swatches" id="art-swatches"></div>
</div>
<div class="art-preview" id="art-preview"><img id="art-img" alt="Your artwork"><p>Long-press the image to save it if the download didn't start.</p>${btn('closepreview', '✕', 'Close')}</div>`;
  const css = rawCss(artCss);
  return { css, stage, controls, script: ART_JS, cfg: { art: { subject } } };
}
