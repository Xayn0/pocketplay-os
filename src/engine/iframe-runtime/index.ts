/**
 * Plain-JS runtimes inlined into every built-in toy document.
 *
 * The code lives in real `.js` files next to this module (linted by ESLint as
 * ES2019 classic scripts) and is imported as text via Vite's `?raw` suffix.
 * The synthesizer inlines it into `<script>` blocks of the generated document,
 * which runs inside a sandboxed, opaque-origin iframe. Constraints for every
 * file in this folder:
 *  - ES2019 syntax, no modules, no `</script` sequence.
 *  - Never touch web storage, cookies, dynamic code evaluation or the
 *    embedding window; persist through `window.PocketPlay.storage` only
 *    (wrapped by `PPKit.store`).
 *
 * Layout:
 *  - `kit.js` is a complete IIFE that defines `window.PPKit`.
 *  - `engines/*.js` are engine bodies. `guardedEngine` wraps them in an IIFE
 *    that binds `K = window.PPKit` and reports thrown errors via `K.report`.
 *  - `engines/arcade/` and `engines/puzzle/` are larger engines split into
 *    `NN-topic.js` fragments that are concatenated in order into one closure,
 *    so they share state exactly as a single file would.
 */
import { joinFragments, orderedFragments, stripDocHeader } from '../../lib/inlineScript';
import kitSrc from './kit.js?raw';
import artSrc from './engines/art.js?raw';
import converterSrc from './engines/converter.js?raw';
import musicSrc from './engines/music.js?raw';
import physicsSrc from './engines/physics.js?raw';
import studySrc from './engines/study.js?raw';
import timerSrc from './engines/timer.js?raw';

const arcadeFragments = import.meta.glob<string>('./engines/arcade/*.js', { query: '?raw', import: 'default', eager: true });
const puzzleFragments = import.meta.glob<string>('./engines/puzzle/*.js', { query: '?raw', import: 'default', eager: true });

/**
 * Wraps one or more engine fragments in the guarded IIFE shared by every
 * archetype engine.
 */
export function guardedEngine(fragments: readonly string[]): string {
  return [
    '(function () {',
    '  var K = window.PPKit;',
    '  if (!K) return;',
    '  try {',
    joinFragments(fragments),
    '  } catch (err) { K.report(err); }',
    '})();',
  ].join('\n');
}

/** Shared PocketPlay kit: bridge, storage fallback, audio, theme, layout, modes. */
export const RUNTIME_JS = stripDocHeader(kitSrc);

/** Arcade engine with composable mashup mechanics. */
export const ARCADE_JS = guardedEngine(orderedFragments(arcadeFragments));

/** Verlet physics & robotics sandbox. */
export const PHYSICS_JS = guardedEngine([physicsSrc]);

/** Web Audio synth: step sequencer, scale keys, XY pad, oscilloscope. */
export const MUSIC_JS = guardedEngine([musicSrc]);

/** Symmetry / pixel / glow painter with undo and PNG export. */
export const ART_JS = guardedEngine([artSrc]);

/** Focus timer (SVG ring) and habit streak tracker. */
export const TIMER_JS = guardedEngine([timerSrc]);

/** Decision wheel, dice roller, unit converter and calculator. */
export const CONVERTER_JS = guardedEngine([converterSrc]);

/** Flashcards with mastery tracking plus a multiple-choice quiz. */
export const STUDY_JS = guardedEngine([studySrc]);

/** Puzzle suite: Sudoku, 2048, Minesweeper and Memory. */
export const PUZZLE_JS = guardedEngine(orderedFragments(puzzleFragments));
