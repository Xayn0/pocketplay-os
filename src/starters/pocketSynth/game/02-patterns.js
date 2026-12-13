/**
 * Bass and lead note tables, beat presets and sequencer state.
 *
 * Fragment of the pocketSynth game; see ../index.ts for how fragments are joined.
 */
// C Minor / Pentatonic Bass & Lead step melodies
var BASS_NOTES = [65.41, 65.41, 77.78, 65.41, 87.31, 87.31, 77.78, 98.0, 65.41, 65.41, 116.54, 98.0, 87.31, 77.78, 98.0, 77.78];
var LEAD_NOTES = [261.63, 311.13, 392.0, 466.16, 523.25, 466.16, 392.0, 349.23, 261.63, 392.0, 523.25, 587.33, 466.16, 392.0, 311.13, 392.0];

var PRESETS = {
  cyberFunk: {
    name: 'Cyber Funk',
    bpm: 118,
    swing: true,
    grid: [
      [1,0,0,0, 1,0,0,1, 0,0,1,0, 1,0,0,0],
      [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
      [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,1],
      [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,1],
      [0,0,1,0, 0,1,0,0, 0,0,1,0, 0,0,1,0]
    ]
  },
  lofiStudy: {
    name: 'Lo-Fi Study',
    bpm: 84,
    swing: true,
    grid: [
      [1,0,0,0, 0,0,0,1, 0,0,1,0, 0,0,0,0],
      [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
      [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,1],
      [1,0,0,1, 0,0,0,0, 0,1,0,0, 0,0,1,0]
    ]
  },
  arcadeRush: {
    name: 'Arcade Rush',
    bpm: 148,
    swing: false,
    grid: [
      [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
      [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      [1,0,1,1, 0,1,1,0, 1,0,1,1, 0,1,0,1]
    ]
  },
  ambientDrift: {
    name: 'Ambient Drift',
    bpm: 96,
    swing: false,
    grid: [
      [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
      [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
      [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,1,0],
      [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
      [1,0,0,0, 0,1,0,0, 0,0,0,1, 0,0,1,0]
    ]
  }
};

var PADS = [
  { note: 'C4', key: 'A', freq: 261.63 },
  { note: 'D4', key: 'S', freq: 293.66 },
  { note: 'Eb4', key: 'D', freq: 311.13 },
  { note: 'F4', key: 'F', freq: 349.23 },
  { note: 'G4', key: 'G', freq: 392.00 },
  { note: 'Ab4', key: 'H', freq: 415.30 },
  { note: 'Bb4', key: 'J', freq: 466.16 },
  { note: 'C5', key: 'K', freq: 523.25 }
];

// State
var grid = cloneGrid(PRESETS.cyberFunk.grid);
var mutedTracks = [false, false, false, false, false];
var activePreset = 'cyberFunk';
var bpm = 118;
var swing = true;
var isPlaying = false;
var currentStep = 0;
var visualStep = -1;
var nextNoteTime = 0;
var schedTimer = null;

function cloneGrid(g) {
  return g.map(function (row) { return row.slice(); });
}
