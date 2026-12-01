/* Original black line sketches of every module for the manual's left page (checklist B12). Keys = modules.js type ids. */
const S = (inner) => `<svg viewBox="0 0 200 110" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="188" height="98" rx="14"/>${inner}</svg>`;
const dots = (x, y, n) => Array.from({ length: n }, (_, i) => `<circle cx="${x + (i % 2) * 7}" cy="${y + Math.floor(i / 2) * 7}" r="2.4" fill="#222"/>`).join('');
const stages = (x, n) => Array.from({ length: n }, (_, i) => `<circle cx="${x}" cy="${88 - i * 14}" r="5"/>`).join('');
export const SKETCHES = {
  cable: S([44, 74, 104, 134].map(x => `<path d="M${x} 24 C${x - 12} 50 ${x + 12} 62 ${x} 84"/><circle cx="${x}" cy="22" r="6"/><circle cx="${x}" cy="86" r="6"/>`).join('') + `<circle cx="172" cy="48" r="10"/><path d="M167 62h10"/>`),
  calculator: S(`<rect x="22" y="16" width="80" height="22" rx="4"/>` + Array.from({ length: 10 }, (_, i) => `<rect x="${22 + (i % 5) * 17}" y="${46 + Math.floor(i / 5) * 24}" width="13" height="18" rx="3"/>`).join('') + `<circle cx="140" cy="30" r="10"/>${stages(176, 2)}`),
  direction: S(`<path d="M100 14l14 16h-28zM100 96l14-16h-28zM58 55l16-14v28zM142 55l-16-14v28z"/><rect x="86" y="41" width="28" height="28" rx="5"/>${dots(96, 49, 3)}<circle cx="176" cy="22" r="7"/>${stages(24, 4)}`),
  colorslider: S([50, 86, 122, 158].map(x => `<path d="M${x} 24v62"/><rect x="${x - 10}" y="49" width="20" height="12" rx="3"/><path d="M${x - 7} 20l7-8 7 8M${x - 7} 90l7 8 7-8"/><circle cx="${x + 16}" cy="55" r="3"/>`).join('')),
  soundboard: S(Array.from({ length: 9 }, (_, i) => `<rect x="${60 + (i % 3) * 28}" y="${16 + Math.floor(i / 3) * 28}" width="22" height="22" rx="4"/>${dots(66 + (i % 3) * 28, 21 + Math.floor(i / 3) * 28, 1 + i % 4)}`).join('') + stages(30, 2) + `<path d="M160 40q10 15 0 30M168 34q16 21 0 42"/>`),
  symbol: S(`<circle cx="80" cy="55" r="18"/><path d="M80 55l14-8"/><path d="M80 18l5 9h-10z"/><circle cx="80" cy="92" r="6"/><path d="M38 50l6 10h-12z"/><circle cx="122" cy="55" r="6"/><path d="M118 51l8 8"/>` + [0, 1, 2].map(i => `<rect x="150" y="${20 + i * 26}" width="26" height="18" rx="4"/>`).join('') + stages(18, 4)),
  piano: S(Array.from({ length: 7 }, (_, i) => `<rect x="${30 + i * 20}" y="30" width="18" height="60" rx="3"/>${dots(35 + i * 20, 70, 1 + i % 3)}`).join('') + `<circle cx="174" cy="24" r="9"/>${stages(16, 4)}`),
  monkey: S(`<circle cx="100" cy="55" r="36"/><path d="M100 19v72M64 55h72"/><path d="M78 33q22-14 44 0" stroke-width="2"/>${stages(24, 4)}`),
  morse: S([0, 1, 2, 3].map(i => `<path d="M${40 + i * 30} 26l8-10 8 10"/><rect x="${36 + i * 30}" y="34" width="24" height="34" rx="4"/>`).join('') + `<rect x="150" y="76" width="34" height="18" rx="5"/><path d="M40 86h4M50 86h12M68 86h4"/>`),
  maze: S(Array.from({ length: 36 }, (_, i) => `<circle cx="${30 + (i % 6) * 14}" cy="${18 + Math.floor(i / 6) * 14}" r="2" fill="#222"/>`).join('') + `<circle cx="150" cy="55" r="24"/><path d="M150 37v8M150 65v8M132 55h8M160 55h8"/><rect x="118" y="12" width="18" height="18" rx="3"/>${dots(123, 17, 2)}`),
  switch: S([0, 1, 2, 3].map(i => `<rect x="${34 + i * 30}" y="38" width="16" height="44" rx="5"/><path d="M${42 + i * 30} 60v-14"/><circle cx="${42 + i * 30}" cy="22" r="6"/>${dots(38 + i * 30, 88, 2)}`).join('') + `<rect x="160" y="76" width="26" height="18" rx="5"/>`),
  buttons: S(Array.from({ length: 6 }, (_, i) => `<circle cx="${50 + (i % 3) * 40}" cy="${36 + Math.floor(i / 3) * 38}" r="13"/>`).join('')),
  hotbuttons: S(Array.from({ length: 6 }, (_, i) => `<rect x="${40 + (i % 3) * 40}" y="${24 + Math.floor(i / 3) * 38}" width="26" height="26" rx="6"/>`).join('') + `<path d="M172 70q-8-14 4-28q-2 12 8 16q4 12-6 16q-10-2-6-4z"/>`),
  rotation: S(`<circle cx="100" cy="55" r="34"/><path d="M100 55l22-16"/><path d="M146 36a50 50 0 0 1 0 38M54 36a50 50 0 0 0 0 38"/><path d="M146 74l-6-2M54 74l6-2"/>`),
  lock: S(`<rect x="70" y="48" width="60" height="44" rx="8"/><path d="M82 48v-14a18 18 0 0 1 36 0v14"/><circle cx="100" cy="68" r="6"/><path d="M100 74v8"/>`),
  pressure: S(`<path d="M50 80a50 50 0 0 1 100 0"/><path d="M100 80l-22-30"/><circle cx="100" cy="80" r="5" fill="#222"/><circle cx="166" cy="70" r="14"/><path d="M128 34l10-6" stroke-width="6"/>`),
  drift: S(`<path d="M30 55h140"/><rect x="88" y="43" width="20" height="24" rx="4"/><path d="M150 45v20M160 45v20" stroke-width="7"/><path d="M60 82l-10 6 10 6"/>`),
  alarm: S(Array.from({ length: 9 }, (_, i) => `<circle cx="${70 + (i % 3) * 30}" cy="${25 + Math.floor(i / 3) * 30}" r="10"/>`).join('') + `<rect x="18" y="30" width="26" height="40" rx="4"/><path d="M168 36q8 0 8 10M168 28q16 0 16 18"/>`),
  balance: S(`<path d="M40 80h120"/><path d="M100 80l-30-46"/><circle cx="100" cy="80" r="5" fill="#222"/><path d="M40 70v20M160 70v20" stroke-width="6"/><path d="M66 96l-8-4 8-4M134 96l8-4-8-4"/>`),
};
