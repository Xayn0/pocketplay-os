/**
 * Curated Skill identifiers automatically selected and injected by the OS router.
 */
export type SkillId =
  | 'mobile-os-ux'
  | 'personal-customizer'
  | 'arcade-2d'
  | 'physics-sandbox'
  | 'audio-synth'
  | 'canvas-art'
  | 'utility-studio'
  | 'offline-vault';

/**
 * High-level interactive toy / mini-app categories supported by PocketPlay OS.
 */
export type ToyCategory = 'game' | 'physics' | 'music' | 'art' | 'utility' | 'ai-sim';

/**
 * Placement preference for primary interactive controls inside a generated toy.
 */
export type ButtonLayout = 'bottom' | 'top' | 'floating-right' | 'minimal';

/**
 * Color and surface palette applied to both toy UI chrome and Canvas visuals.
 */
export interface ThemePalette {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  bg: string;
  surface: string;
  text: string;
  mode: 'dark' | 'light';
}

/**
 * Runtime capabilities declared by each mini-app and enforced by the host bridge.
 */
export interface ToyCapabilities {
  storage: boolean;
  audio: boolean;
  haptics: boolean;
  canvas: boolean;
  motion: boolean;
}

/**
 * User-editable personalization metadata preserved across app versions.
 */
export interface ToyCustomization {
  title: string;
  subtitle?: string;
  icon: string;
  badgeColor: string;
  palette: ThemePalette;
  buttonLayout: ButtonLayout;
  creatorName?: string;
  customModes: string[];
}

/**
 * Immutable snapshot of one synthesized or evolved version of a mini-app.
 */
export interface ToyVersion {
  version: number;
  timestamp: number;
  prompt: string;
  changelog: string;
  skillsUsed: SkillId[];
  html: string;
  sizeBytes: number;
  verificationScore: number;
}

/**
 * Top-level PocketPlay OS mini-app record stored in the local vault.
 */
export interface ToyApp {
  id: string;
  slug: string;
  category: ToyCategory;
  description: string;
  isStarter?: boolean;
  isDefaultGame?: boolean;
  pinned?: boolean;
  /** Optional allowlisted hosted studio URL (ONLY honored for trusted built-in starters). */
  hostedUrl?: string;
  /** Optional short badge label displayed on HomeScreen & runner (e.g. "Flagship 3D"). */
  badgeLabel?: string;
  createdAt: number;
  updatedAt: number;
  currentVersion: number;
  customization: ToyCustomization;
  capabilities: ToyCapabilities;
  versions: ToyVersion[];
}

/**
 * Definition for an automatic domain skill injected into toy synthesis & BYOK prompts.
 */
export interface SkillDefinition {
  id: SkillId;
  name: string;
  tagline: string;
  category: ToyCategory | 'core';
  keywords: string[];
  guidelines: string[];
  defaultCapabilities: Partial<ToyCapabilities>;
}

/**
 * Streaming build pipeline progress notification emitted during synthesis or evolution.
 */
export interface BuildProgressEvent {
  stage:
    | 'intake'
    | 'skills'
    | 'blueprint'
    | 'synthesize'
    | 'lint'
    | 'verify'
    | 'package'
    | 'complete'
    | 'error';
  label: string;
  detail?: string;
  progress: number;
  skills?: SkillId[];
}

/**
 * Single verification assertion recorded by the security/runtime gate.
 */
export interface VerificationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

/**
 * Full verification & auto-repair summary attached to generated mini-app versions.
 */
export interface VerificationReport {
  passed: boolean;
  score: number;
  errors: string[];
  warnings: string[];
  checks: VerificationCheck[];
  autoRepaired: boolean;
  repairNotes: string[];
}

/**
 * Supported generation backends; includes keyless Pollinations & Puter AI, OpenRouter,
 * Gemini, Claude, OpenAI, local Ollama, and 100% offline `builtin-smart`.
 */
export type ProviderMode =
  | 'pollinations'
  | 'puter'
  | 'openrouter'
  | 'gemini'
  | 'claude'
  | 'openai'
  | 'ollama'
  | 'builtin-smart';

/**
 * Optional provider configuration for local models or user-supplied API keys.
 */
export interface ProviderConfig {
  mode: ProviderMode;
  endpoint?: string;
  model?: string;
  apiKey?: string;
}

/**
 * Curated preset color palettes spanning high-contrast dark neon and clean daylight themes.
 */
export const PRESET_PALETTES: ThemePalette[] = [
  {
    id: 'midnight-neon',
    name: 'Carbon Coral',
    primary: '#ff6d5a',
    secondary: '#818cf8',
    bg: '#141519',
    surface: '#1e2027',
    text: '#f3f4f6',
    mode: 'dark',
  },
  {
    id: 'solar-ember',
    name: 'Amber Studio',
    primary: '#f59e0b',
    secondary: '#ef4444',
    bg: '#181414',
    surface: '#231c1c',
    text: '#fafaf9',
    mode: 'dark',
  },
  {
    id: 'emerald-pulse',
    name: 'Emerald Terminal',
    primary: '#34d399',
    secondary: '#38bdf8',
    bg: '#101817',
    surface: '#182422',
    text: '#ecfdf5',
    mode: 'dark',
  },
  {
    id: 'vapor-orchid',
    name: 'Indigo Slate',
    primary: '#a78bfa',
    secondary: '#818cf8',
    bg: '#14141d',
    surface: '#1d1d29',
    text: '#f5f3ff',
    mode: 'dark',
  },
  {
    id: 'paper-daylight',
    name: 'Paper Light',
    primary: '#2563eb',
    secondary: '#0d9488',
    bg: '#f7f8fa',
    surface: '#ffffff',
    text: '#111827',
    mode: 'light',
  },
  {
    id: 'cyber-cobalt',
    name: 'Nordic Cobalt',
    primary: '#60a5fa',
    secondary: '#38bdf8',
    bg: '#111622',
    surface: '#192131',
    text: '#f1f5f9',
    mode: 'dark',
  },
];
