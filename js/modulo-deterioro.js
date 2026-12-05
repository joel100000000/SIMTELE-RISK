/* Escenarios Sistemas Lineales (Módulo 2) */
const SC = {
  NORMAL: { n: 'Normal', d: 'Matriz tridiagonal 4×4 (diagonal 4, vecinos −1), SPD y diagonalmente dominante.', build: () => tri(4, 4) },
  ESTRES: { n: 'Estrés', d: 'Matriz tridiagonal 10×10 con diagonal 2,2: mayor dimensión y convergencia lenta.', build: () => tri(10, 2.2) },
  MAL: { n: 'Mal condicionado', d: 'Matriz de Hilbert 5×5, SPD pero con número de condición κ muy alto y sin dominancia diagonal.', build: () => { const n = 5; return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => 1 / (i + j + 1))); } }
};

function tri(n, d) {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? d : Math.abs(i - j) === 1 ? -1 : 0));
}

let cur = 'NORMAL';
const seg = document.getElementById('seg');
Object.entries(SC).forEach(([k, v]) => {
  const b = document.createElement('button');
  b.textContent = v.n;
  b.dataset.k = k;
  b.onclick = () => { cur = k; mark(); };
  seg.appendChild(b);
});

function mark() {
  seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === cur));
  document.getElementById('scd').textContent = SC[cur].d;
}

let last = null;
function run() {
  const msg = document.getElementById('msg');
  msg.textContent = '';
  const tol = parseFloat(document.getElementById('tol').value);
  const mx = parseInt(document.getElementById('mx').value);
  if (!(tol > 0 && tol < 1)) { msg.textContent = 'La tolerancia debe estar entre 0 y 1 (por ejemplo 1e-8).'; return; }
  if (!(mx >= 1 && mx <= 5000)) { msg.textContent = 'Las iteraciones máximas deben estar entre 1 y 5000.'; return; }

  const A = SC[cur].build();
  const n = A.length;
  const xs = Array.from({ length: n }, (_, i) => i + 1);
  const b = mv(A, xs);
  const k = cond(A);

  const mChol = medir(() => chol(A, b));
  const ref = mChol.res;
  if (!ref) { msg.textContent = 'La matriz no es definida positiva; el gradiente conjugado estándar no aplica.'; return; }

  const mJac = medir(() => jacobi(A, b, tol, mx));
  const mGs = medir(() => gs(A, b, tol, mx));
  const mLu = medir(() => lu(A, b));
  const mCg = medir(() => cg(A, b, tol, mx));

  const R = [
    ['Jacobi', mJac.res, mJac.ms],
    ['Gauss-Seidel', mGs.res, mGs.ms],
    ['LU (pivoteo)', { x: mLu.res, h: [], c: true, direct: 1 }, mLu.ms],
    ['Gradiente conjugado', mCg.res, mCg.ms],
    ['Cholesky (ref.)', { x: ref, h: [], c: true, direct: 1 }, mChol.ms]
  ];

  const rows = R.map(([m, r, ms]) => {
    const e = sub(r.x, xs);
    const ea = Math.max(...e.map(Math.abs));
    const er = n2(e) / n2(xs);
    return { m, it: r.direct ? 'directo' : r.h.length, c: r.c, r: res(A, r.x, b), ea, er, ep: er * 100, h: r.h, ms };
  });

  const db = b.map((v, i) => v * 0.001 * Math.sin(i + 1));
  const xp = lu(A, b.map((v, i) => v + db[i]));
  const sens = (n2(sub(xp, xs)) / n2(xs)) / (n2(db) / n2(b));

  last = { sc: cur, tol, mx, k, sens, rows, n };
  render(last);
  last.params = { tipo: 'lineal', sc: cur, tol, mx };
  last.metodos = rows.map(r => ({
    metodo: r.m, tol, max: mx, conv: r.c, ms: r.ms,
    iter: r.h.map(v => ({ res: v })),
    valor: r.ea,
    err: { abs: r.ea, rel: r.er, pct: r.ep, residuo: r.r }
  }));
  return last;
}

function render(o) {
  const out = document.getElementById('out');
  const fail = o.rows.filter(r => !r.c);
  const tb = o.rows.map(r => `<tr>
    <td>${r.m}</td>
    <td>${r.it}</td>
    <td class="${r.c ? 'ok' : 'no'}">${r.c ? 'sí' : 'no'}</td>
    <td>${f(r.r)}</td>
    <td>${f(r.ea)}</td>
    <td>${f(r.er)}</td>
    <td>${fMs(r.ms)}</td>
  </tr>`).join('');

  const cols = ['var(--c1)', 'var(--c2)', 'var(--c3)'];
  const it = o.rows.filter(r => r.h.length);
  const all = it.flatMap(r => r.h).filter(v => v > 0 && Number.isFinite(v)).map(Math.log10);
  const lo = Math.floor(Math.min(...all)), hi = Math.ceil(Math.max(...all));
  const mxk = Math.max(...it.map(r => r.h.length));
  const W = 640, H = 205, PLeft = 48, PRight = 16, PTop = 14, PBot = 28;
  const X = k => PLeft + (W - PLeft - PRight) * k / Math.max(1, mxk - 1);
  const Y = v => PTop + (H - PTop - PBot) * (hi - v) / Math.max(1, hi - lo);

  let g = '';
  for (let v = lo; v <= hi; v++) {
    g += `<line x1="${PLeft}" x2="${W - PRight}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-dasharray="3,3"/>
          <text x="${PLeft - 6}" y="${Y(v) + 4}" text-anchor="end">1e${v}</text>`;
  }
  const paths = it.map((r, i) => `<polyline fill="none" stroke-width="2" stroke="${cols[i]}" points="${r.h.map((v, k) => Number.isFinite(v) && v > 0 ? X(k) + ',' + Y(Math.max(lo, Math.min(hi, Math.log10(v)))) : '').filter(Boolean).join(' ')}"/>`).join('');
  const names = it.map((r, i) => `<span><i style="background:${cols[i]}"></i>${r.m}</span>`).join('');

  const chartBarsE = svgBarChart(o.rows.map(r => ({ label: r.m.split(' ')[0], val: Number.isFinite(r.ea) ? r.ea : 0 })));
  const spd = o.k > 1e4;
  const num = `${fail.length ? `No convergieron en ${o.mx} iteraciones: ${fail.map(r => r.m).join(', ')}. Esto es un fallo de convergencia iterativa, distinto del mal condicionamiento. ` : 'Todos los métodos iterativos alcanzaron la tolerancia. '}Los métodos directos (LU y Cholesky) obtienen residuo cercano a precisión de máquina. ${spd ? `Con κ∞ ≈ ${f(o.k)}, un residuo pequeño no garantiza error pequeño en x.` : `Con κ∞ ≈ ${f(o.k)} el sistema está bien condicionado.`}`;
  const prob = `Si este sistema calibra los coeficientes α y β del modelo D(t), una perturbación del 0,1 % en los datos se amplificó ${f(o.sens)} veces. ${o.sens > 20 ? 'Con esa sensibilidad, el instante estimado de mantenimiento sería poco confiable.' : 'Las estimaciones de α, β y del umbral son estables ante ruido en mediciones.'} Datos sintéticos.`;
  o.interp = num + ' | ' + prob;

  out.innerHTML = `
    <div class="panel">
      <h3>Resultados · ${SC[o.sc].n}</h3>
      <div class="kpi-bar">
        <div class="kpi">Dimensión matriz<b>${o.n} × ${o.n}</b></div>
        <div class="kpi">Condicionamiento κ∞(A)<b>${f(o.k)}</b></div>
        <div class="kpi">Amplificación (0,1 % ruido)<b>${f(o.sens)}×</b></div>
      </div>
      <div class="wrap"><table>
        <tr><th>Método</th><th>Iteraciones</th><th>Conv.</th><th>Residuo ‖r‖₂</th><th>Error abs. (máx)</th><th>Error rel.</th><th>Tiempo</th></tr>
        ${tb}
      </table></div>
    </div>
    <div class="two">
      <div class="panel">
        <h3>Gráfico 1 · Convergencia del residuo (log₁₀)</h3>
        <div class="leg">${names}</div>
        <svg viewBox="0 0 ${W} ${H}">
          <line x1="${PLeft}" x2="${W - PRight}" y1="${H - PBot}" y2="${H - PBot}" stroke="var(--line)"/>
          ${g}${paths}
          <text x="${PLeft}" y="${H - 6}">iteración 1 → ${mxk}</text>
        </svg>
      </div>
      <div class="panel">
        <h3>Gráfico 2 · Error absoluto máximo por método</h3>
        ${chartBarsE}
      </div>
    </div>
    <div class="two">
      <div class="panel"><h3>Conclusión numérica</h3><p>${num}</p></div>
      <div class="panel"><h3>Conclusión del problema</h3><p>${prob}</p></div>
    </div>`;
}