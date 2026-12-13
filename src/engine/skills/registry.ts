import type { SkillDefinition, SkillId } from '../../types/os';

/**
 * Curated skill registry. Each skill's guidelines are injected verbatim into
 * BYOK model prompts and mirrored by the offline template builders.
 */
export const SKILL_REGISTRY: Record<SkillId, SkillDefinition> = {
  'mobile-os-ux': {
    id: 'mobile-os-ux',
    name: 'Mobile OS UX',
    tagline: 'Thumb-first, safe-area aware, 60fps mobile ergonomics.',
    category: 'core',
    keywords: ['app', 'phone', 'mobile', 'tap', 'swipe', 'touch', 'button', 'layout'],
    guidelines: [
      'Ship one self-contained HTML document with inline <style> and <script>; no external URLs or CDNs.',
      'Include <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"> and respect env(safe-area-inset-*).',
      'All touch targets are at least 44x44 CSS px; use touch-action: manipulation on chrome and touch-action: none on canvases.',
      'Support touch, mouse (pointer events) and keyboard input simultaneously.',
      'Scale canvases by devicePixelRatio and re-fit them on resize for crisp HiDPI rendering.',
      'Report runtime errors via window.PocketPlay.reportError and never let an exception freeze the toy.',
    ],
    defaultCapabilities: { haptics: true },
  },
  'personal-customizer': {
    id: 'personal-customizer',
    name: 'Personal Customizer',
    tagline: 'Theme palette, control layout, creator badge and custom modes.',
    category: 'core',
    keywords: ['theme', 'color', 'colour', 'mode', 'dark', 'light', 'layout', 'for', 'by', 'name', 'rename'],
    guidelines: [
      'Expose the palette as CSS variables --pp-primary, --pp-secondary, --pp-bg, --pp-surface, --pp-text and read them for canvas drawing.',
      'Render the control bar inside a container whose class is layout-bottom, layout-top, layout-floating-right or layout-minimal and style each placement.',
      'When a creator name is set, show a visible "Made for <name>" badge in the header.',
      'Render every custom mode as a tappable pill that live-changes speed, gravity, difficulty or visuals.',
    ],
    defaultCapabilities: {},
  },
  'arcade-2d': {
    id: 'arcade-2d',
    name: 'Arcade 2D',
    tagline: '60fps canvas games, mashup mechanics, juice and high scores.',
    category: 'game',
    keywords: [
      'game', 'arcade', 'flappy', 'bird', 'snake', 'brick', 'breakout', 'shooter', 'shoot', 'dodge', 'dodger',
      'slingshot', 'angry birds', 'runner', 'jump', 'score', 'level', 'enemy', 'enemies', 'asteroid', 'invaders',
      'platformer', 'pong', 'blast',
    ],
    guidelines: [
      'Drive the game with requestAnimationFrame and a clamped delta-time step so speed is frame-rate independent.',
      'Add particle bursts, screen shake and WebAudio-synthesized SFX for juicy feedback; never load audio files.',
      'Show score, combo multiplier, lives and best score in a HUD; offer pause and restart controls.',
      'Persist the high score with window.PocketPlay.storage (fallback to an in-memory Map).',
      'Mashups combine mechanics in one loop (e.g. flap + slingshot targets, dodger + gravity flip, bricks + lasers, snake + obstacles).',
    ],
    defaultCapabilities: { canvas: true, audio: true, haptics: true, storage: true },
  },
  'physics-sandbox': {
    id: 'physics-sandbox',
    name: 'Physics & Robotics Sandbox',
    tagline: 'Verlet bodies, springs, gravity wells, pendulums and walkers.',
    category: 'physics',
    keywords: [
      'physics', 'gravity', 'orbit', 'planet', 'pendulum', 'robot', 'robotics', 'walker', 'spring', 'bounce',
      'bouncy', 'balls', 'simulation', 'simulator', 'sandbox', 'collision', 'ragdoll', 'newton', 'solar system',
    ],
    guidelines: [
      'Use a fixed-step Verlet integrator with distance constraints for stable chains, springs and soft bodies.',
      'Tap to spawn bodies, drag to grab and fling them; provide live gravity and bounciness sliders.',
      'Render motion trails, and offer pause, clear and reset controls.',
    ],
    defaultCapabilities: { canvas: true, haptics: true },
  },
  'audio-synth': {
    id: 'audio-synth',
    name: 'Audio Synth',
    tagline: 'WebAudio oscillators, drum synthesis, sequencers and scopes.',
    category: 'music',
    keywords: [
      'music', 'sound', 'synth', 'beat', 'drum', 'drums', 'piano', 'keyboard', 'theremin', 'melody', 'sequencer',
      'bpm', 'loop', 'dj', 'instrument', 'chord', 'song', 'sfx', 'audio',
    ],
    guidelines: [
      'Create the AudioContext lazily on the first user gesture and resume it if suspended.',
      'Synthesize every sound with oscillators, noise buffers and gain envelopes; no samples or network audio.',
      'Offer waveform selection (sine, triangle, sawtooth, square), BPM/pitch control and a mute toggle.',
      'Draw a live oscilloscope from an AnalyserNode on a canvas.',
    ],
    defaultCapabilities: { audio: true, canvas: true },
  },
  'canvas-art': {
    id: 'canvas-art',
    name: 'Canvas Art',
    tagline: 'Symmetry brushes, pixel grids, glow trails and PNG export.',
    category: 'art',
    keywords: [
      'draw', 'drawing', 'paint', 'painter', 'art', 'mandala', 'pixel', 'sketch', 'doodle', 'brush', 'canvas',
      'fluid', 'glow', 'symmetry', 'kaleidoscope', 'graffiti', 'coloring',
    ],
    guidelines: [
      'Paint with pointer events on a DPR-scaled canvas using touch-action: none.',
      'Provide color swatches, a brush size slider, a symmetry multiplier, undo stack and clear.',
      'Export artwork with canvas.toDataURL("image/png") through a download link.',
    ],
    defaultCapabilities: { canvas: true, haptics: true },
  },
  'utility-studio': {
    id: 'utility-studio',
    name: 'Utility Studio',
    tagline: 'Timers, habits, converters, dice, wheels and flashcards.',
    category: 'utility',
    keywords: [
      'timer', 'pomodoro', 'focus', 'habit', 'streak', 'countdown', 'converter', 'convert', 'calculator',
      'unit', 'dice', 'wheel', 'decision', 'flashcard', 'flashcards', 'quiz', 'study', 'learn', 'vocab', 'tool',
    ],
    guidelines: [
      'Keep utilities instant and glanceable: one primary action, big numerals, clear state.',
      'Animate state changes (SVG progress rings, card flips, spinning wheels) with CSS transitions or rAF.',
      'Never use eval or new Function; parse formulas with a small hand-written parser.',
    ],
    defaultCapabilities: { storage: true, haptics: true },
  },
  'offline-vault': {
    id: 'offline-vault',
    name: 'Offline Vault',
    tagline: 'Durable per-toy persistence through the PocketPlay bridge.',
    category: 'core',
    keywords: ['save', 'saved', 'history', 'streak', 'high score', 'highscore', 'persist', 'remember', 'deck', 'progress'],
    guidelines: [
      'Persist state only through window.PocketPlay.storage.get/set/remove/keys (all Promise based).',
      'Fall back to an in-memory Map when window.PocketPlay is absent; never touch localStorage, sessionStorage or cookies.',
      'Load persisted state asynchronously and render a sensible default immediately.',
    ],
    defaultCapabilities: { storage: true },
  },
};
