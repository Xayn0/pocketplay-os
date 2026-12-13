/** Home-screen wallpapers; `isLight` switches the UI chrome to light colors. */
export interface WallpaperOption {
  id: string;
  name: string;
  className: string;
  preview: string;
  isLight?: boolean;
}

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'midnight-neon',
    name: 'Carbon Dots',
    className: 'os-wallpaper-midnight-neon',
    preview: '#141519',
  },
  {
    id: 'obsidian-glass',
    name: 'Graphite',
    className: 'os-wallpaper-obsidian-glass',
    preview: '#111317',
  },
  {
    id: 'aurora-grid',
    name: 'Grid',
    className: 'os-wallpaper-aurora-grid',
    preview: '#18222e',
  },
  {
    id: 'sunset-ember',
    name: 'Warm Slate',
    className: 'os-wallpaper-sunset-ember',
    preview: '#261b1b',
  },
  {
    id: 'paper-day',
    name: 'Paper Light',
    className: 'os-wallpaper-paper-day',
    preview: '#f1f5f9',
    isLight: true,
  },
];

export function getWallpaperOption(id?: string): WallpaperOption {
  return WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
}
