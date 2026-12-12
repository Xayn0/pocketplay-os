/**
 * Plain-JS runtimes inlined into every built-in toy document.
 *
 * The code lives in real `.js` files next to this module (linted by ESLint as
 * ES2019 browser scripts) and is imported as text via Vite's `?raw` suffix.
 * The synthesizer then inlines it into `<script>` blocks of the generated
 * document, which runs inside a sandboxed, opaque-origin iframe. Constraints
 * for every file in this folder:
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
 *    ordered fragments that are concatenated into one closure, so they share
 *    state exactly as a single file would.
 *
 * The leading `/** ... *\/` header of each file is documentation only and is
 * stripped before inlining, so generated documents stay small (they are stored
 * per version and travel inside share links).
 */
import kitSrc from './kit.js?raw';
import artSrc from './engines/art.js?raw';
import converterSrc from './engines/converter.js?raw';
import musicSrc from './engines/music.js?raw';
import physicsSrc from './engines/physics.js?raw';
import studySrc from './engines/study.js?raw';
import timerSrc from './engines/timer.js?raw';
import arcadeState from './engines/arcade/state.js?raw';
import arcadeBricks from './engines/arcade/bricks.js?raw';
import arcadeSnake from './engines/arcade/snake.js?raw';
import arcadeSlingshot from './engines/arcade/slingshot.js?raw';
import arcadeSpawn from './engines/arcade/spawn.js?raw';
import arcadePlayer from './engines/arcade/player.js?raw';
import arcadeWorld from './engines/arcade/world.js?raw';
import arcadeRender from './engines/arcade/render.js?raw';
import arcadeInput from './engines/arcade/input.js?raw';
import puzzleCommon from './engines/puzzle/common.js?raw';
import puzzleSudoku from './engines/puzzle/sudoku.js?raw';
import puzzle2048 from './engines/puzzle/merge2048.js?raw';
import puzzleMinesweeper from './engines/puzzle/minesweeper.js?raw';
import puzzleMemory from './engines/puzzle/memory.js?raw';

/** Removes the leading documentation block and normalizes line endings. */
export function stripHeader(src: string): string {
  return src
    .replace(/\r\n/g, '\n')
    .replace(/^\/\*\*[\s\S]*?\*\/\s*\n/, '')
    .trimEnd();
}

function indent(src: string): string {
  return src.replace(/^(?=.)/gm, '  ');
}

/**
 * Wraps one or more engine fragments in the guarded IIFE shared by every
 * archetype engine. Fragments are joined with a blank line, in order.
 */
export function guardedEngine(fragments: readonly string[]): string {
  const body = fragments.map((f) => indent(stripHeader(f))).join('\n\n');
  return [
    '(function () {',
    '  var K = window.PPKit;',
    '  if (!K) return;',
    '  try {',
    body,
    '  } catch (err) { K.report(err); }',
    '})();',
  ].join('\n');
}

/** Shared PocketPlay kit: bridge, storage fallback, audio, theme, layout, modes. */
export const RUNTIME_JS = stripHeader(kitSrc);

/** Arcade engine with composable mashup mechanics. */
export const ARCADE_JS = guardedEngine([
  arcadeState,
  arcadeBricks,
  arcadeSnake,
  arcadeSlingshot,
  arcadeSpawn,
  arcadePlayer,
  arcadeWorld,
  arcadeRender,
  arcadeInput,
]);

/** Verlet physics & robotics sandbox. */
export const PHYSICS_JS = guardedEngine([physicsSrc]);

/** Step sequencer, keys and XY pad synth. */
export const MUSIC_JS = guardedEngine([musicSrc]);

/** Symmetry, pixel and glow painting studio. */
export const ART_JS = guardedEngine([artSrc]);

/** Focus timer and habit tracker. */
export const TIMER_JS = guardedEngine([timerSrc]);

/** Decision wheel, dice roller and unit converter. */
export const CONVERTER_JS = guardedEngine([converterSrc]);

/** Flashcards and quiz. */
export const STUDY_JS = guardedEngine([studySrc]);

/** Sudoku, 2048, minesweeper and memory puzzles. */
export const PUZZLE_JS = guardedEngine([puzzleCommon, puzzleSudoku, puzzle2048, puzzleMinesweeper, puzzleMemory]);
