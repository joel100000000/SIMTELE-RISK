/* Raíces no lineales (Módulo 2) */
const SC_RAI = {
  NORMAL: { n: 'Normal', d: 'Parámetros nominales (D₀=0.10, α=0.015, β=0.001, umbral=0.30).', p: { d0: 0.10, alpha: 0.015, beta: 0.001, umbral: 0.30, a: 0, b: 30, x0: 5 } },
  ESTRES: { n: 'Estrés', d: 'Crecimiento acelerado (α=0.04, β=0.003) con umbral 0.60.', p: { d0: 0.10, alpha: 0.04, beta: 0.003, umbral: 0.60, a: 0, b: 20, x0: 4 } },
  MAL: { n: 'Mal condicionado', d: 'Derivada pequeña e intervalo amplio [0, 50] con variación muy lenta.', p: { d0: 0.299, alpha: 0.0001, beta: 0.00001, umbral: 0.30, a: 0, b: 50, x0: 1 } }
};

let curRai = 'NORMAL';
const segRai = document.getElementById('segRai');
Object.entries(SC_RAI).forEach(([k, v]) => {
  const b = document.createElement('button');
  b.textContent = v.n;
  b.onclick = () => {
    curRai = k;
    markRai();
    const p = v.p;
    ['d0', 'alpha', 'beta', 'dumbral', 'ra', 'rb', 'rx0'].forEach((id, i) => document.getElementById(id).value = Object.values(p)[i]);
  };
  segRai.appendChild(b);
});

function markRai() {
  segRai.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', Object.keys(SC_RAI)[i] === curRai));
  document.getElementById('scdRai').textContent = SC_RAI[curRai].d;
}

let lastRaices = null;
document.getElementById('runRaices').onclick = () => {
  const d0 = parseFloat(document.getElementById('d0').value);
  const alpha = parseFloat(document.getElementById('alpha').value);
  const beta = parseFloat(document.getElementById('beta').value);
  const umbral = parseFloat(document.getElementById('dumbral').value);
  const a = parseFloat(document.getElementById('ra').value);
  const b = parseFloat(document.getElementById('rb').value);
  const x0 = parseFloat(document.getElementById('rx0').value);
  const tol = parseFloat(document.getElementById('tol').value) || 1e-8;
  const mx = parseInt(document.getElementById('mx').value) || 500;

  const fDet = t => d0 + alpha * t + beta * t * t - umbral;
  const dfDet = t => alpha + 2 * beta * t;
  const ref = raizCuadraticaAnalitica(d0, alpha, beta, umbral);

  const mBis = medir(() => biseccion(fDet, a, b, tol, mx));
  const mNew = medir(() => newtonRaphson(fDet, dfDet, x0, tol, mx));
  const mSec = medir(() => secante(fDet, Math.max(0, x0 - 1), x0 + 1, tol, mx));

  const lista = [
    ['Bisección', mBis.res, mBis.ms],
    ['Newton-Raphson', mNew.res, mNew.ms],
    ['Secante', mSec.res, mSec.ms]
  ];

  const filas = lista.map(([nombre, resM, ms]) => {
    const eAbs = (ref !== null && Number.isFinite(resM.raiz)) ? Math.abs(ref - resM.raiz) : NaN;
    const eRel = (ref && Math.abs(ref) > 0 && Number.isFinite(eAbs)) ? eAbs / Math.abs(ref) : NaN;
    return `<tr>
      <td>${nombre}</td>
      <td>${Number.isFinite(resM.raiz) ? f(resM.raiz) + ' meses' : '—'}</td>
      <td>${resM.it}</td>
      <td class="${resM.conv ? 'ok' : 'no'}">${resM.conv ? 'sí' : 'no'}</td>
      <td>${Number.isFinite(resM.raiz) ? f(Math.abs(fDet(resM.raiz))) : '—'}</td>
      <td>${Number.isFinite(eAbs) ? f(eAbs) : '—'}</td>
      <td>${fMs(ms)}</td>
    </tr>`;
  }).join('');

  const bisErrs = mBis.res.hist.map(h => h.errEst).filter(v => v > 0 && Number.isFinite(v));
  const loR = bisErrs.length ? Math.floor(Math.min(...bisErrs.map(Math.log10))) : -6;
  const hiR = bisErrs.length ? Math.ceil(Math.max(...bisErrs.map(Math.log10))) : 1;
  const W = 640, H = 205, PLeft = 48, PRight = 16, PTop = 14, PBot = 28;
  const Xr = k => PLeft + (W - PLeft - PRight) * k / Math.max(1, bisErrs.length - 1);
  const Yr = v => PTop + (H - PTop - PBot) * (hiR - v) / Math.max(1, hiR - loR);

  let gR = '';
  for (let v = loR; v <= hiR; v++) {
    gR += `<line x1="${PLeft}" x2="${W - PRight}" y1="${Yr(v)}" y2="${Yr(v)}" stroke="var(--line)" stroke-dasharray="3,3"/>
           <text x="${PLeft - 6}" y="${Yr(v) + 4}" text-anchor="end">1e${v}</text>`;
  }
  const polyBis = bisErrs.map((v, k) => `${Xr(k)},${Yr(Math.max(loR, Math.min(hiR, Math.log10(v))))}`).join(' ');

  const chartIter = svgBarChart(lista.map(([n, m]) => ({ label: n.split('-')[0], val: m.it })));

  const numR = `${lista.map(([n, m]) => `${n}: ${m.conv ? m.it + ' iter.' : 'sin conv.'}`).join(' · ')}. Newton y Secante tienen convergencia superlineal/cuadrática cuando f'(t) ≠ 0; Bisección garantiza convergencia lineal si hay cambio de signo en [a,b].`;
  const probR = ref !== null ? `El umbral D_umbral=${f(umbral)} se alcanza en ~${f(ref)} meses bajo parámetros sintéticos.` : `No existe raíz real t ≥ 0 para estos parámetros sintéticos.`;

  document.getElementById('outRaices').innerHTML = `
    <div class="kpi-bar">
      <div class="kpi">Referencia analítica (t ≥ 0)<b>${ref !== null ? f(ref) + ' meses' : 'Sin raíz real'}</b></div>
      <div class="kpi">Deterioro inicial D₀<b>${f(d0)}</b></div>
      <div class="kpi">Umbral inspección<b>${f(umbral)}</b></div>
    </div>
    <div class="wrap"><table>
      <tr><th>Método</th><th>t_umbral</th><th>Iter.</th><th>Conv.</th><th>|f(t)|</th><th>Error abs.</th><th>Tiempo</th></tr>
      ${filas}
    </table></div>
    <div class="two" style="margin-top:12px">
      <div class="panel">
        <h3>Gráfico 1 · Error estimado Bisección (log₁₀)</h3>
        <svg viewBox="0 0 ${W} ${H}">
          <line x1="${PLeft}" x2="${W - PRight}" y1="${H - PBot}" y2="${H - PBot}" stroke="var(--line)"/>
          ${gR}
          <polyline fill="none" stroke-width="2" stroke="var(--c1)" points="${polyBis}"/>
          <text x="${PLeft}" y="${H - 6}">iteración 1 → ${Math.max(1, bisErrs.length)}</text>
        </svg>
      </div>
      <div class="panel">
        <h3>Gráfico 2 · Iteraciones ejecutadas por método</h3>
        ${chartIter}
      </div>
    </div>
    <div class="two">
      <div class="panel"><h3>Conclusión numérica</h3><p>${numR}</p></div>
      <div class="panel"><h3>Conclusión del problema</h3><p>${probR}</p></div>
    </div>`;

  lastRaices = { sc: curRai, d0, alpha, beta, umbral, a, b, x0, tol, mx };
  lastRaices.params = { tipo: 'raices', sc: curRai, d0, alpha, beta, umbral, a, b, x0, tol, mx };
  lastRaices.interp = numR + ' | ' + probR;
  lastRaices.metodos = lista.map(([nm, r, ms]) => ({
    metodo: nm, tol, max: mx, conv: r.conv, valor: r.raiz, ref: ref, ms,
    err: { abs: (ref !== null && Number.isFinite(r.raiz)) ? Math.abs(ref - r.raiz) : null },
    iter: r.hist.map(q => ({
      x: q.x,
      res: Math.abs(q.fx),
      ea: ref !== null ? Math.abs(ref - q.x) : null,
      er: ref ? Math.abs(ref - q.x) / Math.abs(ref) : null
    }))
  }));
};