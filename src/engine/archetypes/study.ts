import { STUDY_JS } from '../iframe-runtime';
import type { ToyBlueprint } from '../blueprint';
import studyCss from './study.css?raw';
import { type ArchetypeParts, btn, rawCss } from './parts';

const STUDY_DECKS: Record<string, Array<[string, string]>> = {
  Spanish: [['hola', 'hello'], ['gracias', 'thank you'], ['por favor', 'please'], ['agua', 'water'], ['perro', 'dog'], ['gato', 'cat'], ['casa', 'house'], ['libro', 'book'], ['amigo', 'friend'], ['rojo', 'red']],
  French: [['bonjour', 'hello'], ['merci', 'thank you'], ["s'il vous plaît", 'please'], ['eau', 'water'], ['chien', 'dog'], ['chat', 'cat'], ['maison', 'house'], ['livre', 'book'], ['ami', 'friend'], ['rouge', 'red']],
  German: [['hallo', 'hello'], ['danke', 'thank you'], ['bitte', 'please'], ['Wasser', 'water'], ['Hund', 'dog'], ['Katze', 'cat'], ['Haus', 'house'], ['Buch', 'book']],
  Japanese: [['こんにちは (konnichiwa)', 'hello'], ['ありがとう (arigatō)', 'thank you'], ['水 (mizu)', 'water'], ['犬 (inu)', 'dog'], ['猫 (neko)', 'cat'], ['本 (hon)', 'book'], ['友達 (tomodachi)', 'friend'], ['赤 (aka)', 'red']],
  Capitals: [['France', 'Paris'], ['Japan', 'Tokyo'], ['Kenya', 'Nairobi'], ['Brazil', 'Brasília'], ['Canada', 'Ottawa'], ['Australia', 'Canberra'], ['Egypt', 'Cairo'], ['Norway', 'Oslo'], ['India', 'New Delhi'], ['Peru', 'Lima']],
  Chemistry: [['H', 'Hydrogen'], ['O', 'Oxygen'], ['Na', 'Sodium'], ['Fe', 'Iron'], ['Au', 'Gold'], ['Ag', 'Silver'], ['K', 'Potassium'], ['C', 'Carbon'], ['He', 'Helium'], ['Cu', 'Copper']],
  Math: [['7 × 8', '56'], ['6 × 7', '42'], ['9 × 9', '81'], ['12 × 11', '132'], ['8 × 6', '48'], ['15% of 80', '12'], ['√144', '12'], ['2^10', '1024'], ['3³', '27'], ['½ + ¼', '¾']],
  Coding: [['Add to the end of an array', 'push()'], ['Remove the last array item', 'pop()'], ['Strict equality operator', '==='], ['Declare a constant', 'const'], ['Turn JSON text into an object', 'JSON.parse()'], ['Length of a string s', 's.length'], ['Run code later (ms)', 'setTimeout()'], ['Loop over array values', 'for…of']],
  Space: [['Largest planet', 'Jupiter'], ['Closest planet to the Sun', 'Mercury'], ['Red planet', 'Mars'], ['Our galaxy', 'Milky Way'], ['Planet with famous rings', 'Saturn'], ['Nearest star to Earth', 'The Sun'], ['Earth’s natural satellite', 'The Moon'], ['Hottest planet', 'Venus']],
  Biology: [['Powerhouse of the cell', 'Mitochondria'], ['Molecule carrying genetic code', 'DNA'], ['Largest human organ', 'Skin'], ['Plants make food by…', 'Photosynthesis'], ['Number of human chromosomes', '46'], ['Red blood cells carry…', 'Oxygen']],
  General: [['Largest ocean', 'Pacific'], ['Fastest land animal', 'Cheetah'], ['Hardest natural substance', 'Diamond'], ['Water boils at (°C)', '100'], ['Number of continents', '7'], ['Largest mammal', 'Blue whale'], ['Author of Hamlet', 'Shakespeare'], ['Speed of light (km/s)', '≈ 300,000']],
};

export function studyParts(bp: ToyBlueprint): ArchetypeParts {
  const topic = bp.studyTopic ?? 'General';
  const deck = STUDY_DECKS[topic] ?? STUDY_DECKS.General;
  const controls = [
    btn('again', '✗', 'Practice Again'),
    btn('got', '✓', 'Got It', 'primary'),
    btn('add', '＋', 'Add'),
    btn('shuffle', '🔀', 'Shuffle'),
    btn('resetdeck', '↺', 'Reset'),
  ].join('');
  const stage = `<div class="st">
  <div class="st-top"><div class="st-progress"><div class="st-bar" id="st-bar"></div></div><div class="st-meta" id="st-meta">0 / ${deck.length} mastered</div></div>
  <div class="pp-tabs" role="tablist"><button class="pp-tab" data-tab="cards">🃏 Cards</button><button class="pp-tab" data-tab="quiz">❓ Quiz</button></div>
  <section class="pp-panel" id="st-cards">
    <div class="st-card" id="st-card" role="button" tabindex="0" aria-label="Flip card"><div class="st-inner"><div class="st-face st-front" id="st-front"></div><div class="st-face st-back" id="st-back"></div></div></div>
    <div class="st-timer"><div id="st-timer-bar"></div></div>
    <div class="st-hint" id="st-hint">Tap the card to flip</div>
  </section>
  <section class="pp-panel" id="st-quiz"><div class="st-q" id="st-q"></div><div class="st-opts" id="st-opts"></div><div class="st-hint" id="st-qscore"></div></section>
  <div class="st-modal" id="st-modal" role="dialog" aria-label="Add card"><div class="st-sheet"><h3>New card</h3><input id="st-in-q" placeholder="Front (question)" maxlength="120"><input id="st-in-a" placeholder="Back (answer)" maxlength="120"><div class="st-row">${btn('cancelcard', '✕', 'Cancel')}${btn('savecard', '✓', 'Save card', 'primary')}</div></div></div>
</div>`;
  const css = rawCss(studyCss);
  return { css, stage, controls, script: STUDY_JS, cfg: { study: { topic, deck } } };
}
