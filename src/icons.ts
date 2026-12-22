// 统一的棱角线性图标（24 网格，2px 描边 / 实心混合）
const S = (d: string, f = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" stroke-linecap="square">${d}${f ? `<path d="${f}" fill="currentColor" stroke="none"/>` : ''}</svg>`;
export const I: Record<string, string> = {
  squad: S('<path d="M3 20v-4l3-3h4l3 3v4"/><path d="M15 13h3l3 3v4"/>', 'M5 4h6v3l-1.5 3.5h-3L5 7zM14.5 5H19v2.4l-1.2 3h-2l-1.3-3z'),
  atk: S('<path d="M4 20l5-5M8 12l4 4"/>', 'M20 3l-1.5 7-6.8 6.8-4.500-4.500L14 5.500z'),
  rate: S('<path d="M4 6h7M4 12h5M4 18h7"/>', 'M12 4l9 8-9 8 2.500-8z'),
  gate: S('<path d="M4 21V5l3-2h10l3 2v16"/><path d="M9 21V9h6v12"/>', 'M12 11l2 3h-4z'),
  armor: S('<path d="M12 2.500l8 3v6.500c0 4.500-3.500 8-8 9.800C7.500 20 4 16.500 4 12V5.500z"/>', 'M12 6.500l4.500 1.700V12c0 2.500-2 4.700-4.500 5.800z'),
  bolt: S('', 'M13.500 1.500L4.500 13.500h6L9 22.500l10.500-13h-6.500z'),
  energy: S('<path d="M12 2l8.700 5v10L12 22l-8.700-5V7z"/>', 'M13.500 6L8 13h3.500l-1 5L16 11h-3.500z'),
  strike: S('<path d="M4 21l4-6M12 21v-6M20 21l-4-6"/>', 'M12 2l2.500 5H22l-6.500 4.500L12 9.800 8.500 11.500 2 7h7.500z'),
  aegis: S('<path d="M12 2l8.700 5v10L12 22l-8.700-5V7z"/><path d="M12 7l4.300 2.500v5L12 17l-4.300-2.500v-5z"/>'),
  overdrive: S('<path d="M5 13l7-7 7 7"/><path d="M5 20l7-7 7 7"/>', 'M10 2h4l-2 2.500z'),
  pause: S('', 'M6 4h4v16H6zM14 4h4v16h-4z'), play: S('', 'M6 3l15 9-15 9z'), back: S('<path d="M14 5l-7 7 7 7"/>'), next: S('<path d="M9 5l7 7-7 7"/>'), close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
  gear: S('<path d="M3 6h18M3 12h18M3 18h18"/>', 'M14 3h4v6h-4zM6 9h4v6H6zM12 15h4v6h-4z'),
  coin: '<svg viewBox="0 0 24 24"><path d="M12 1.500l9 5.200v10.600l-9 5.200-9-5.200V6.700z" fill="#ffb02e"/><path d="M12 1.500l9 5.200v10.600l-9 5.200z" fill="#e07d0c"/><path d="M12 6l5 2.900v6.200L12 18l-5-2.900V8.900z" fill="#ffe08a"/></svg>',
  star: S('', 'M12 2l3 6.500 7 .8-5.200 4.800 1.500 7L12 17.500 5.700 21l1.500-7L2 9.300l7-.8z'), lock: S('<path d="M7 11V7l2-3h6l2 3v4"/>', 'M4 11h16v10H4z'), trophy: S('<path d="M7 5H3v3l4 4M17 5h4v3l-4 4M12 14v4M7 21h10"/>', 'M7 3h10v7l-3 4h-4l-3-4z'),
  podium: S('', 'M9 4h6v17H9zM2 11h6v10H2zM16 14h6v7h-6z'), map: S('<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>'), inf: S('<path d="M7 8l-4 4 4 4 10-8 4 4-4 4z"/>'), skull: S('<path d="M9 21v-3M15 21v-3M12 21v-3"/>', 'M4 4l3-2h10l3 2v9l-3 4H7l-3-4zM7 8v3l3 1V9zM17 8l-3 1v3l3-1z'), check: S('<path d="M4 12l6 6L20 6"/>'), hand: S('<path d="M2 12h5M2 12l3-3M2 12l3 3M22 12h-5M22 12l-3-3M22 12l-3 3"/>', 'M10 6l2-2 2 2v6l3 2-1 7h-6l-1-7z'),
};
