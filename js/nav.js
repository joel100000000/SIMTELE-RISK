const MODS = [
  ['inicio', 'Inicio'],
  ['detencion', 'Detención'],
  ['deterioro', 'Deterioro'],
  ['viento', 'Oscilaciones'],
  ['sensores', 'Sensores'],
  ['historial', 'Historial']
];

const nav = document.getElementById('nav');
const cards = document.getElementById('cards');

MODS.forEach(([id, n]) => {
  const b = document.createElement('button');
  b.textContent = n;
  b.dataset.p = id;
  b.onclick = () => go(id);
  nav.appendChild(b);
});

[
  ['detencion', 'Detención de emergencia', 'Tiempo y distancia de frenado con RK2/RK4 e integración numérica.'],
  ['deterioro', 'Deterioro mecánico', 'Sistemas lineales SPD y umbral de inspección por búsqueda de raíces.'],
  ['viento', 'Oscilaciones por viento', 'Respuesta dinámica forzada contrastada frente a solución analítica.'],
  ['sensores', 'Reconstrucción de sensores', 'Interpolación de datos faltantes, ruido sintético y fenómeno de Runge.']
].forEach(([id, t, d], i) => {
  const b = document.createElement('button');
  b.className = 'card';
  b.innerHTML = `<em class="num">0${i + 1}</em><b>${t}</b><span>${d}</span><span class="st">Explorar módulo · 3 escenarios →</span>`;
  b.onclick = () => go(id);
  cards.appendChild(b);
});

document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) go(g.dataset.go);
});

function go(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === id));
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === id));
  if (id === 'historial' && typeof renderHist === 'function') renderHist();
  scrollTo(0, 0);
  try { history.replaceState(null, '', '#' + id); } catch (e) {}
}

/* Tema claro / oscuro con persistencia */
(function initTheme() {
  const btn = document.getElementById('themeBtn');
  const saved = localStorage.getItem('simtele-theme');
  if (saved) document.documentElement.dataset.theme = saved;
  btn.onclick = () => {
    const isDark = document.documentElement.dataset.theme === 'dark' ||
      (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme:dark)').matches);
    const next = isDark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('simtele-theme', next);
  };
})();

/* Formateo numérico y medición de tiempo */
const f = v => v === 0 ? '0' : !Number.isFinite(v) ? '∞' : (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5) ? v.toExponential(2) : v.toFixed(4);
const fMs = ms => !Number.isFinite(ms) ? '—' : ms < 0.01 ? '<0.01 ms' : ms.toFixed(2) + ' ms';

function medir(fn) {
  const t0 = performance.now();
  const res = fn();
  const ms = performance.now() - t0;
  return { res, ms };
}

/* Generador reutilizable de gráfico de barras SVG con eje Y graduado y tooltips */
function svgBarChart(items, opts = {}) {
  const W = 640, H = 205, PLeft = 56, PRight = 16, PTop = 16, PBot = 34;
  const cols = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'];
  const vals = items.map(it => Number.isFinite(it.val) && it.val > 0 ? it.val : 0);
  const maxV = Math.max(...vals, opts.minMax || 1e-12);
  const plotW = W - PLeft - PRight;
  const plotH = H - PTop - PBot;
  const n = Math.max(1, items.length);
  const slotW = plotW / n;
  const barW = Math.min(76, slotW * 0.62);

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = PTop + plotH * (1 - frac);
    const vTick = maxV * frac;
    grid += `<line x1="${PLeft}" x2="${W - PRight}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-dasharray="${i === 0 ? '' : '3,3'}"/>`;
    grid += `<text x="${PLeft - 6}" y="${y + 4}" text-anchor="end">${f(vTick)}</text>`;
  }

  const bars = items.map((it, i) => {
    const v = vals[i];
    const bh = (plotH * v) / maxV;
    const cx = PLeft + slotW * (i + 0.5);
    const x = cx - barW / 2;
    const y = PTop + plotH - bh;
    const label = it.label.length > 13 ? it.label.slice(0, 12) + '…' : it.label;
    return `<g>
      <title>${it.label}: ${f(it.val)}</title>
      <rect x="${x}" y="${y}" width="${barW}" height="${Math.max(2, bh)}" fill="${cols[i % cols.length]}"/>
      <text x="${cx}" y="${H - 14}" text-anchor="middle">${label}</text>
      <text x="${cx}" y="${Math.max(11, y - 4)}" text-anchor="middle" font-size="10.5">${f(it.val)}</text>
    </g>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}">${grid}${bars}</svg>`;
}