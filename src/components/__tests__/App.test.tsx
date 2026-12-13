import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import App from '../../App';
import { saveApps, savePreferences } from '../../runtime';
import { createFlapSlingApp } from '../../starters';

describe('PocketPlay OS UI', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('hydrates FlapSling, the 3 linked studios, and 4 starter toys on first launch', () => {
    render(<App />);

    expect(screen.getByTestId('os-home-screen')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-flapsling')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-mujoco-rl-3d')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-evobot-studio')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-neural-lab-studio')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-chaos-pendulum-lab')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-beatbox-16')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-mini-evobot')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-gravity-wells')).toBeInTheDocument();

    expect(screen.getByTestId('badge-studio-mujoco-rl-3d')).toHaveTextContent('3D RL');
    expect(screen.getByTestId('badge-studio-evobot-studio')).toHaveTextContent('Neuroevolution');
    expect(screen.getByTestId('badge-studio-neural-lab-studio')).toHaveTextContent('ML labs');

    const cards = screen.getAllByTestId('toy-card');
    expect(cards).toHaveLength(8);
    expect(cards[0]).toHaveAttribute('data-app-slug', 'flapsling');
    expect(cards[0]).toHaveAttribute('data-app-title', 'FlapSling');
  });

  it('opens Creator Studio, synthesizes a prompt, and launches in a strict sandboxed iframe without allow-same-origin', async () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('btn-create-toy'));
    expect(screen.getByTestId('creator-modal')).toBeInTheDocument();

    const promptInput = screen.getByTestId('creator-prompt-input');
    fireEvent.change(promptInput, {
      target: { value: 'Neon Space Dodger with Turbo Mode for Xayn' },
    });

    fireEvent.click(screen.getByTestId('creator-submit-btn'));

    const iframe = await screen.findByTestId('toy-runner-iframe', {}, { timeout: 5000 });
    expect(screen.getByTestId('toy-runner')).toBeInTheDocument();

    const sandboxAttr = iframe.getAttribute('sandbox') ?? '';
    expect(sandboxAttr).toContain('allow-scripts');
    expect(sandboxAttr).not.toContain('allow-same-origin');
    expect(iframe.getAttribute('srcdoc') ?? '').toContain('window.PocketPlay');
  });

  it('evolves FlapSling while preserving its bespoke starter HTML and supports Time Machine rollback', async () => {
    render(<App />);

    // Launch FlapSling
    fireEvent.click(screen.getByTestId('toy-icon-flapsling'));
    const iframeBefore = await screen.findByTestId('toy-runner-iframe');
    expect(iframeBefore.getAttribute('sandbox') ?? '').not.toContain('allow-same-origin');

    // Open inline evolve drawer and apply Light Mode + Buttons Top
    fireEvent.click(screen.getByTestId('runner-evolve-btn'));
    const evolveInput = screen.getByTestId('evolve-prompt-input');
    fireEvent.change(evolveInput, { target: { value: 'switch to light mode and move buttons to top' } });
    fireEvent.click(screen.getByTestId('evolve-submit-btn'));

    await waitFor(() => {
      const iframeAfter = screen.getByTestId('toy-runner-iframe');
      const srcDoc = iframeAfter.getAttribute('srcdoc') ?? '';
      expect(srcDoc).toContain('data-theme-mode="light"');
      expect(srcDoc).toContain('data-button-layout="top"');
      expect(srcDoc).toContain('FlapSling');
    });

    // Open Time Machine and roll back to v1
    fireEvent.click(screen.getByTestId('runner-timemachine-btn'));
    expect(screen.getByTestId('timemachine-version-2')).toBeInTheDocument();
    const v1Row = screen.getByTestId('timemachine-version-1');
    expect(v1Row).toBeInTheDocument();

    fireEvent.click(v1Row);

    await waitFor(() => {
      const iframeRestored = screen.getByTestId('toy-runner-iframe');
      const srcDoc = iframeRestored.getAttribute('srcdoc') ?? '';
      expect(srcDoc).toContain('data-theme-mode="dark"');
      expect(srcDoc).toContain('data-button-layout="bottom"');
    });
  });

  it('supports Clean Slate wipe in Settings and Restore Starters on the empty home screen', () => {
    render(<App />);

    expect(screen.getAllByTestId('toy-card')).toHaveLength(8);

    fireEvent.click(screen.getByTestId('btn-settings'));
    fireEvent.click(screen.getByTestId('btn-clean-slate'));

    expect(screen.queryAllByTestId('toy-card')).toHaveLength(0);
    const restoreBtn = screen.getByTestId('btn-restore-starters');
    expect(restoreBtn).toBeInTheDocument();

    fireEvent.click(restoreBtn);
    expect(screen.getAllByTestId('toy-card')).toHaveLength(8);
    expect(screen.getByTestId('toy-icon-flapsling')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-mujoco-rl-3d')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-gravity-wells')).toBeInTheDocument();
  });

  it('deletes a toy cleanly via the tile quick menu btn-delete-toy', () => {
    render(<App />);

    expect(screen.getAllByTestId('toy-card')).toHaveLength(8);

    fireEvent.click(screen.getByTestId('toy-menu-beatbox-16'));
    fireEvent.click(screen.getByTestId('btn-delete-toy'));

    expect(screen.getAllByTestId('toy-card')).toHaveLength(7);
    expect(screen.queryByTestId('toy-icon-beatbox-16')).not.toBeInTheDocument();
  });

  it('shows EvoBot Studio cross-links, Privacy Policy links, sandbox note, and origin badges on user-made toys', async () => {
    render(<App />);

    // Starters show no origin badge
    expect(screen.queryByTestId('badge-ai-made')).not.toBeInTheDocument();
    expect(screen.queryByTestId('badge-template')).not.toBeInTheDocument();

    // EvoBot Studio link pill in HomeScreen status bar
    const homeEvoLink = screen.getByRole('link', { name: /EvoBot Studio/i });
    expect(homeEvoLink).toHaveAttribute('href', 'https://xayn0.github.io/evobot-studio/');

    // Settings modal has Companion Lab card and Privacy Policy link
    fireEvent.click(screen.getByTestId('btn-settings'));
    expect(screen.getByRole('link', { name: /Companion Lab: EvoBot Studio/i })).toHaveAttribute(
      'href',
      'https://xayn0.github.io/evobot-studio/',
    );
    expect(screen.getByRole('link', { name: /Privacy Policy/i })).toHaveAttribute('href', './privacy.html');
    fireEvent.click(screen.getByRole('button', { name: /Close Settings/i }));

    // Creator Studio has the sandbox note; an offline build is labelled as a template, not as AI output
    fireEvent.click(screen.getByTestId('btn-create-toy'));
    expect(
      screen.getByText(/Toys run offline inside an isolated sandbox with zero ads or trackers/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('creator-prompt-input'), {
      target: { value: 'Neon Space Dodger with Turbo Mode' },
    });
    fireEvent.click(screen.getByTestId('creator-submit-btn'));

    await screen.findByTestId('toy-runner-iframe', {}, { timeout: 5000 });
    expect(within(screen.getByTestId('toy-runner')).getByTestId('badge-template')).toHaveTextContent('Template');
    expect(within(screen.getByTestId('toy-runner')).queryByTestId('badge-ai-made')).not.toBeInTheDocument();

    // Report Modal has Privacy Policy link
    fireEvent.click(screen.getByTestId('runner-report-btn'));
    expect(screen.getByRole('link', { name: /Privacy Policy/i })).toHaveAttribute('href', './privacy.html');
    fireEvent.click(screen.getByRole('button', { name: /Close Report Modal/i }));

    // Return home and verify the template badge on the generated toy card
    fireEvent.click(screen.getByTestId('runner-home-btn'));
    expect(within(screen.getByTestId('os-home-screen')).getByTestId('badge-template')).toHaveTextContent('Template');
  });

  it('remounts the clean srcdoc when a toy navigates its frame, then halts repeat offenders', async () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('toy-icon-flapsling'));
    const first = await screen.findByTestId('toy-runner-iframe');
    expect(first.getAttribute('sandbox')).toBe('allow-scripts allow-forms allow-pointer-lock');

    // jsdom fires the frame's own srcdoc load on mount; any further load means the toy navigated.
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    fireEvent.load(first);
    expect(await screen.findByRole('alert')).toHaveTextContent('Blocked unexpected navigation inside toy sandbox.');
    await waitFor(() => expect(screen.getByTestId('toy-runner-iframe')).not.toBe(first));
    expect(screen.getByTestId('toy-runner-iframe').getAttribute('srcdoc') ?? '').toContain('window.PocketPlay');

    // Three more escapes exhaust the reset budget and the toy is stopped.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const frame = screen.getByTestId('toy-runner-iframe');
      const before = frame.getAttribute('srcdoc');
      fireEvent.load(frame);
      await waitFor(() => {
        const now = screen.getByTestId('toy-runner-iframe');
        expect(now !== frame || now.getAttribute('srcdoc') !== before).toBe(true);
      });
    }
    expect(screen.getByRole('alert')).toHaveTextContent('Toy stopped');
    expect(screen.getByTestId('toy-runner-iframe').getAttribute('srcdoc') ?? '').not.toContain('window.PocketPlay');
  });

  it('launches embedded Flagship AI Studios in live src iframe with Open Full Tab link while keeping custom toys strictly sandboxed', async () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('toy-icon-mujoco-rl-3d'));
    const studioFrame = await screen.findByTestId('toy-runner-iframe');
    expect(studioFrame).toHaveAttribute('src', 'https://xayn0.github.io/mujoco-rl-3d/');
    expect(studioFrame).toHaveAttribute('data-hosted-studio', 'true');
    expect(studioFrame.getAttribute('sandbox')).toBeNull();
    expect(studioFrame.getAttribute('srcdoc')).toBeNull();

    const fullTabLink = screen.getByTestId('hosted-open-tab-link');
    expect(fullTabLink).toHaveAttribute('href', 'https://xayn0.github.io/mujoco-rl-3d/');
    expect(fullTabLink).toHaveTextContent('Open Full Tab');

    fireEvent.click(screen.getByTestId('runner-home-btn'));

    // Security check: a non-starter app with a spoofed hostedUrl MUST stay inside strict srcdoc sandbox!
    const customSpoof = {
      ...createFlapSlingApp(),
      id: 'custom-spoof-1',
      slug: 'custom-spoof',
      isStarter: false,
      isDefaultGame: false,
      hostedUrl: 'https://xayn0.github.io/mujoco-rl-3d/',
      customization: { ...createFlapSlingApp().customization, title: 'Spoof Toy' },
    };
    saveApps([customSpoof]);
    savePreferences({ initialized: true, studiosMigratedV2: true });
    cleanup();
    render(<App />);

    fireEvent.click(screen.getByTestId('toy-icon-custom-spoof'));
    const spoofFrame = await screen.findByTestId('toy-runner-iframe');
    expect(spoofFrame.getAttribute('src')).toBeNull();
    expect(spoofFrame.getAttribute('sandbox')).toContain('allow-scripts');
    expect(spoofFrame.getAttribute('sandbox')).not.toContain('allow-same-origin');
    expect(spoofFrame.getAttribute('srcdoc') ?? '').toContain('window.PocketPlay');
  });

  it('migrates existing v1 vaults non-destructively to add the 3 Flagship AI Studios without losing custom toys', () => {
    const customToy = {
      ...createFlapSlingApp(),
      id: 'user-custom-1',
      slug: 'my-custom-toy',
      isStarter: false,
      isDefaultGame: false,
      customization: { ...createFlapSlingApp().customization, title: 'My Custom Toy' },
    };
    saveApps([createFlapSlingApp(), customToy]);
    savePreferences({ initialized: true });

    render(<App />);

    expect(screen.getByTestId('toy-icon-my-custom-toy')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-mujoco-rl-3d')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-evobot-studio')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-neural-lab-studio')).toBeInTheDocument();
    expect(screen.getAllByTestId('toy-card')).toHaveLength(5);
  });

  it('shows all 8 AI engines in Creator Studio & Settings with inline API key drawer', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('btn-create-toy'));
    expect(screen.getByTestId('creator-engine-bar')).toBeInTheDocument();
    expect(screen.getByTestId('engine-chip-pollinations')).toBeInTheDocument();
    expect(screen.getByTestId('engine-chip-puter')).toBeInTheDocument();
    expect(screen.getByTestId('engine-chip-openrouter')).toBeInTheDocument();
    expect(screen.getByTestId('engine-chip-gemini')).toBeInTheDocument();
    expect(screen.getByTestId('engine-chip-claude')).toBeInTheDocument();
    expect(screen.getByTestId('engine-chip-openai')).toBeInTheDocument();
    expect(screen.getByTestId('engine-chip-ollama')).toBeInTheDocument();
    expect(screen.getByTestId('engine-chip-builtin-smart')).toBeInTheDocument();

    // Selecting OpenRouter opens the inline API key drawer with key link
    fireEvent.click(screen.getByTestId('engine-chip-openrouter'));
    expect(screen.getByTestId('creator-apikey-drawer')).toBeInTheDocument();
    expect(screen.getByTestId('creator-apikey-input')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /openrouter\.ai\/keys/i })).toHaveAttribute('href', 'https://openrouter.ai/keys');

    fireEvent.click(screen.getByRole('button', { name: /Close Creator Studio/i }));

    // Settings displays all 8 providers cleanly
    fireEvent.click(screen.getByTestId('btn-settings'));
    expect(screen.getByTestId('settings-provider-pollinations')).toBeInTheDocument();
    expect(screen.getByTestId('settings-provider-puter')).toBeInTheDocument();
    expect(screen.getByTestId('settings-provider-openrouter')).toBeInTheDocument();
    expect(screen.getByTestId('settings-provider-gemini')).toBeInTheDocument();
    expect(screen.getByTestId('settings-provider-claude')).toBeInTheDocument();
    expect(screen.getByTestId('settings-provider-openai')).toBeInTheDocument();
    expect(screen.getByTestId('settings-provider-ollama')).toBeInTheDocument();
    expect(screen.getByTestId('settings-provider-builtin-smart')).toBeInTheDocument();
  });

  it('builds a real Sudoku 9x9 puzzle for "sodoku game" and surfaces remote AI failures instead of adding duplicate fallback apps', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 402,
          error: { code: 'FREE_LIMIT', message: 'Free limit reached: 1 reply every 45 seconds per IP. Retry after 15s' },
        }),
        { status: 402 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(<App />);
      expect(screen.getAllByTestId('toy-card')).toHaveLength(8);

      fireEvent.click(screen.getByTestId('btn-create-toy'));
      fireEvent.click(screen.getByTestId('engine-chip-pollinations'));
      fireEvent.change(screen.getByTestId('creator-prompt-input'), {
        target: { value: 'sodoku game' },
      });
      fireEvent.click(screen.getByTestId('creator-submit-btn'));

      const banner = await screen.findByTestId('creator-error-banner', {}, { timeout: 5000 });
      expect(banner).toHaveTextContent(/Retry after 15s/i);
      expect(screen.getByTestId('creator-retry-btn')).toBeInTheDocument();
      expect(screen.getByTestId('creator-switch-puter-btn')).toBeInTheDocument();
      const offlineBtn = screen.getByTestId('creator-fallback-offline-btn');
      expect(offlineBtn).toHaveTextContent(/Sudoku/i);

      // Nothing extra was silently created or added to the Home Screen before user consent.
      expect(screen.getAllByTestId('toy-card')).toHaveLength(8);

      // Explicitly choosing the offline template builds the requested Sudoku 9x9 (NOT Neon Dodger).
      fireEvent.click(offlineBtn);
      const iframe = await screen.findByTestId('toy-runner-iframe', {}, { timeout: 5000 });
      const srcDoc = iframe.getAttribute('srcdoc') ?? '';
      expect(srcDoc).toContain('data-archetype="puzzle"');
      expect(srcDoc).toContain('data-subject="sudoku"');
      expect(srcDoc).not.toContain('Dodge Rush');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('names AI-generated arbitrary apps cleanly, preserves AI HTML across Customize, and limits hosted studio menus', async () => {
    const customPdfHtml =
      '<!DOCTYPE html><html data-theme-mode="dark" data-button-layout="bottom"><head><title>PDF Workbench</title><meta name="viewport" content="width=device-width"><style>:root{--pp-primary:#ff6d5a;--pp-bg:#141519;}body{touch-action:manipulation}</style></head><body><main id="pdf-workspace">Page 1 of 4</main><script>window.PocketPlay && window.PocketPlay.reportError;</script></body></html>';
    const pollFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: customPdfHtml }, finish_reason: 'stop' }] }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', pollFetch);
    try {
      render(<App />);

      // Hosted studio quick menu only offers Launch Studio, Open Full Tab, and Remove (no Customize/Evolve/Time Machine).
      fireEvent.click(screen.getByTestId('toy-menu-mujoco-rl-3d'));
      const studioMenu = screen.getByRole('menu');
      expect(within(studioMenu).getByRole('menuitem', { name: /Launch Studio/i })).toBeInTheDocument();
      expect(within(studioMenu).getByRole('menuitem', { name: /Open Full Tab/i })).toBeInTheDocument();
      expect(within(studioMenu).queryByRole('menuitem', { name: /Customize/i })).not.toBeInTheDocument();
      expect(within(studioMenu).queryByRole('menuitem', { name: /Time Machine/i })).not.toBeInTheDocument();

      // Creating an unmatched arbitrary app via Pollinations names it "PDF Reader" (NEVER "Dodge Rush").
      fireEvent.click(screen.getByTestId('btn-create-toy'));
      fireEvent.click(screen.getByTestId('engine-chip-pollinations'));
      fireEvent.change(screen.getByTestId('creator-prompt-input'), {
        target: { value: 'make me a pdf reader' },
      });
      fireEvent.click(screen.getByTestId('creator-submit-btn'));

      const runnerFrame = await screen.findByTestId('toy-runner-iframe', {}, { timeout: 5000 });
      const runner = screen.getByTestId('toy-runner');
      expect(runner).toHaveTextContent('PDF Reader');
      expect(runner).not.toHaveTextContent('Dodge Rush');
      expect(runnerFrame.getAttribute('srcdoc') ?? '').toContain('id="pdf-workspace"');

      // Customizing title updates v2 without destroying the custom AI HTML.
      fireEvent.click(screen.getByTestId('runner-customize-btn'));
      const modal = screen.getByTestId('customize-modal');
      fireEvent.change(within(modal).getByLabelText('App Title'), { target: { value: 'My PDF Pro' } });
      fireEvent.click(within(modal).getByRole('button', { name: /Save Changes/i }));

      await waitFor(() => {
        const updatedFrame = screen.getByTestId('toy-runner-iframe');
        const updatedSrc = updatedFrame.getAttribute('srcdoc') ?? '';
        expect(screen.getByTestId('toy-runner')).toHaveTextContent('My PDF Pro');
        expect(updatedSrc).toContain('id="pdf-workspace"');
        expect(updatedSrc).toContain('<title>My PDF Pro</title>');
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
