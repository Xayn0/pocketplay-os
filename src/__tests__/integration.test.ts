import { describe, it, expect, beforeEach } from 'vitest';
import { synthesizeToy, evolveToy } from '../engine';
import {
  verifyAndRepairToy,
  buildSandboxedSrcDoc,
  SANDBOX_CSP,
  encodeRemixHash,
  decodeRemixHash,
  exportOsAppJson,
  importOsAppJson,
  exportStandaloneHtml,
  saveApp,
  loadApps,
  deleteApp,
  rollbackAppVersion,
  setAppStorageValue,
  getAppStorageData,
  computeAppFootprintBytes,
  resetVault,
} from '../runtime';
import { createDefaultStarterToys } from '../starters';

describe('PocketPlay OS Cross-Module Integration', () => {
  beforeEach(() => {
    resetVault();
  });

  it('validates all 8 starter toys and flagship studios through runtime verifier and sandbox wrapper', () => {
    const starters = createDefaultStarterToys();
    expect(starters).toHaveLength(8);

    for (const starter of starters) {
      const current = starter.versions.find((v) => v.version === starter.currentVersion)!;
      const { report } = verifyAndRepairToy(current.html, {
        title: starter.customization.title,
        prompt: current.prompt,
      });

      expect(report.errors).toEqual([]);
      expect(report.passed).toBe(true);
      expect(report.score).toBeGreaterThanOrEqual(80);

      const srcDoc = buildSandboxedSrcDoc(starter);
      expect(srcDoc).toContain(SANDBOX_CSP);
      expect(srcDoc).toContain('window.PocketPlay');
      expect(srcDoc).toContain(starter.id);
    }
  });

  it('runs end-to-end synthesize -> verify -> sandbox -> remix -> evolve -> storage -> rollback', async () => {
    const appV1 = await synthesizeToy({
      prompt: 'Flappy bird + slingshot targets mashup game with turbo mode for Xayn',
    });

    const v1Html = appV1.versions[0].html;
    const verifiedV1 = verifyAndRepairToy(v1Html, {
      title: appV1.customization.title,
      prompt: appV1.versions[0].prompt,
    });
    expect(verifiedV1.report.passed).toBe(true);
    expect(verifiedV1.report.score).toBeGreaterThanOrEqual(80);

    // Save into persistent vault & write isolated app state
    saveApp(appV1);
    setAppStorageValue(appV1.id, 'highScore', 420);
    expect(loadApps()).toHaveLength(1);
    expect(getAppStorageData(appV1.id)).toEqual({ highScore: 420 });

    // Share & import via URL hash remix codec
    const hash = encodeRemixHash(appV1);
    expect(hash.startsWith('#remix=')).toBe(true);
    const remixed = decodeRemixHash(hash);
    expect(remixed).not.toBeNull();
    expect(remixed!.id).not.toBe(appV1.id);
    expect(remixed!.customization.title).toBe(appV1.customization.title);

    // JSON & standalone HTML export round-trip
    const json = exportOsAppJson(appV1);
    const reimported = importOsAppJson(json);
    expect(reimported).not.toBeNull();
    expect(reimported!.versions.length).toBe(1);
    const standalone = exportStandaloneHtml(appV1);
    expect(standalone).toContain('window.PocketPlay');

    // Evolve v1 -> v2 (theme + layout + mode)
    const appV2 = await evolveToy(appV1, 'switch to light mode, move buttons to top, and add Zen mode');
    expect(appV2.currentVersion).toBe(2);
    expect(appV2.versions).toHaveLength(2);
    expect(appV2.customization.buttonLayout).toBe('top');
    expect(appV2.customization.palette.mode).toBe('light');
    expect(appV2.customization.customModes).toContain('Zen');

    const verifiedV2 = verifyAndRepairToy(appV2.versions[1].html, {
      title: appV2.customization.title,
      prompt: appV2.versions[1].prompt,
    });
    expect(verifiedV2.report.passed).toBe(true);

    saveApp(appV2);
    expect(computeAppFootprintBytes(appV2)).toBeGreaterThan(appV1.versions[0].sizeBytes);

    // Time Machine rollback back to v1 preserves v2 in history AND preserves app data
    const rolledBack = rollbackAppVersion(appV2.id, 1);
    expect(rolledBack).not.toBeNull();
    expect(rolledBack!.currentVersion).toBe(1);
    expect(rolledBack!.versions).toHaveLength(2);
    expect(getAppStorageData(appV1.id)).toEqual({ highScore: 420 });

    // Deleting frees both app & per-app storage data
    const remaining = deleteApp(appV1.id);
    expect(remaining).toHaveLength(0);
    expect(getAppStorageData(appV1.id)).toEqual({});
  });
});
