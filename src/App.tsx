import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  BuildProgressEvent,
  ProviderConfig,
  ToyApp,
  ToyCustomization,
  ToyVersion,
} from './types/os';
import {
  evolveToy,
  isAiGeneratedHtml,
  patchCustomAppHtml,
  planEvolution,
  readBlueprint,
  renderToyHtml,
  routeSkills,
  type ToyArchetype,
  type ToyBlueprint,
} from './engine';
import {
  decodeRemixHash,
  deleteApp,
  encodeRemixUrl,
  importOsAppJson,
  isAppVaultPersisted,
  loadApps,
  loadPreferences,
  loadProviderConfig,
  migrateLegacyProviderIfNeeded,
  resetVault,
  rollbackAppVersion,
  saveApp,
  saveApps,
  savePreferences,
  saveProviderConfig,
  utf8ByteLength,
  verifyAndRepairToy,
  type OsPreferences,
} from './runtime';
import {
  buildChaosPendulumHtml,
  buildFlapSlingHtml,
  buildGravityWellsHtml,
  buildMiniEvoWalkerHtml,
  buildPocketSynthHtml,
  createDefaultStarterToys,
  createFlagshipStudioApps,
  type StarterBuildOptions,
} from './starters';
import { HomeScreen } from './components/HomeScreen';
import { CreatorStudio } from './components/CreatorStudio';
import { ToyRunner } from './components/ToyRunner';
import { CustomizeModal } from './components/CustomizeModal';
import { TimeMachineModal } from './components/TimeMachineModal';
import { InspectorModal } from './components/InspectorModal';
import { SettingsModal } from './components/SettingsModal';
import { ReportModal } from './components/ReportModal';
import { RemixImportBanner } from './components/RemixImportBanner';

type StarterBuilder = (options?: StarterBuildOptions) => string;

const STARTER_BUILDERS: Record<string, StarterBuilder> = {
  flapsling: buildFlapSlingHtml,
  'chaos-pendulum-lab': buildChaosPendulumHtml,
  'beatbox-16': buildPocketSynthHtml,
  'mini-evobot': buildMiniEvoWalkerHtml,
  'gravity-wells': buildGravityWellsHtml,
};

const STARTER_BLUEPRINTS: Record<string, ToyBlueprint> = {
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

const STORAGE_FULL_NOTE = 'Device storage is full, so this change will be lost on restart. Delete or export toys to free space.';

function getActiveVersion(app: ToyApp): ToyVersion | undefined {
  return app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1];
}

function isBespokeStarter(app: ToyApp): boolean {
  if (!app.isStarter || !STARTER_BUILDERS[app.slug]) return false;
  const active = getActiveVersion(app);
  if (active && readBlueprint(active.html)) return false;
  return true;
}

function wantsArchetypeSwitch(prompt: string, currentArchetype: ToyArchetype): boolean {
  for (const entry of EXPLICIT_ARCHETYPE_PATTERNS) {
    if (entry.archetype !== currentArchetype && entry.re.test(prompt)) {
      return true;
    }
  }
  return false;
}

function describeCustomizationChanges(prev: ToyCustomization, next: ToyCustomization): string {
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

function hydrateInitialVault(): { apps: ToyApp[]; prefs: OsPreferences } {
  let prefs = loadPreferences();
  let apps = loadApps();
  if (!prefs.initialized && apps.length === 0) {
    apps = createDefaultStarterToys();
    saveApps(apps);
    prefs = savePreferences({ initialized: true, studiosMigratedV2: true, providerMigratedV2: true });
  } else {
    if (!prefs.studiosMigratedV2) {
      // Non-destructive v2.0 migration: add the 3 Flagship AI Studios to existing vaults
      // without touching or removing any user-created toys.
      const studios = createFlagshipStudioApps();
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

export function App() {
  const initial = useMemo(() => hydrateInitialVault(), []);
  const [apps, setApps] = useState<ToyApp[]>(initial.apps);
  const [preferences, setPreferences] = useState<OsPreferences>(initial.prefs);
  const [provider, setProvider] = useState<ProviderConfig>(() => loadProviderConfig());

  const [runningAppId, setRunningAppId] = useState<string | null>(null);
  const [runnerEvolveOpen, setRunnerEvolveOpen] = useState(false);

  const [creatorOpen, setCreatorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [customizeAppId, setCustomizeAppId] = useState<string | null>(null);
  const [timeMachineAppId, setTimeMachineAppId] = useState<string | null>(null);
  const [inspectorAppId, setInspectorAppId] = useState<string | null>(null);
  const [reportAppId, setReportAppId] = useState<string | null>(null);

  const [pendingRemix, setPendingRemix] = useState<ToyApp | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.location.hash ? decodeRemixHash(window.location.hash) : null;
  });

  const [osToast, setOsToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setOsToast(message);
  }, []);

  /** Notifies after a vault write, warning when it only fit in memory. */
  const notifySaved = useCallback(
    (message: string) => {
      notify(isAppVaultPersisted() ? message : `${message} ${STORAGE_FULL_NOTE}`);
    },
    [notify],
  );

  useEffect(() => {
    if (!osToast) return;
    const timer = window.setTimeout(() => setOsToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [osToast]);

  useEffect(() => {
    const checkHash = () => {
      if (!window.location.hash) return;
      const decoded = decodeRemixHash(window.location.hash);
      if (decoded) setPendingRemix(decoded);
    };
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  const findApp = useCallback((id: string | null) => apps.find((a) => a.id === id) ?? null, [apps]);

  const runningApp = findApp(runningAppId);
  const customizeApp = findApp(customizeAppId);
  const timeMachineApp = findApp(timeMachineAppId);
  const inspectorApp = findApp(inspectorAppId);
  const reportApp = findApp(reportAppId);

  const handleUpdatePreferences = useCallback((update: Partial<OsPreferences>) => {
    const next = savePreferences(update);
    setPreferences(next);
  }, []);

  const handleUpdateProvider = useCallback((config: ProviderConfig) => {
    saveProviderConfig(config);
    setProvider(config);
  }, []);

  const handleCreatedApp = useCallback(
    (newApp: ToyApp) => {
      const updatedList = saveApp(newApp);
      setApps(updatedList);
      setCreatorOpen(false);
      setRunningAppId(newApp.id);
      setRunnerEvolveOpen(false);
      const changelog = newApp.versions[newApp.versions.length - 1]?.changelog ?? '';
      const builtMatch = /Built with [^.)]+(?:\([^)]*\))?/.exec(changelog);
      const fallbackMatch = /Built offline \(Smart Synthesizer[^)]*\)/.exec(changelog);
      const suffix = builtMatch ? ` · ${builtMatch[0]}` : fallbackMatch ? ` · ${fallbackMatch[0]}` : '';
      notifySaved(`Created ${newApp.customization.title}!${suffix}`);
    },
    [notifySaved],
  );

  const handleCustomizeSave = useCallback(
    (app: ToyApp, nextCustomization: ToyCustomization) => {
      const latest = getActiveVersion(app);
      const changelog = describeCustomizationChanges(app.customization, nextCustomization);
      let rawHtml: string;

      if (isBespokeStarter(app)) {
        const builder = STARTER_BUILDERS[app.slug];
        rawHtml = builder({
          palette: nextCustomization.palette,
          buttonLayout: nextCustomization.buttonLayout,
          creatorName: nextCustomization.creatorName,
          customModes: nextCustomization.customModes,
          title: nextCustomization.title,
        });
      } else {
        const bp = latest && !isAiGeneratedHtml(latest.html) ? readBlueprint(latest.html) : undefined;
        rawHtml = bp
          ? renderToyHtml(bp, nextCustomization, app.slug)
          : patchCustomAppHtml(latest?.html ?? '', nextCustomization);
      }

      const verified = verifyAndRepairToy(rawHtml, {
        title: nextCustomization.title,
        prompt: changelog,
      });

      if (!verified.report.passed) {
        notify(verified.report.errors[0] || 'Customization failed verification.');
        return;
      }

      const nextVersion = Math.max(app.currentVersion, ...app.versions.map((v) => v.version)) + 1;
      const now = Math.max(Date.now(), app.updatedAt + 1);
      const newVersion: ToyVersion = {
        version: nextVersion,
        timestamp: now,
        prompt: changelog,
        changelog,
        skillsUsed: latest?.skillsUsed ?? ['mobile-os-ux', 'personal-customizer'],
        html: verified.html,
        sizeBytes: utf8ByteLength(verified.html),
        verificationScore: verified.report.score,
      };

      const updated: ToyApp = {
        ...app,
        updatedAt: now,
        currentVersion: nextVersion,
        customization: nextCustomization,
        versions: [...app.versions, newVersion],
      };

      const list = saveApp(updated);
      setApps(list);
      setCustomizeAppId(null);
      notifySaved(`Saved ${updated.customization.title} v${nextVersion}`);
    },
    [notify, notifySaved],
  );

  const handleEvolveApp = useCallback(
    async (
      app: ToyApp,
      evolutionPrompt: string,
      onProgress: (ev: BuildProgressEvent) => void,
      signal?: AbortSignal,
    ): Promise<{ ok: boolean; error?: string }> => {
      const prompt = evolutionPrompt.trim();
      if (!prompt) return { ok: false, error: 'Enter an evolution request first.' };

      try {
        // Pre-flight prompt safety gate before starter re-render or remote evolution.
        const preflight = verifyAndRepairToy(
          '<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body><main>ok</main></body></html>',
          { title: app.customization.title, prompt },
        );
        if (!preflight.report.passed) {
          return { ok: false, error: preflight.report.errors.join(' · ') || 'Blocked by safety policy.' };
        }

        // Starter-preserving fast path: keeps real bespoke FlapSling / Pendulum / BeatBox / MiniEvoBot intact!
        if (isBespokeStarter(app)) {
          const starterBp = STARTER_BLUEPRINTS[app.slug];
          if (starterBp && !wantsArchetypeSwitch(prompt, starterBp.archetype)) {
            onProgress({ stage: 'intake', label: 'Planning starter customization...', progress: 0.2 });
            const plan = planEvolution(app, prompt, starterBp);

            // Capture explicit speed/mode tweaks cleanly as custom modes when helpful for starters
            const nextCustomization: ToyCustomization = {
              ...plan.customization,
              customModes: [...plan.customization.customModes],
            };
            const changes = [...plan.changes];
            if (/\b2x\b|\bturbo\b|\bfaster\b/i.test(prompt) && !nextCustomization.customModes.some((m) => /turbo|2x/i.test(m))) {
              nextCustomization.customModes.push('2x Speed');
              changes.push('Added 2x Speed mode');
            }

            onProgress({ stage: 'synthesize', label: `Rebuilding ${app.customization.title}...`, progress: 0.55 });
            const builder = STARTER_BUILDERS[app.slug];
            const rawHtml = builder({
              palette: nextCustomization.palette,
              buttonLayout: nextCustomization.buttonLayout,
              creatorName: nextCustomization.creatorName,
              customModes: nextCustomization.customModes,
              title: nextCustomization.title,
            });

            onProgress({ stage: 'verify', label: 'Verifying sandbox safety...', progress: 0.85 });
            const verified = verifyAndRepairToy(rawHtml, {
              title: nextCustomization.title,
              prompt,
            });
            if (!verified.report.passed) {
              return { ok: false, error: verified.report.errors.join(' · ') || 'Blocked by verifier.' };
            }

            const latest = getActiveVersion(app);
            const nextVersion = Math.max(app.currentVersion, ...app.versions.map((v) => v.version)) + 1;
            const now = Math.max(Date.now(), app.updatedAt + 1);
            const newVersion: ToyVersion = {
              version: nextVersion,
              timestamp: now,
              prompt,
              changelog: changes.length > 0 ? `${changes.join('; ')}.` : `Refined starter: ${prompt}`,
              skillsUsed: latest?.skillsUsed ?? routeSkills(prompt, app.category).skills,
              html: verified.html,
              sizeBytes: utf8ByteLength(verified.html),
              verificationScore: verified.report.score,
            };

            const updated: ToyApp = {
              ...app,
              updatedAt: now,
              currentVersion: nextVersion,
              customization: nextCustomization,
              versions: [...app.versions, newVersion],
            };
            const list = saveApp(updated);
            setApps(list);
            onProgress({ stage: 'complete', label: `${updated.customization.title} v${nextVersion} ready`, progress: 1 });
            notifySaved(`Evolved ${updated.customization.title} → v${nextVersion}`);
            return { ok: true };
          }
        }

        // Standard synthesized evolution path (or starter switching archetype)
        const evolved = await evolveToy(app, prompt, {
          provider,
          allowOfflineFallback: false,
          onProgress,
          signal,
        });
        if (signal?.aborted) return { ok: false, error: 'Evolution cancelled.' };
        const latest = getActiveVersion(evolved);
        if (!latest) return { ok: false, error: 'Evolution produced no version.' };
        const verified = verifyAndRepairToy(latest.html, {
          title: evolved.customization.title,
          prompt,
        });
        if (!verified.report.passed) {
          return { ok: false, error: verified.report.errors.join(' · ') || 'Blocked by verifier.' };
        }

        // The toy may have been deleted, rolled back or customized while the model was
        // working: build on the stored copy, never on the snapshot evolution started from.
        const fresh = loadApps().find((a) => a.id === app.id);
        if (!fresh) {
          notify('Toy was deleted during evolution.');
          return { ok: false, error: 'Toy no longer exists.' };
        }
        const nextVersion = Math.max(...fresh.versions.map((v) => v.version), 0) + 1;
        const now = Math.max(Date.now(), fresh.updatedAt + 1);
        const updated: ToyApp = {
          ...fresh,
          category: evolved.category,
          capabilities: evolved.capabilities,
          customization: evolved.customization,
          updatedAt: now,
          currentVersion: nextVersion,
          versions: [
            ...fresh.versions,
            {
              ...latest,
              version: nextVersion,
              timestamp: now,
              html: verified.html,
              sizeBytes: utf8ByteLength(verified.html),
              verificationScore: verified.report.score,
            },
          ],
        };
        const list = saveApp(updated);
        setApps(list);
        notifySaved(`Evolved ${updated.customization.title} → v${nextVersion}`);
        return { ok: true };
      } catch (err) {
        if (signal?.aborted) return { ok: false, error: 'Evolution cancelled.' };
        return { ok: false, error: err instanceof Error ? err.message : 'Evolution failed.' };
      }
    },
    [notify, notifySaved, provider],
  );

  const handleRestoreVersion = useCallback(
    (appId: string, versionNumber: number) => {
      const updated = rollbackAppVersion(appId, versionNumber);
      if (!updated) return;
      setApps(loadApps());
      setTimeMachineAppId(null);
      notifySaved(`Restored ${updated.customization.title} to v${versionNumber}`);
    },
    [notifySaved],
  );

  const handleDeleteApp = useCallback(
    (app: ToyApp) => {
      const nextList = deleteApp(app.id);
      setApps(nextList);
      if (runningAppId === app.id) setRunningAppId(null);
      if (customizeAppId === app.id) setCustomizeAppId(null);
      if (timeMachineAppId === app.id) setTimeMachineAppId(null);
      if (inspectorAppId === app.id) setInspectorAppId(null);
      if (reportAppId === app.id) setReportAppId(null);
      notify(`Deleted ${app.customization.title}`);
    },
    [customizeAppId, inspectorAppId, notify, reportAppId, runningAppId, timeMachineAppId],
  );

  const handleCleanSlate = useCallback(() => {
    resetVault();
    const prefs = savePreferences({ initialized: true, studiosMigratedV2: true, providerMigratedV2: true });
    setPreferences(prefs);
    setApps([]);
    setRunningAppId(null);
    setCustomizeAppId(null);
    setTimeMachineAppId(null);
    setInspectorAppId(null);
    setReportAppId(null);
    setSettingsOpen(false);
    notify('Vault wiped cleanly — Ready for a fresh start!');
  }, [notify]);

  const handleRestoreStarters = useCallback(() => {
    const starters = createDefaultStarterToys();
    const current = loadApps();
    const starterIds = new Set(starters.map((s) => s.id));
    const customApps = current.filter((a) => !starterIds.has(a.id));
    const merged = [...starters, ...customApps];
    saveApps(merged);
    const prefs = savePreferences({ initialized: true, studiosMigratedV2: true, providerMigratedV2: true });
    setPreferences(prefs);
    setApps(merged);
    setSettingsOpen(false);
    notifySaved(`Restored all ${starters.length} starter toys & flagship AI studios!`);
  }, [notifySaved]);

  const handleCopyRemixLink = useCallback(
    async (app: ToyApp) => {
      const url = encodeRemixUrl(app);
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(url);
          notify(`Copied #remix link for ${app.customization.title}`);
          return;
        } catch {
          // Fall through to honest guidance when clipboard access is denied
        }
      }
      notify(`Copy #remix link from Inspector → Export for ${app.customization.title}`);
    },
    [notify],
  );

  const handleImportOsAppFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const imported = importOsAppJson(text);
        if (!imported) {
          notify('Invalid or unsafe .osapp.json file.');
          return;
        }
        const list = saveApp(imported);
        setApps(list);
        setRunningAppId(imported.id);
        notifySaved(`Imported ${imported.customization.title}!`);
      };
      reader.readAsText(file);
    },
    [notify, notifySaved],
  );

  const clearRemixHash = () => {
    try {
      if (typeof window !== 'undefined' && window.location.hash.includes('remix=')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // Ignore history restrictions
    }
  };

  const handleAcceptRemix = useCallback(() => {
    if (!pendingRemix) return;
    const list = saveApp(pendingRemix);
    setApps(list);
    setRunningAppId(pendingRemix.id);
    setRunnerEvolveOpen(false);
    setPendingRemix(null);
    clearRemixHash();
    notifySaved(`Saved & launched ${pendingRemix.customization.title}!`);
  }, [notifySaved, pendingRemix]);

  const handleDismissRemix = useCallback(() => {
    setPendingRemix(null);
    clearRemixHash();
  }, []);

  return (
    <div className="h-full w-full relative overflow-hidden">
      <HomeScreen
        apps={apps}
        wallpaperId={preferences.wallpaper ?? 'midnight-neon'}
        provider={provider}
        onSelectWallpaper={(wallpaper) => handleUpdatePreferences({ wallpaper })}
        onLaunchApp={(app) => {
          setRunningAppId(app.id);
          setRunnerEvolveOpen(false);
        }}
        onOpenCreator={() => setCreatorOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCustomize={(app) => setCustomizeAppId(app.id)}
        onOpenEvolve={(app) => {
          setRunningAppId(app.id);
          setRunnerEvolveOpen(true);
        }}
        onOpenTimeMachine={(app) => setTimeMachineAppId(app.id)}
        onOpenInspector={(app) => setInspectorAppId(app.id)}
        onCopyRemixLink={handleCopyRemixLink}
        onDeleteApp={handleDeleteApp}
        onRestoreStarters={handleRestoreStarters}
        onImportOsAppFile={handleImportOsAppFile}
        topBanner={
          pendingRemix ? (
            <RemixImportBanner
              remixApp={pendingRemix}
              onPlayAndSave={handleAcceptRemix}
              onDismiss={handleDismissRemix}
            />
          ) : null
        }
      />

      {/* Active Sandboxed Toy Runner */}
      {runningApp && (
        <ToyRunner
          app={runningApp}
          hapticsEnabled={preferences.hapticsEnabled !== false}
          initialEvolveOpen={runnerEvolveOpen}
          onGoHome={() => {
            setRunningAppId(null);
            setRunnerEvolveOpen(false);
          }}
          onOpenCustomize={() => setCustomizeAppId(runningApp.id)}
          onOpenTimeMachine={() => setTimeMachineAppId(runningApp.id)}
          onOpenInspector={() => setInspectorAppId(runningApp.id)}
          onOpenReport={() => setReportAppId(runningApp.id)}
          onCopyRemixLink={() => handleCopyRemixLink(runningApp)}
          onEvolve={(prompt, onProgress, signal) => handleEvolveApp(runningApp, prompt, onProgress, signal)}
        />
      )}

      {/* Creator Studio Modal */}
      {creatorOpen && (
        <CreatorStudio
          defaultCreatorName={preferences.creatorName}
          defaultButtonLayout={preferences.defaultButtonLayout}
          provider={provider}
          onUpdateProvider={handleUpdateProvider}
          onClose={() => setCreatorOpen(false)}
          onCreated={handleCreatedApp}
        />
      )}

      {/* Customize Modal */}
      {customizeApp && (
        <CustomizeModal
          app={customizeApp}
          onClose={() => setCustomizeAppId(null)}
          onSave={(next) => handleCustomizeSave(customizeApp, next)}
          onDelete={handleDeleteApp}
        />
      )}

      {/* Time Machine Modal */}
      {timeMachineApp && (
        <TimeMachineModal
          app={timeMachineApp}
          onClose={() => setTimeMachineAppId(null)}
          onRestoreVersion={(v) => handleRestoreVersion(timeMachineApp.id, v)}
        />
      )}

      {/* Inspector & Export Modal */}
      {inspectorApp && (
        <InspectorModal
          app={inspectorApp}
          onClose={() => setInspectorAppId(null)}
          onNotify={notify}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          apps={apps}
          preferences={preferences}
          provider={provider}
          onClose={() => setSettingsOpen(false)}
          onUpdatePreferences={handleUpdatePreferences}
          onUpdateProvider={handleUpdateProvider}
          onCleanSlate={handleCleanSlate}
          onRestoreStarters={handleRestoreStarters}
        />
      )}

      {/* Report Modal */}
      {reportApp && (
        <ReportModal
          app={reportApp}
          onClose={() => setReportAppId(null)}
          onDeleteApp={handleDeleteApp}
        />
      )}

      {/* Global OS Toast Notification */}
      {osToast && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-4 right-4 z-[60] max-w-[85vw] px-3.5 py-2 rounded-lg bg-[#22242c] border border-[#383c4a] text-xs font-medium text-slate-100 shadow-xl"
        >
          {osToast}
        </div>
      )}
    </div>
  );
}

export default App;
