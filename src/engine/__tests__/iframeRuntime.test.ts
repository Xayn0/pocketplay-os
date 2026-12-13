import { Script } from 'node:vm';
import { describe, expect, it } from 'vitest';
import * as runtimes from '../iframe-runtime';
import { guardedEngine } from '../iframe-runtime';
import { orderedFragments, stripDocHeader } from '../../lib/inlineScript';

const SOURCES = Object.entries(runtimes).filter(
  (entry): entry is [string, string] => entry[0].endsWith('_JS') && typeof entry[1] === 'string',
);

describe('iframe runtime assembly', () => {
  it('exports the kit and all eight archetype engines', () => {
    expect(SOURCES.map(([name]) => name).sort()).toEqual([
      'ARCADE_JS', 'ART_JS', 'CONVERTER_JS', 'MUSIC_JS', 'PHYSICS_JS', 'PUZZLE_JS', 'RUNTIME_JS', 'STUDY_JS', 'TIMER_JS',
    ]);
  });

  it.each(SOURCES)('%s parses as a classic script', (_name, src) => {
    expect(() => new Script(src)).not.toThrow();
  });

  it.each(SOURCES)('%s is safe to inline in a sandboxed <script> block', (_name, src) => {
    expect(src).not.toMatch(/<\/script/i);
    expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
    expect(src).not.toMatch(/\beval\s*\(|new\s+Function\s*\(/);
    expect(src).not.toMatch(/window\s*\.\s*(?:top|parent)\b/);
    expect(src).not.toContain('\r');
  });

  it.each(SOURCES)('%s does not ship the source files\' documentation headers', (_name, src) => {
    expect(src).not.toContain('Fragment of the');
    expect(src).not.toContain('Engine body:');
  });

  it('wraps engine fragments in one guarded closure', () => {
    const src = guardedEngine(['/**\n * doc\n */\nvar a = 1;\n', 'var b = a + 1;\r\n']);
    expect(src).toBe(
      [
        '(function () {',
        '  var K = window.PPKit;',
        '  if (!K) return;',
        '  try {',
        '  var a = 1;',
        '',
        '  var b = a + 1;',
        '  } catch (err) { K.report(err); }',
        '})();',
      ].join('\n'),
    );
  });

  it('strips only the leading documentation block', () => {
    expect(stripDocHeader('/** a */\n/** b */\nx();\n')).toBe('/** b */\nx();');
    expect(stripDocHeader('x(); /** not a header */')).toBe('x(); /** not a header */');
  });

  it('orders glob-loaded fragments by their numeric file prefix', () => {
    expect(orderedFragments({ './b/10-z.js': 'c', './b/02-y.js': 'b', './b/01-x.js': 'a' })).toEqual(['a', 'b', 'c']);
  });
});
