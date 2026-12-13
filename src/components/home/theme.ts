/** Tailwind class sets for the home screen chrome in light and dark wallpapers. */
export interface HomeTheme {
  isLight: boolean;
  navBg: string;
  surfaceCard: string;
  inputBg: string;
  secondaryBtn: string;
  mutedText: string;
}

export function homeTheme(isLight: boolean): HomeTheme {
  const navBg = isLight
    ? 'bg-white border-b border-slate-200 text-slate-900'
    : 'bg-[#191a20] border-b border-[#2a2d36] text-slate-100';
  const surfaceCard = isLight
    ? 'bg-white border border-slate-200 hover:border-slate-300 text-slate-900 shadow-xs'
    : 'bg-[#1c1d22] border border-[#2b2e38] hover:border-[#424656] text-slate-100';
  const inputBg = isLight
    ? 'bg-white border border-slate-200 focus-within:border-[#ff6d5a]/70 text-slate-900'
    : 'bg-[#191a20] border border-[#2b2e38] focus-within:border-[#ff6d5a]/70 text-slate-100';
  const secondaryBtn = isLight
    ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200'
    : 'bg-[#23252d] hover:bg-[#2b2e38] text-slate-200 border border-[#323542]';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  return { isLight, navBg, surfaceCard, inputBg, secondaryBtn, mutedText };
}
