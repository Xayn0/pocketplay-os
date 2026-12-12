import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import App from '../../App';

describe('PocketPlay OS UI', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('hydrates the 4 default starter toys on first launch', () => {
    render(<App />);

    expect(screen.getByTestId('os-home-screen')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-flapsling')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-chaos-pendulum-lab')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-beatbox-16')).toBeInTheDocument();
    expect(screen.getByTestId('toy-icon-mini-evobot')).toBeInTheDocument();

    const cards = screen.getAllByTestId('toy-card');
    expect(cards).toHaveLength(4);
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

    expect(screen.getAllByTestId('toy-card')).toHaveLength(4);

    fireEvent.click(screen.getByTestId('btn-settings'));
    fireEvent.click(screen.getByTestId('btn-clean-slate'));

    expect(screen.queryAllByTestId('toy-card')).toHaveLength(0);
    const restoreBtn = screen.getByTestId('btn-restore-starters');
    expect(restoreBtn).toBeInTheDocument();

    fireEvent.click(restoreBtn);
    expect(screen.getAllByTestId('toy-card')).toHaveLength(4);
    expect(screen.getByTestId('toy-icon-flapsling')).toBeInTheDocument();
  });

  it('deletes a toy cleanly via the tile quick menu btn-delete-toy', () => {
    render(<App />);

    expect(screen.getAllByTestId('toy-card')).toHaveLength(4);

    fireEvent.click(screen.getByTestId('toy-menu-beatbox-16'));
    fireEvent.click(screen.getByTestId('btn-delete-toy'));

    expect(screen.getAllByTestId('toy-card')).toHaveLength(3);
    expect(screen.queryByTestId('toy-icon-beatbox-16')).not.toBeInTheDocument();
  });
});
