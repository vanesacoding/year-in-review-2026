import { DOMAINS, domainName } from './core.mjs';
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const icon = (name, cls = '') => {
  const paths = { leaf: '<path d="M19 4C9 3 3 9 6 16s15 3 13-12ZM5 21 15 10"/>', star: '<path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7Z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/>', rain: '<path d="M6 15a5 5 0 1 1 2-9 6 6 0 0 1 11 3 3 3 0 0 1-1 6M8 18l-1 3m6-3-1 3m6-3-1 3"/>', check: '<path d="m5 12 4 4L19 6"/>', photo: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1"/><path d="m4 17 6-6 4 4 3-3 4 5"/>', download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>', close: '<path d="m6 6 12 12M6 18 18 6"/>', lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', plus: '<path d="M12 5v14M5 12h14"/>', grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>' };
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.star}</svg>`;
};
const button = (label, action, variant = 'primary', extra = '') => `<button class="button ${variant}" type="button" data-action="${action}" ${extra}>${label}</button>`;
const get = (s, path) => path.split('.').reduce((o, key) => o?.[key], s);
export function choices(s, field, list, { max = 1, label = '', cls = '' } = {}) {
  const current = get(s, field);
  return `<div class="choices ${cls}" role="group" aria-label="${esc(label || field)}">${list.map((v, i) => {
    const selected = Array.isArray(current) ? current.includes(v) : current === v;
    return `<button type="button" class="chip ${selected ? 'selected' : ''}" aria-pressed="${selected}" data-action="choice" data-field="${field}" data-value="${esc(v)}" data-max="${max}" data-focuskey="${field}-${i}">${selected ? icon('check') : ''}${esc(v)}</button>`;
  }).join('')}</div>`;
}

export function radar(s, size = '') {
  const included = DOMAINS.filter(d => !s.ratings[d.id].excluded);
  const axes = included.length >= 3 ? included : DOMAINS;
  const r = 105, c = 180;
  const xy = (i, radius) => [c + Math.sin(i * Math.PI * 2 / axes.length) * radius, c - Math.cos(i * Math.PI * 2 / axes.length) * radius];
  const points = radius => axes.map((_, i) => xy(i, radius).join(',')).join(' ');
  const poly = (field, cls) => {
    const known = axes.filter(d => !s.ratings[d.id].excluded && s.ratings[d.id][field] !== null);
    const out = known.length === axes.length && included.length >= 3 ? `<polygon class="${cls}-area" points="${axes.map((d, i) => xy(i, r * s.ratings[d.id][field] * (field === 'importance' ? 3 : 1) / 10).join(',')).join(' ')}"/>` : '';
    return out + axes.map((d, i) => {
      const val = s.ratings[d.id][field];
      if (s.ratings[d.id].excluded || val === null) return '';
      const [x, y] = xy(i, r * val * (field === 'importance' ? 3 : 1) / 10);
      return `<circle class="${cls}-point" cx="${x}" cy="${y}" r="4"/>`;
    }).join('');
  };
  return `<svg class="radar ${size}" viewBox="0 0 360 350" role="img" aria-label="生活地图：黑色实线为满意度，绿色虚线为重要程度。未填写不作零分。详细分数见下方文字。"><g>${[.2, .4, .6, .8, 1].map(n => `<polygon class="radar-grid" points="${points(r * n)}"/>`).join('')}${axes.map((_, i) => { const [x, y] = xy(i, r); return `<path class="radar-axis" d="M${c},${c}L${x},${y}"/>`; }).join('')}</g>${poly('importance', 'importance')}${poly('satisfaction', 'satisfaction')}${axes.map((d, i) => { const [x, y] = xy(i, r + 37); return `<text x="${x}" y="${y + 5}" text-anchor="middle" class="radar-label">${esc(domainName(s, d.id).slice(0, 8))}</text>`; }).join('')}<text x="185" y="184" class="radar-zero">0</text><text x="186" y="70" class="radar-zero">10</text></svg>`;
}
export const legend = '<div class="chart-legend"><span><i class="legend-satisfaction"></i>满意度</span><span><i class="legend-importance"></i>重要程度</span></div>';

