import { PUZZLE_JS } from '../iframe-runtime';
import type { ToyBlueprint } from '../blueprint';
import puzzleCss from './puzzle.css?raw';
import { type ArchetypeParts, btn, rawCss } from './parts';

export function puzzleParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.puzzleSubject ?? 'sudoku';
  const controls = [
    btn('newpz', '✨', 'New Game', 'primary'),
    ...(subject === 'sudoku' || subject === '2048' ? [btn('undo', '↩', 'Undo')] : []),
    ...(subject === 'sudoku' ? [btn('notes', '✏️', 'Notes'), btn('hint', '💡', 'Hint'), btn('check', '✓', 'Check')] : []),
    btn('sound', '🔊', 'Sound'),
  ].join('');
  const stage = `<div class="pz" data-subject="${subject}">
  <div class="pz-hud"><span id="pz-left"></span><span id="pz-mid"></span><span id="pz-right"></span></div>
  ${subject === 'sudoku' ? '<div class="pz-subbar" id="pz-subbar"></div>' : ''}
  <div class="pz-board-wrap"><div class="pz-board" id="pz-board" role="grid" aria-label="Puzzle board"></div></div>
  <div class="pz-pad" id="pz-pad"></div>
  <div class="pz-banner" id="pz-banner" hidden><div class="pz-bcard"><h3 id="pz-btitle"></h3><p id="pz-bsub"></p><button class="pp-btn primary" type="button" id="pz-bact">Play Again</button></div></div>
</div>`;
  const css = rawCss(puzzleCss);
  return { css, stage, controls, script: PUZZLE_JS, cfg: { puzzle: { subject } } };
}
