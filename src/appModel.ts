/**
 * App-level model helpers used by App.tsx: first-launch hydration and
 * migrations of the vault, starter rebuild tables, and small helpers for
 * evolve/customize decisions.
 */
import type { ToyApp, ToyCustomization, ToyVersion } from './types/os';
import { readBlueprint, type ToyArchetype, type ToyBlueprint } from './engine';
import {
  loadApps,
  loadPreferences,
  migrateLegacyProviderIfNeeded,
  saveApps,
  savePreferences,
  type OsPreferences,
} from './runtime';
import {
  buildChaosPendulumHtml,
  buildFlapSlingHtml,
  buildGravityWellsHtml,
  buildMiniEvoWalkerHtml,
  buildPocketSynthHtml,
  createDefaultStarterToys,
  createLinkedStudioApps,
  type StarterBuildOptions,
} from './starters';

type StarterBuilder = (options?: StarterBuildOptions) => string;

export const STARTER_BUILDERS: Record<string, StarterBuilder> = {
  flapsling: buildFlapSlingHtml,
  'chaos-pendulum-lab': buildChaosPendulumHtml,
  'beatbox-16': buildPocketSynthHtml,
  'mini-evobot': buildMiniEvoWalkerHtml,
  'gravity-wells': buildGravityWellsHtml,
};

export const STARTER_BLUEPRINTS: Record<string, ToyBlueprint> = {
  flapsling: { archetype: 'arcade', mechanics: ['flappy', 'slingshot'], gravity: 1, speed: 1, powerups: false },
  'chaos-pendulum-lab': { archetype: 'physics', mechanics: [], gravity: 1, speed: 1, powerups: false, physicsSubject: 'pendulum' },
  'beatbox-16': { archetype: 'music', mechanics: [], gravity: 1, speed: 1, powerups: false, audioSubject: 'beat' },
  'mini-evobot': { archetype: 'physics', mechanics: [], gravity: 1, speed: 1, powerups: false, physicsSubject: 'walker' },
  'gravity-wells': { archetype: 'physics', mechanics: [], gravity: 1, speed: 1, powerups: false, physicsSubject: 'orbit' },
};

const EXPLICIT_ARCHETYPE_PATTERNS: Array<{ archetype: ToyArchetype; re: RegExp }> = [
  { archetype: 'puzzle', re: /\b(?:s[ou]dok[ou]|2048|minesweeper|memory match)\b/i },
  { archetype: 'timer', re: /\b(?:pomodoro|stopwatch|countdown timer|habit tracker)\b/i },
  { archetype: 'study', re: /\b(?:flashcards?|study deck|vocab quiz|trivia quiz)\b/i },
  { archetype: 'art', re: /\b(?:mandala painter|pixel art|kaleidoscope|drawing app|paint studio)\b/i },
  { archetype: 'music', re: /\b(?:drum machine|piano keyboard|theremin|step sequencer)\b/i },
  { archetype: 'converter', re: /\b(?:unit converter|dice roller|decision wheel|tip calculator)\b/i },
  { archetype: 'arcade', re: /\b(?:snake game|brick breaker|breakout|space shooter|invaders)\b/i },
  { archetype: 'physics', re: /\b(?:orbit sandbox|solar system|ragdoll|pendulum lab)\b/i },
];

export const STORAGE_FULL_NOTE = 'Device storage is full, so this change will be lost on restart. Delete or export toys to free space.';

export function getActiveVersion(app: ToyApp): ToyVersion | undefined {
  return app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1];
}

export function isBespokeStarter(app: ToyApp): boolean {
  if (!app.isStarter || !STARTER_BUILDERS[app.slug]) return false;
  const active = getActiveVersion(app);
  if (active && readBlueprint(active.html)) return false;
  return true;
}

export function wantsArchetypeSwitch(prompt: string, currentArchetype: ToyArchetype): boolean {
  for (const entry of EXPLICIT_ARCHETYPE_PATTERNS) {
    if (entry.archetype !== currentArchetype && entry.re.test(prompt)) {
      return true;
    }
  }
  return false;
}

export function describeCustomizationChanges(prev: ToyCustomization, next: ToyCustomization): string {
  const notes: string[] = [];
  if (prev.title !== next.title) notes.push(`Renamed "${prev.title}" → "${next.title}"`);
  if (prev.icon !== next.icon) notes.push(`Icon → ${next.icon}`);
  if (prev.palette.id !== next.palette.id || prev.palette.mode !== next.palette.mode) {
    notes.push(`Theme → ${next.palette.name} (${next.palette.mode})`);
  }
  if (prev.buttonLayout !== next.buttonLayout) notes.push(`Controls → ${next.buttonLayout}`);
  if ((prev.creatorName ?? '') !== (next.creatorName ?? '')) {
    notes.push(next.creatorName ? `Made for ${next.creatorName}` : 'Removed creator badge');
  }
  if (prev.customModes.join('|') !== next.customModes.join('|')) {
    notes.push(`Modes → ${next.customModes.join(', ') || 'none'}`);
  }
  return notes.length > 0 ? `${notes.join('; ')}.` : 'Updated toy personalization.';
}

export function hydrateInitialVault(): { apps: ToyApp[]; prefs: OsPreferences } {
  let prefs = loadPreferences();
  let apps = loadApps();
  if (!prefs.initialized && apps.length === 0) {
    apps = createDefaultStarterToys();
    saveApps(apps);
    prefs = savePreferences({ initialized: true, studiosMigratedV2: true, providerMigratedV2: true });
  } else {
    if (!prefs.studiosMigratedV2) {
      // Non-destructive migration: add the three linked studios to existing vaults
      // without touching or removing any user-created toys.
      const studios = createLinkedStudioApps();
      const existingIds = new Set(apps.map((a) => a.id));
      const missingStudios = studios.filter((s) => !existingIds.has(s.id));
      if (missingStudios.length > 0) {
        const flapIdx = apps.findIndex((a) => a.isDefaultGame || a.slug === 'flapsling');
        if (flapIdx >= 0) {
          apps = [...apps.slice(0, flapIdx + 1), ...missingStudios, ...apps.slice(flapIdx + 1)];
        } else {
          apps = [...missingStudios, ...apps];
        }
        saveApps(apps);
      }
      prefs = savePreferences({ studiosMigratedV2: true });
    }
    prefs = migrateLegacyProviderIfNeeded(prefs);
  }
  return { apps, prefs };
}
