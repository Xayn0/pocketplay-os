import type {
  BuildProgressEvent,
  ProviderConfig,
  SkillId,
  ToyApp,
  ToyCapabilities,
  ToyCategory,
  ToyCustomization,
  ToyVersion,
  VerificationReport,
} from '../types/os';
import { resolveEffectiveProviderConfig } from '../config/envKeys';
import { embedAiOrigin, extractTitleFromHtml } from './aiHtml';
import {
  blueprintFromTraits,
  buildCustomization,
  capabilitiesFor,
  describeBlueprint,
  type ToyBlueprint,
} from './blueprint';
import { generateWithProvider, isRemoteProvider, PROVIDER_DISPLAY_NAMES } from './providers';
import { renderToyHtml } from './render/document';
import { routeSkills } from './skills';
import { byteLength, capitalize, makeId, slugify, tick } from './util';
import { verifyToyHtml } from './verifyToy';

export interface SynthesizeRequest {
  prompt: string;
  categoryHint?: ToyCategory;
  customization?: Partial<ToyCustomization>;
  provider?: ProviderConfig;
  /** When false (default), remote provider failures propagate instead of silently falling back to offline templates. */
  allowOfflineFallback?: boolean;
  onProgress?: (e: BuildProgressEvent) => void;
  /** Cancels the build; the promise then rejects with an `AbortError`. */
  signal?: AbortSignal;
}

type Emit = (stage: BuildProgressEvent['stage'], label: string, progress: number, extra?: Partial<BuildProgressEvent>) => Promise<void>;

export function makeEmitter(onProgress?: (e: BuildProgressEvent) => void): Emit {
  return async (stage, label, progress, extra) => {
    try {
      onProgress?.({ stage, label, progress, ...extra });
    } catch {
      /* a faulty listener must never break the build */
    }
    await tick();
  };
}

function abortError(): Error {
  const err = new Error('The operation was aborted');
  err.name = 'AbortError';
  return err;
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError();
}

interface GeneratedHtml {
  html: string;
  report: VerificationReport;
  notes: string[];
  usedProvider: boolean;
}

export async function generateHtml(
  bp: ToyBlueprint,
  customization: ToyCustomization,
  slug: string,
  skills: SkillId[],
  capabilities: ToyCapabilities,
  prompt: string,
  provider: ProviderConfig | undefined,
  emit: Emit,
  existingHtml?: string,
  signal?: AbortSignal,
  allowOfflineFallback = false,
): Promise<GeneratedHtml> {
  const notes: string[] = [];
  if (isRemoteProvider(provider)) {
    const effectiveProvider = resolveEffectiveProviderConfig(provider);
    const providerLabel = PROVIDER_DISPLAY_NAMES[effectiveProvider.mode];
    await emit('synthesize', `Asking ${providerLabel} to write the toy`, 0.45, { detail: effectiveProvider.model, skills });
    try {
      const res = await generateWithProvider(effectiveProvider, {
        prompt,
        skills,
        customization,
        capabilities,
        existingHtml,
        signal,
      });
      throwIfAborted(signal);
      await emit('lint', 'Linting model output', 0.68);
      let report = verifyToyHtml(embedAiOrigin(res.html));
      let finalNotes = res.notes;

      // Skip instant self-repair on Pollinations (45s IP rate limit would trigger HTTP 402);
      // keep 1 targeted self-repair retry for all other remote providers.
      if (!report.passed) {
        throwIfAborted(signal);
        const firstErrors = [...report.errors];
        if (effectiveProvider.mode === 'pollinations') {
          throw new Error(`model output failed verification (${firstErrors.join('; ')})`);
        }
        await emit('synthesize', `Auto-repairing output with ${providerLabel}...`, 0.74, {
          detail: firstErrors.join('; '),
          skills,
        });
        try {
          const repairedRes = await generateWithProvider(effectiveProvider, {
            prompt,
            skills,
            customization,
            capabilities,
            existingHtml,
            repairFeedback: { previousHtml: res.html, errors: firstErrors },
            signal,
          });
          throwIfAborted(signal);
          await emit('lint', 'Re-verifying repaired output', 0.79);
          report = verifyToyHtml(embedAiOrigin(repairedRes.html));
          if (!report.passed) {
            throw new Error(`model output failed verification (${report.errors.join('; ')})`);
          }
          finalNotes = `${repairedRes.notes} (Passed after 1 self-repair retry.)`;
        } catch (repairErr) {
          throwIfAborted(signal);
          const repairMsg = repairErr instanceof Error ? repairErr.message : String(repairErr);
          if (/failed verification/.test(repairMsg)) throw repairErr;
          throw new Error(`model output failed verification (${firstErrors.join('; ')}; retry failed: ${repairMsg})`);
        }
      }

      notes.push(finalNotes, ...report.repairNotes);
      const { html, ...rest } = report;
      return { html, report: rest, notes, usedProvider: true };
    } catch (err) {
      throwIfAborted(signal);
      // Never silently replace a failed remote AI request with a random offline template unless explicitly requested.
      if (!allowOfflineFallback) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      notes.push(`Built offline (template fallback: ${msg}). Provider ${effectiveProvider.mode} unavailable, used the offline templates (builtin-smart) instead.`);
      await emit('synthesize', 'Provider unavailable — switching to the built-in engine', 0.5, { detail: msg, skills });
    }
  } else {
    await emit('synthesize', 'Synthesizing playable HTML offline', 0.45, { skills });
  }
  const raw = renderToyHtml(bp, customization, slug);
  await emit('lint', 'Linting for sandbox safety', 0.7);
  const { html, ...report } = verifyToyHtml(raw);
  return { html, report, notes, usedProvider: false };
}

/**
 * Turns a plain-English idea into a playable, versioned PocketPlay mini-app.
 * Uses the configured remote AI backend cleanly (throwing on error unless
 * `allowOfflineFallback` is explicitly true), or renders offline templates for
 * `builtin-smart`.
 */
export async function synthesizeToy(request: SynthesizeRequest): Promise<ToyApp> {
  const emit = makeEmitter(request.onProgress);
  const prompt = (request.prompt ?? '').trim() || 'a fun arcade game';
  try {
    await emit('intake', 'Reading your idea', 0.05, { detail: prompt.slice(0, 120) });
    const route = routeSkills(prompt, request.categoryHint);
    await emit('skills', `Loaded ${route.skills.length} curated skills`, 0.15, { skills: route.skills });
    const bp = blueprintFromTraits(route.traits);
    const customization = buildCustomization(prompt, route.traits, route.traits.matchedKnownArchetype, request.customization);
    await emit('blueprint', `Blueprint: ${route.traits.matchedKnownArchetype ? describeBlueprint(bp) : customization.title}`, 0.3, {
      detail: `${customization.title} · ${customization.palette.name} · controls ${customization.buttonLayout}`,
      skills: route.skills,
    });

    const id = makeId();
    const initialSlug = `${slugify(customization.title)}-${id.slice(-4)}`;
    const capabilities = capabilitiesFor(route.skills);
    throwIfAborted(request.signal);
    const gen = await generateHtml(
      bp, customization, initialSlug, route.skills, capabilities, prompt, request.provider, emit, undefined, request.signal, request.allowOfflineFallback === true,
    );
    throwIfAborted(request.signal);

    // If a remote AI model produced a clean <title> and the prompt wasn't explicitly named, refine title.
    if (gen.usedProvider && !request.customization?.title && !route.traits.explicitTitle) {
      const htmlTitle = extractTitleFromHtml(gen.html);
      const wordCount = prompt.split(/\s+/).filter(Boolean).length;
      if (htmlTitle && (customization.title === 'Custom App' || (!route.traits.matchedKnownArchetype && wordCount > 7))) {
        customization.title = htmlTitle;
      }
      if (!route.traits.matchedKnownArchetype) {
        customization.subtitle = 'Custom AI App';
      }
    }
    const slug = `${slugify(customization.title)}-${id.slice(-4)}`;

    await emit('verify', gen.report.passed ? `Verified · score ${gen.report.score}` : 'Verification warnings', 0.84, {
      detail: [...gen.report.errors, ...gen.report.warnings].join('; ') || undefined,
    });
    await emit('package', 'Packaging version 1', 0.94);

    const now = Date.now();
    const initialLabel = gen.usedProvider
      ? `${customization.title}`
      : capitalize(describeBlueprint(bp));
    const version: ToyVersion = {
      version: 1,
      timestamp: now,
      prompt,
      changelog: [`Initial build: ${initialLabel}.`, ...gen.notes].join(' '),
      skillsUsed: route.skills,
      html: gen.html,
      sizeBytes: byteLength(gen.html),
      verificationScore: gen.report.score,
    };
    const app: ToyApp = {
      id,
      slug,
      category: route.category,
      description: prompt.slice(0, 280),
      createdAt: now,
      updatedAt: now,
      currentVersion: 1,
      customization,
      capabilities,
      versions: [version],
    };
    throwIfAborted(request.signal);
    await emit('complete', `${customization.title} is ready`, 1, { skills: route.skills });
    return app;
  } catch (err) {
    if (request.signal?.aborted) throw err;
    await emit('error', 'Build failed', 1, { detail: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
