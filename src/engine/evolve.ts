import type { ProviderConfig, BuildProgressEvent, ToyApp, ToyCustomization, ToyVersion } from '../types/os';
import { isAiGeneratedHtml } from './aiHtml';
import {
  blueprintFromTraits,
  capabilitiesFor,
  describeBlueprint,
  MECHANIC_LABEL,
  readBlueprint,
  skillsForBlueprint,
  type ToyBlueprint,
} from './blueprint';
import { resolvePalette } from './palette';
import { generateHtml, makeEmitter, throwIfAborted } from './pipeline';
import { isRemoteProvider } from './providers';
import {
  archetypeToCategory,
  detectArtSubject,
  detectAudioSubject,
  detectConverterSubject,
  detectMechanics,
  detectPhysicsSubject,
  detectPuzzleSubject,
  detectStudyTopic,
  detectTimerSubject,
  extractTraits,
  routeSkills,
} from './skills';
import { byteLength, capitalize, clamp, round2 } from './util';

export interface EvolveOptions {
  provider?: ProviderConfig;
  /** When false (default), remote provider failures propagate instead of silently falling back to offline templates. */
  allowOfflineFallback?: boolean;
  onProgress?: (e: BuildProgressEvent) => void;
  /** Cancels the evolution; the promise then rejects with an `AbortError`. */
  signal?: AbortSignal;
}

const EMOJI_RE = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*/u;

interface EvolutionPlan {
  blueprint: ToyBlueprint;
  customization: ToyCustomization;
  changes: string[];
}

/**
 * Parses an evolution prompt into concrete blueprint + customization patches.
 */
export function planEvolution(app: ToyApp, evolutionPrompt: string, current: ToyBlueprint): EvolutionPlan {
  const prompt = evolutionPrompt.trim();
  const traits = extractTraits(prompt, app.category);
  const lower = prompt.toLowerCase();
  const bp: ToyBlueprint = { ...current, mechanics: [...current.mechanics] };
  const c: ToyCustomization = {
    ...app.customization,
    palette: { ...app.customization.palette },
    customModes: [...app.customization.customModes],
  };
  const changes: string[] = [];

  // Title first, then scrub it so its words don't trigger other traits.
  let scrubbed = lower;
  if (traits.explicitTitle && traits.explicitTitle !== c.title) {
    changes.push(`Renamed "${c.title}" → "${traits.explicitTitle}"`);
    c.title = traits.explicitTitle;
    scrubbed = scrubbed.split(traits.explicitTitle.toLowerCase()).join(' ');
  }

  const emoji = EMOJI_RE.exec(prompt)?.[0];
  if (emoji && emoji !== c.icon) {
    c.icon = emoji;
    changes.push(`New icon ${emoji}`);
  }

  if (traits.paletteHint || traits.themeModeHint) {
    const next = resolvePalette(traits.paletteHint, traits.themeModeHint, c.palette);
    if (next.id !== c.palette.id || next.mode !== c.palette.mode || next.primary !== c.palette.primary) {
      c.palette = next;
      c.badgeColor = next.primary;
      changes.push(`Theme → ${next.name} (${next.mode})`);
    }
  }

  if (traits.buttonLayoutHint && traits.buttonLayoutHint !== c.buttonLayout) {
    c.buttonLayout = traits.buttonLayoutHint;
    changes.push(`Controls moved to ${traits.buttonLayoutHint}`);
  }

  if (/\b(?:remove|hide|drop)\b[^.,;]*\b(?:creator|badge|name tag)\b/.test(lower) && c.creatorName) {
    changes.push(`Removed "Made for ${c.creatorName}" badge`);
    c.creatorName = undefined;
  } else if (traits.creatorName && traits.creatorName !== c.creatorName) {
    c.creatorName = traits.creatorName;
    changes.push(`Made for ${traits.creatorName}`);
  }

  for (const m of traits.removedModes) {
    const idx = c.customModes.findIndex((x) => x.toLowerCase() === m.toLowerCase());
    if (idx >= 0) {
      c.customModes.splice(idx, 1);
      changes.push(`Removed ${m} mode`);
    }
  }
  for (const m of traits.customModes) {
    if (!c.customModes.some((x) => x.toLowerCase() === m.toLowerCase())) {
      c.customModes.push(m);
      changes.push(`Added ${m} mode`);
    }
  }

  if (traits.gravityMultiplier !== 1) {
    const next = round2(clamp(bp.gravity * traits.gravityMultiplier, 0.1, 3));
    if (next !== bp.gravity) {
      changes.push(`Gravity ×${bp.gravity} → ×${next}`);
      bp.gravity = next;
    }
  }
  if (traits.speedMultiplier !== 1) {
    const next = round2(clamp(bp.speed * traits.speedMultiplier, 0.25, 4));
    if (next !== bp.speed) {
      changes.push(`Speed ×${bp.speed} → ×${next}`);
      bp.speed = next;
    }
  }

  if (bp.archetype === 'arcade') {
    if (traits.powerups && !bp.powerups) {
      bp.powerups = true;
      changes.push('Added power-ups (shield, 2× score, slow-mo)');
    }
    for (const m of detectMechanics(scrubbed)) {
      if (!bp.mechanics.includes(m) && !/\b(?:remove|no more|without)\b/.test(scrubbed)) {
        bp.mechanics.push(m);
        changes.push(`Mashed in ${MECHANIC_LABEL[m]}`);
      }
    }
  } else if (bp.archetype === 'puzzle') {
    const s = detectPuzzleSubject(scrubbed);
    if (s && s !== bp.puzzleSubject) { bp.puzzleSubject = s; changes.push(`Puzzle → ${s}`); }
  } else if (bp.archetype === 'physics') {
    const s = detectPhysicsSubject(scrubbed);
    if (s && s !== bp.physicsSubject) { bp.physicsSubject = s; changes.push(`Simulation → ${s}`); }
  } else if (bp.archetype === 'music') {
    const s = detectAudioSubject(scrubbed);
    if (s && s !== bp.audioSubject) { bp.audioSubject = s; changes.push(`Instrument → ${s}`); }
  } else if (bp.archetype === 'art') {
    const s = detectArtSubject(scrubbed);
    if (s && s !== bp.artSubject) { bp.artSubject = s; changes.push(`Brush → ${s}`); }
  } else if (bp.archetype === 'timer') {
    const s = detectTimerSubject(scrubbed);
    if (s && s !== bp.timerSubject) { bp.timerSubject = s; changes.push(`Timer → ${s}`); }
  } else if (bp.archetype === 'converter') {
    const s = detectConverterSubject(scrubbed);
    if (s && s !== bp.converterSubject) { bp.converterSubject = s; changes.push(`Tool → ${s}`); }
  } else if (bp.archetype === 'study') {
    const s = detectStudyTopic(scrubbed);
    if (s && s !== bp.studyTopic) { bp.studyTopic = s; changes.push(`Deck → ${s}`); }
  }

  const subtitleWasAuto = !app.customization.subtitle || app.customization.subtitle === capitalize(describeBlueprint(current));
  if (subtitleWasAuto) c.subtitle = capitalize(describeBlueprint(bp));

  return { blueprint: bp, customization: c, changes };
}

/**
 * Applies a plain-English change request to a toy, producing a new immutable
 * version while keeping every prior version intact.
 */
export async function evolveToy(app: ToyApp, evolutionPrompt: string, options: EvolveOptions = {}): Promise<ToyApp> {
  const emit = makeEmitter(options.onProgress);
  const prompt = evolutionPrompt.trim();
  try {
    await emit('intake', 'Reading your change request', 0.05, { detail: prompt.slice(0, 120) });
    const latest = app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1];
    const aiBuilt = latest ? isAiGeneratedHtml(latest.html) : false;
    if (aiBuilt && !isRemoteProvider(options.provider)) {
      throw new Error(
        'This custom app was built with live AI. Switch to an AI engine (Pollinations, Puter, or BYOK) to evolve its code, or use Customize to update its name, icon, and palette.',
      );
    }
    const current = (latest && readBlueprint(latest.html)) ?? blueprintFromTraits(routeSkills(app.description, app.category).traits);
    const plan = planEvolution(app, prompt, current);
    const skills = skillsForBlueprint(plan.blueprint, latest?.skillsUsed ?? []);
    await emit('skills', `Loaded ${skills.length} curated skills`, 0.15, { skills });
    await emit('blueprint', plan.changes.length ? `Planned ${plan.changes.length} change(s)` : 'Refining the current build', 0.3, {
      detail: plan.changes.join(' · ') || prompt,
      skills,
    });

    const capabilities = capabilitiesFor(skills);
    const providerPrompt = `${app.description}\n\nChange request: ${prompt}`;
    throwIfAborted(options.signal);
    const gen = await generateHtml(
      plan.blueprint, plan.customization, app.slug, skills, capabilities, providerPrompt, options.provider, emit,
      latest?.html, options.signal, options.allowOfflineFallback === true,
    );
    throwIfAborted(options.signal);

    await emit('verify', gen.report.passed ? `Verified · score ${gen.report.score}` : 'Verification warnings', 0.84, {
      detail: [...gen.report.errors, ...gen.report.warnings].join('; ') || undefined,
    });
    const nextVersion = Math.max(app.currentVersion, ...app.versions.map((v) => v.version)) + 1;
    await emit('package', `Packaging version ${nextVersion}`, 0.94);

    const now = Math.max(Date.now(), app.updatedAt + 1, (latest?.timestamp ?? 0) + 1);
    const changelog = [
      plan.changes.length ? `${plan.changes.join('; ')}.` : `Refined build: ${prompt}`,
      ...gen.notes,
    ].join(' ');
    const version: ToyVersion = {
      version: nextVersion,
      timestamp: now,
      prompt,
      changelog,
      skillsUsed: skills,
      html: gen.html,
      sizeBytes: byteLength(gen.html),
      verificationScore: gen.report.score,
    };
    const next: ToyApp = {
      ...app,
      category: app.category === 'ai-sim' ? 'ai-sim' : archetypeToCategory(plan.blueprint.archetype),
      updatedAt: now,
      currentVersion: nextVersion,
      customization: plan.customization,
      capabilities,
      versions: [...app.versions, version],
    };
    throwIfAborted(options.signal);
    await emit('complete', `${plan.customization.title} v${nextVersion} is ready`, 1, { skills });
    return next;
  } catch (err) {
    if (options.signal?.aborted) throw err;
    await emit('error', 'Evolution failed', 1, { detail: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
