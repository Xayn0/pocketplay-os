// @vitest-environment node
import { Linter } from 'eslint';
import globals from 'globals';
import { describe, expect, it } from 'vitest';
import * as runtimes from '../engine/iframe-runtime';
import {
  buildChaosPendulumHtml,
  buildFlapSlingHtml,
  buildGravityWellsHtml,
  buildMiniEvoWalkerHtml,
  buildPocketSynthHtml,
} from '../starters';

/**
 * The large engines and starter games are split into fragment files that
 * share one closure, so ESLint cannot resolve names across files when it
 * lints them one by one. This lints the assembled scripts, exactly as they
 * are inlined into toy documents, for undefined and unused names.
 */
const linter = new Linter();
const config: Linter.Config[] = [
  {
    languageOptions: {
      ecmaVersion: 2019,
      sourceType: 'script',
      globals: { ...globals.browser },
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { caughtErrors: 'none', args: 'none' }],
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
    },
  },
];

function lint(code: string): string[] {
  return linter.verify(code, config).map((m) => `${m.line}:${m.column} ${m.ruleId ?? 'parse'}: ${m.message}`);
}

function lastInlineScript(html: string): string {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  return scripts[scripts.length - 1][1];
}

const runtimeSources = Object.entries(runtimes).filter(
  (entry): entry is [string, string] => entry[0].endsWith('_JS') && typeof entry[1] === 'string',
);

const starterScripts: Array<[string, string]> = [
  ['FlapSling', lastInlineScript(buildFlapSlingHtml())],
  ['Chaos Pendulum Lab', lastInlineScript(buildChaosPendulumHtml())],
  ['BeatBox 16', lastInlineScript(buildPocketSynthHtml())],
  ['Mini EvoBot', lastInlineScript(buildMiniEvoWalkerHtml())],
  ['Gravity Wells', lastInlineScript(buildGravityWellsHtml())],
];

describe('assembled inline scripts', () => {
  it.each(runtimeSources)('iframe runtime %s lints clean', (_name, src) => {
    expect(lint(src)).toEqual([]);
  });

  it.each(starterScripts)('starter %s lints clean', (_name, src) => {
    expect(lint(src)).toEqual([]);
  });
});
