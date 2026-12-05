/* Módulo 1: Detención de emergencia */
const SC_DET = {
  NORMAL: { n: 'Normal', d: 'v₀=12 m/s, a=1,5 m/s², tᵣ=1,0 s, h=0,1 s.', p: { v0: 12, a: 1.5, tr: 1.0, h: 0.1, sub: 20 } },
  ESTRES: { n: 'Estrés', d: 'v₀=18 m/s, a=1,0 m/s², tᵣ=1,5 s, h=0,25 s.', p: { v0: 18, a: 1.0, tr: 1.5, h: 0.25, sub: 20 } },
  MAL: { n: 'Mal condicionado', d: 'Desaceleración muy pequeña (a=0,05 m/s²): t_det se vuelve muy sensible.', p: { v0: 12, a: 0.05, tr: 1.0, h: 0.2, sub: 20 } }
};

let curDet = 'NORMAL';
const segDet = document.getElementById('segDet');
Object.entries(SC_DET).forEach(([k, v]) => {
  const b = document.createElement('button');
  b.textContent = v.n;
  b.onclick = () => {
    curDet = k;
    markDet();
    const p = v.p;
    document.getElementById('detV0').value = p.v0;
    document.getElementById('detA').value = p.a;
    document.getElementById('detTr').value = p.tr;
    document.getElementById('detH').value = p.h;
    document.getElementById('detSub').value = p.sub;
  };
  segDet.appendChild(b);
});

function markDet() {
  segDet.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', Object.keys(SC_DET)[i] === curDet));
  document.getElementById('scdDet').textContent = SC_DET[curDet].d;
}

let lastDet = null;
function runDet() {
  const v0 = parseFloat(document.getElementById('detV0').value);
  const a = parseFloat(document.getElementById('detA').value);
  const tr = parseFloat(document.getElementById('detTr').value);
  const h = parseFloat(document.getElementById('detH').value);
  const sub = Math.max(2, parseInt(document.getElementById('detSub').value) || 20);

  if (!(v0 > 0) || !(a > 0) || !(h > 0) || !(tr >= 0)) {
    document.getElementById('outDet').innerHTML = '<div class="no">Ingresa v₀ > 0, a > 0, tᵣ ≥ 0 y h > 0.</div>';
    return;
  }

  const tDet = v0 / a;
  const dFren = (v0 * v0) / (2 * a);
  const dReac = v0 * tr;
  const dTot = dReac + dFren;

  const pasos = Math.max(1, Math.min(2000, Math.ceil(tDet / h)));
  const hEf = tDet / pasos;
  const deriv = (t, Y) => [Y[1], -a];

  const mRk2 = medir(() => rk2(deriv, 0, [0, v0], hEf, pasos));
  const mRk4 = medir(() => rk4(deriv, 0, [0, v0], hEf, pasos));
  const r2 = mRk2.res, r4 = mRk4.res;

  const vExact = t => v0 - a * t;
  const mTrap = medir(() => trapecioCompuesto(vExact, 0, tDet, sub));
  const mSimp = medir(() => simpson13Compuesto(vExact, 0, tDet, sub));
  const mRom = medir(() => romberg(vExact, 0, tDet, 4).valor);

  const x2Fin = r2[r2.length - 1].Y[0];
  const x4Fin = r4[r4.length - 1].Y[0];
  const e2 = Math.abs(dFren - x2Fin);
  const e4 = Math.abs(dFren - x4Fin);
  const eTrap = Math.abs(dFren - mTrap.res);
  const eSimp = Math.abs(dFren - mSimp.res);
  const eRom = Math.abs(dFren - mRom.res);

  const W = 640, H = 205, PLeft = 52, PRight = 16, PTop = 16, PBot = 28;
  const ys2 = r2.map(p => p.Y[0]), ys4 = r4.map(p => p.Y[0]), yMax = Math.max(...ys2, ...ys4, dFren, 1);
  const Xe = i => PLeft + (W - PLeft - PRight) * i / Math.max(1, r2.length - 1);
  const Ye = v => PTop + (H - PTop - PBot) * (1 - v / yMax);
  const p2 = ys2.map((v, i) => `${Xe(i)},${Ye(v)}`).join(' ');
  const p4 = ys4.map((v, i) => `${Xe(i)},${Ye(v)}`).join(' ');

  const chartErrInt = svgBarChart([
    { label: 'Trapecio', val: eTrap },
    { label: 'Simpson 1/3', val: eSimp },
    { label: 'Romberg', val: eRom }
  ]);

  document.getElementById('outDet').innerHTML = `
    <div class="kpi-bar">
      <div class="kpi">Tiempo frenado t_det<b>${f(tDet)} s</b></div>
      <div class="kpi">Dist. reacción<b>${f(dReac)} m</b></div>
      <div class="kpi">Dist. frenado<b>${f(dFren)} m</b></div>
      <div class="kpi">Dist. total detención<b>${f(dTot)} m</b></div>
    </div>
    <div class="wrap"><table>
      <tr><th>Método</th><th>Valor aprox.</th><th>Error abs. vs ref.</th><th>Tiempo</th></tr>
      <tr><td>RK2 (Heun) x(t_det)</td><td>${f(x2Fin)} m</td><td>${f(e2)}</td><td>${fMs(mRk2.ms)}</td></tr>
      <tr><td>RK4 x(t_det)</td><td>${f(x4Fin)} m</td><td>${f(e4)}</td><td>${fMs(mRk4.ms)}</td></tr>
      <tr><td>Trapecio ∫v(t)dt</td><td>${f(mTrap.res)} m</td><td>${f(eTrap)}</td><td>${fMs(mTrap.ms)}</td></tr>
      <tr><td>Simpson 1/3 ∫v(t)dt</td><td>${f(mSimp.res)} m</td><td>${f(eSimp)}</td><td>${fMs(mSimp.ms)}</td></tr>
      <tr><td>Romberg ∫v(t)dt</td><td>${f(mRom.res)} m</td><td>${f(eRom)}</td><td>${fMs(mRom.ms)}</td></tr>
    </table></div>
    <div class="two" style="margin-top:12px">
      <div class="panel">
        <h3>Gráfico 1 · Posición de frenado x(t)</h3>
        <div class="leg"><span><i style="background:var(--c1)"></i>RK2</span><span><i style="background:var(--c2)"></i>RK4</span></div>
        <svg viewBox="0 0 ${W} ${H}">
          <line x1="${PLeft}" x2="${W - PRight}" y1="${H - PBot}" y2="${H - PBot}" stroke="var(--line)"/>
          <text x="${PLeft - 6}" y="${PTop + 8}" text-anchor="end">${f(yMax)} m</text>
          <text x="${PLeft - 6}" y="${H - PBot}" text-anchor="end">0 m</text>
          <polyline fill="none" stroke-width="2" stroke="var(--c1)" points="${p2}"/>
          <polyline fill="none" stroke-width="2" stroke="var(--c2)" points="${p4}"/>
          <text x="${PLeft}" y="${H - 6}">0 → ${f(tDet)} s</text>
        </svg>
      </div>
      <div class="panel">
        <h3>Gráfico 2 · Error absoluto de integración ∫v(t)dt</h3>
        ${chartErrInt}
      </div>
    </div>
    <div class="two">
      <div class="panel"><h3>Conclusión numérica</h3><p>Al ser v(t) lineal y x(t) cuadrática, RK2, RK4, Simpson 1/3 y Romberg alcanzan exactitud teórica (limitada solo por aritmética flotante), superando al Trapecio compuesto.</p></div>
      <div class="panel"><h3>Conclusión del problema</h3><p>El tiempo de reacción tᵣ aporta una distancia lineal v₀·tᵣ antes del frenado. Con desaceleraciones cercanas a cero, t_det = v₀/a crece hiperbólicamente. Modelo sintético.</p></div>
    </div>`;

  lastDet = { sc: curDet, v0, a, tr, h, sub };
  lastDet.params = { tipo: 'det', sc: curDet, v0, a, tr, h, sub };
  lastDet.interp = 'RK2, RK4 e integración de v(t) comparados con la solución analítica; el tiempo de reacción suma v0·tr de distancia recorrida. Modelo sintético.';
  lastDet.metodos = [
    ['RK2 (Heun)', x2Fin, e2, hEf, mRk2.ms],
    ['RK4', x4Fin, e4, hEf, mRk4.ms],
    ['Trapecio', mTrap.res, eTrap, tDet / sub, mTrap.ms],
    ['Simpson 1/3', mSimp.res, eSimp, tDet / sub, mSimp.ms],
    ['Romberg', mRom.res, eRom, null, mRom.ms]
  ].map(([nm, v, e, p, ms]) => ({ metodo: nm, paso: p, conv: true, valor: v, ref: dFren, ms, err: { abs: e, rel: e / dFren } }));
}
document.getElementById('runDet').onclick = runDet;
