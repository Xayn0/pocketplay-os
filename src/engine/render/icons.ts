import { escHtml } from '../util';

/** True for lucide-style icon names ("wallet", "book-open"); false for emoji or other text. */
export function isIconName(icon: string): boolean {
  return /^[a-z0-9-]+$/i.test(icon.trim());
}

function escSvg(paths: string): string {
  return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/** Maps a lucide-style icon name to a small inline SVG; other values (emoji) are escaped text. */
export function renderIconHtml(icon: string): string {
  switch (icon.trim().toLowerCase()) {
    case 'grid':
      return escSvg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>');
    case 'file-text':
      return escSvg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>');
    case 'crown':
      return escSvg('<path d="M2 18h20l-2-10-5 4-3-6-3 6-5-4-2 10z"/>');
    case 'wallet':
      return escSvg('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2"/><path d="M3 5v14a2 2 0 0 0 2 2h15"/>');
    case 'flame':
      return escSvg('<path d="M12 2c1 4 4 6 4 10a4 4 0 1 1-8 0c0-2 1-4 2-6 0 2 1 3 2 3 0-3 0-5 0-7z"/>');
    case 'gamepad':
      return escSvg('<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/>');
    case 'orbit':
      return escSvg('<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(35 12 12)"/>');
    case 'bot':
      return escSvg('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 17h6"/>');
    case 'music':
      return escSvg('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>');
    case 'palette':
      return escSvg('<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1"/><circle cx="13" cy="8" r="1"/><circle cx="15" cy="12" r="1"/>');
    case 'timer':
      return escSvg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 3h6"/>');
    case 'book-open':
      return escSvg('<path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z"/><path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/>');
    case 'dices':
      return escSvg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="15.5" cy="15.5" r="1"/><circle cx="12" cy="12" r="1"/>');
    case 'calculator':
      return escSvg('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h2M14 10h2M8 14h2M14 14h2M8 18h2M14 18h2"/>');
    case 'rocket':
      return escSvg('<path d="M12 2c4 3 5 8 4 12l-4 3-4-3c-1-4 0-9 4-12z"/><circle cx="12" cy="9" r="1.5"/>');
    case 'layers':
      return escSvg('<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/>');
    case 'check-square':
      return escSvg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m8 12 3 3 5-5"/>');
    case 'app-window':
    case 'sparkles':
      return escSvg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>');
    default:
      if (isIconName(icon)) {
        return escSvg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 12h6"/>');
      }
      return escHtml(icon);
  }
}
