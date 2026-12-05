/* Módulo 4: Reconstrucción de señales de sensores / Interpolación */
const SC_SEN = {
  NORMAL: { n: 'Normal', d: 'Señal limpia, 8 nodos equiespaciados en [0, 6], ruido η=0.', p: { sen: 'sin', n: 8, a: 0, b: 6, noise: 0 } },
  ESTRES: { n: 'Estrés', d: 'Ruido sintético η=0,05 y 6 nodos.', p: { sen: 'sin', n: 6, a: 0, b: 6, noise: 0.05 } },
  MAL: { n: 'Mal condicionado', d: '16 nodos equiespaciados en [0, 8]: oscilación tipo Runge en polinomios globales.', p: { sen: 'sin', n: 16, a: 0, b: 8, noise: 0.01 } }
};

let curSen = 'NORMAL';
const segSen = document.getElementById('segSen');
Object.entries(SC_SEN).forEach(([k, v]) => {
  const b = document.createElement('button');
  b.textContent = v.n;
  b.onclick = () => {
    curSen = k;
    markSen();
    const p = v.p;
    document.getElementById('intSen').value = p.sen;
    document.getElementById('intN').value = p.n;
    document.getElementById('intA').value = p.a;
    document.getElementById('intB').value = p.b;
    document.getElementById('intNoise').value = p.noise;
  };
  segSen.appendChild(b);
});

function markSen() {
  segSen.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', Object.keys(SC_SEN)[i] === curSen));
  document.getElementById('scdSen').textContent = SC_SEN[curSen].d;
}

let lastInterp = null;
function runInterp() {
  const sen = document.getElementById('intSen').value;
  const nTot = Math.max(5, Math.min(20, parseInt(document.getElementById('intN').value) || 8));
  const a = parseFloat(document.getElementById('intA').value);
  const b = parseFloat(document.getElementById('intB').value);
  const noise = parseFloat(document.getElementById('intNoise').value) || 0;

  if (!(b > a)) {
    document.getElementById('outInterp').innerHTML = '<div class="no">t_fin debe ser mayor que t_inicio.</div>';
    return;
  }

  const fn = sen === 'exp' ? t => Math.exp(-t) : t => Math.sin(t);
  const allT = Array.from({ length: nTot }, (_, i) => a + (b - a) * i / (nTot - 1));
  const ocultosIdx = new Set([Math.floor(nTot / 3), Math.floor(2 * nTot / 3)]);
  const xs = [], ys = [], testT = [], testRef = [];

  allT.forEach((t, idx) => {
    const yReal = fn(t);
    if (ocultosIdx.has(idx)) {
      testT.push(t);
      testRef.push(yReal);
    } else {
      xs.push(t);
      ys.push(yReal + (noise ? noise * Math.sin(idx + 1) : 0));
    }
  });

  const mLag = medir(() => testT.map(t => interpLagrange(xs, ys, t)));
  const mNew = medir(() => {
    const dd = tablaNewtonDD(xs, ys);
    return testT.map(t => interpNewton(xs, dd, t));
  });
  const mSp = medir(() => {
    const sp = buildSplineNatural(xs, ys);
    return testT.map(t => evalSplineNatural(sp, t));
  });

  const predLag = mLag.res, predNew = mNew.res, predSp = mSp.res;
  const dd = tablaNewtonDD(xs, ys);
  const sp = buildSplineNatural(xs, ys);

  const maxErr = arr => Math.max(...arr.map((v, i) => Math.abs(testRef[i] - v)));
  const rmseLag = rmse(testRef, predLag);
  const rmseNew = rmse(testRef, predNew);
  const rmseSp = rmse(testRef, predSp);

  const W = 640, H = 205, PLeft = 52, PRight = 16, PTop = 16, PBot = 28;
  const gridX = Array.from({ length: 80 }, (_, i) => a + (b - a) * i / 79);
  const ySpGrid = gridX.map(t => evalSplineNatural(sp, t));
  const yNewGrid = gridX.map(t => interpNewton(xs, dd, t));
  const yAll = [...ys, ...ySpGrid, ...yNewGrid].filter(Number.isFinite);
  const yMin = Math.min(...yAll), yMax = Math.max(...yAll), spanY = Math.max(1e-6, yMax - yMin);

  const Xc = t => PLeft + (W - PLeft - PRight) * (t - a) / (b - a);
  const Yc = v => PTop + (H - PTop - PBot) * (1 - (v - yMin) / spanY);

  const polySp = gridX.map((t, i) => `${Xc(t)},${Yc(ySpGrid[i])}`).join(' ');
  const polyNew = gridX.map((t, i) => `${Xc(t)},${Yc(yNewGrid[i])}`).join(' ');
  const ptsNodes = xs.map((t, i) => `<circle cx="${Xc(t)}" cy="${Yc(ys[i])}" r="3.5" fill="var(--c1)"><title>Nodo (${f(t)}, ${f(ys[i])})</title></circle>`).join('');
  const ptsHidden = testT.map((t, i) => `<circle cx="${Xc(t)}" cy="${Yc(testRef[i])}" r="4.5" fill="none" stroke="var(--bad)" stroke-width="2"><title>Oculto real (${f(t)}, ${f(testRef[i])})</title></circle>`).join('');

  const chartRmse = svgBarChart([
    { label: 'Lagrange', val: rmseLag },
    { label: 'Newton (DD)', val: rmseNew },
    { label: 'Spline cúbico', val: rmseSp }
  ]);

  document.getElementById('outInterp').innerHTML = `
    <div class="kpi-bar">
      <div class="kpi">Nodos conocidos<b>${xs.length}</b></div>
      <div class="kpi">Puntos ocultados<b>${testT.map(t => f(t)).join(', ')}</b></div>
      <div class="kpi">Ruido sintético η<b>${f(noise)}</b></div>
    </div>
    <div class="wrap"><table>
      <tr><th>Método</th><th>Predicción en ocultos</th><th>RMSE</th><th>Error abs. máx.</th><th>Tiempo</th></tr>
      <tr><td>Lagrange</td><td>${predLag.map(f).join(', ')}</td><td>${f(rmseLag)}</td><td>${f(maxErr(predLag))}</td><td>${fMs(mLag.ms)}</td></tr>
      <tr><td>Newton (DD)</td><td>${predNew.map(f).join(', ')}</td><td>${f(rmseNew)}</td><td>${f(maxErr(predNew))}</td><td>${fMs(mNew.ms)}</td></tr>
      <tr><td>Spline cúbico</td><td>${predSp.map(f).join(', ')}</td><td>${f(rmseSp)}</td><td>${f(maxErr(predSp))}</td><td>${fMs(mSp.ms)}</td></tr>
    </table></div>
    <div class="two" style="margin-top:12px">
      <div class="panel">
        <h3>Gráfico 1 · Reconstrucción Spline vs Polinomio</h3>
        <div class="leg">
          <span><i style="background:var(--c3)"></i>Spline cúbico</span>
          <span><i style="background:var(--c2)"></i>Polinomio global</span>
          <span><i style="background:var(--bad)"></i>Ocultos reales</span>
        </div>
        <svg viewBox="0 0 ${W} ${H}">
          <line x1="${PLeft}" x2="${W - PRight}" y1="${H - PBot}" y2="${H - PBot}" stroke="var(--line)"/>
          <text x="${PLeft - 6}" y="${PTop + 8}" text-anchor="end">${f(yMax)}</text>
          <text x="${PLeft - 6}" y="${H - PBot}" text-anchor="end">${f(yMin)}</text>
          <polyline fill="none" stroke-width="1.8" stroke-dasharray="4,3" stroke="var(--c2)" points="${polyNew}"/>
          <polyline fill="none" stroke-width="2.2" stroke="var(--c3)" points="${polySp}"/>
          ${ptsNodes}${ptsHidden}
          <text x="${PLeft}" y="${H - 6}">t = ${f(a)} → ${f(b)}</text>
        </svg>
      </div>
      <div class="panel">
        <h3>Gráfico 2 · RMSE en puntos ocultados</h3>
        ${chartRmse}
      </div>
    </div>
    <div class="two">
      <div class="panel"><h3>Conclusión numérica</h3><p>Lagrange y Newton generan exactamente el mismo polinomio interpolante global (sujeto al fenómeno de Runge con muchos nodos equiespaciados), mientras los splines cúbicos mantienen suavidad C² local.</p></div>
      <div class="panel"><h3>Conclusión del problema</h3><p>El ruido η y el espaciamiento de sensores condicionan la fidelidad de reconstrucción de tramos perdidos en telemetría sintética. No representa mediciones reales.</p></div>
    </div>`;

  lastInterp = { sc: curSen, sen, n: nTot, a, b, noise };
  lastInterp.params = { tipo: 'sen', sc: curSen, sen, n: nTot, a, b, noise };
  lastInterp.interp = 'Error de reconstrucción en los puntos ocultados según método, número de nodos y ruido; datos sintéticos, no telemetría real.';
  lastInterp.metodos = [
    ['Lagrange', rmseLag, predLag, mLag.ms],
    ['Newton (DD)', rmseNew, predNew, mNew.ms],
    ['Spline cúbico', rmseSp, predSp, mSp.ms]
  ].map(([nm, v, p, ms]) => ({ metodo: nm, conv: true, valor: v, ref: testRef, ms, err: { rmse: v, max: maxErr(p) }, iter: [{ x: p }] }));
}
document.getElementById('runInterp').onclick = runInterp;