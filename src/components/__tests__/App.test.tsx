import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import App from '../../App';

describe('PocketPlay OS UI', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('hydrates the 5 default starter toys on first launch', () => {
    render(<App />);

    expect(screen.getByTestId('os-home-screen')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-flapsling')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-chaos-pendulum-lab')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-beatbox-16')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-mini-evobot')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-gravity-wells')).toBeInTheDocument();

    const cards = screen.getAllByTestId('toy-card');
    expect(cards).toHaveLength(5);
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

    expect(screen.getAllByTestId('toy-card')).toHaveLength(5);

    fireEvent.click(screen.getByTestId('btn-settings'));
    fireEvent.click(screen.getByTestId('btn-clean-slate'));

    expect(screen.queryAllByTestId('toy-card')).toHaveLength(0);
    const restoreBtn = screen.getByTestId('btn-restore-starters');
    expect(restoreBtn).toBeInTheDocument();

    fireEvent.click(restoreBtn);
    expect(screen.getAllByTestId('toy-card')).toHaveLength(5);
    expect(screen.getByTestId('toy-icon-flapsling')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-gravity-wells')).toBeInTheDocument();
  });

  it('deletes a toy cleanly via the tile quick menu btn-delete-toy', () => {
    render(<App />);

    expect(screen.getAllByTestId('toy-card')).toHaveLength(5);

    fireEvent.click(screen.getByTestId('toy-menu-beatbox-16'));
    fireEvent.click(screen.getByTestId('btn-delete-toy'));

    expect(screen.getAllByTestId('toy-card')).toHaveLength(4);
    expect(screen.queryByTestId('toy-icon-beatbox-16')).not.toBeInTheDocument();
  });

  it('shows EvoBot Studio cross-links, Privacy Policy links, sandbox note, and AI-Made badge on user-generated toys', async () => {
    render(<App />);

    // Starters should not show AI-Made badge
    expect(screen.queryByTestId('badge-ai-made')).not.toBeInTheDocument();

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

    // Creator Studio has sandbox transparency note, and synthesized toy displays AI-Made badge
    fireEvent.click(screen.getByTestId('btn-create-toy'));
    expect(
      screen.getByText(/Toys run offline inside an isolated sandbox with zero ads or trackers/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('creator-prompt-input'), {
      target: { value: 'Neon Space Dodger with Turbo Mode' },
    });
    fireEvent.click(screen.getByTestId('creator-submit-btn'));

    await screen.findByTestId('toy-runner-iframe', {}, { timeout: 5000 });
    expect(within(screen.getByTestId('toy-runner')).getByTestId('badge-ai-made')).toHaveTextContent('AI-Made');

    // Report Modal has Privacy Policy link
    fireEvent.click(screen.getByTestId('runner-report-btn'));
    expect(screen.getByRole('link', { name: /Privacy Policy/i })).toHaveAttribute('href', './privacy.html');
    fireEvent.click(screen.getByRole('button', { name: /Close Report Modal/i }));

    // Return home and verify AI-Made badge shows on the generated toy card
    fireEvent.click(screen.getByTestId('runner-home-btn'));
    expect(within(screen.getByTestId('os-home-screen')).getByTestId('badge-ai-made')).toHaveTextContent('AI-Made');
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
});
