/* Módulo 3: Oscilaciones por viento (con solución analítica exacta y spline continuo) */
const SC_VIE = {
  NORMAL: { n: 'Normal', d: 'Vibración libre subamortiguada (m=1000, c=500, k=2000, F₀=0, h=0,05 s).', p: { m: 1000, c: 500, k: 2000, f0: 0, h: 0.05, n: 80, sub: 40 } },
  ESTRES: { n: 'Estrés', d: 'Fuerza externa resonante F₀=400 N y menor amortiguamiento c=150, h=0,1 s.', p: { m: 1000, c: 150, k: 2000, f0: 400, h: 0.1, n: 80, sub: 40 } },
  MAL: { n: 'Mal condicionado', d: 'Amortiguamiento muy bajo (c=5) con crecimiento resonante casi lineal.', p: { m: 1000, c: 5, k: 2000, f0: 200, h: 0.05, n: 100, sub: 50 } }
};

let curVie = 'NORMAL';
const segVie = document.getElementById('segVie');
Object.entries(SC_VIE).forEach(([k, v]) => {
  const b = document.createElement('button');
  b.textContent = v.n;
  b.onclick = () => {
    curVie = k;
    markVie();
    const p = v.p;
    document.getElementById('vieM').value = p.m;
    document.getElementById('vieC').value = p.c;
    document.getElementById('vieK').value = p.k;
    document.getElementById('vieF').value = p.f0;
    document.getElementById('vieH').value = p.h;
    document.getElementById('vieN').value = p.n;
    document.getElementById('vieSub').value = p.sub;
  };
  segVie.appendChild(b);
});

function markVie() {
  segVie.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', Object.keys(SC_VIE)[i] === curVie));
  document.getElementById('scdVie').textContent = SC_VIE[curVie].d;
}

/* Solución analítica exacta para m*x'' + c*x' + k*x = f0*cos(w0*t), con x(0)=1, v(0)=0 */
function solAnaliticaOscilacion(m, c, k, f0) {
  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(m * k));
  // Particular en resonancia w = w0: xp(t) = (f0 / (c * w0)) * sin(w0 * t)
  const xp = t => (c > 1e-12) ? (f0 / (c * w0)) * Math.sin(w0 * t) : (f0 / (2 * m * w0)) * t * Math.sin(w0 * t);
  const dxp0 = (c > 1e-12) ? (f0 / c) : 0;

  if (zeta < 1 - 1e-9) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const A = 1;
    const B = (zeta * w0 * A - dxp0) / wd;
    return t => Math.exp(-zeta * w0 * t) * (A * Math.cos(wd * t) + B * Math.sin(wd * t)) + xp(t);
  } else if (Math.abs(zeta - 1) <= 1e-9) {
    const A = 1;
    const B = w0 * A - dxp0;
    return t => Math.exp(-w0 * t) * (A + B * t) + xp(t);
  } else {
    const sq = Math.sqrt(zeta * zeta - 1);
    const r1 = -w0 * (zeta - sq);
    const r2 = -w0 * (zeta + sq);
    const C2 = (r1 - dxp0) / (r1 - r2);
    const C1 = 1 - C2;
    return t => C1 * Math.exp(r1 * t) + C2 * Math.exp(r2 * t) + xp(t);
  }
}

let lastVie = null;
function runVie() {
  const m = parseFloat(document.getElementById('vieM').value);
  const c = parseFloat(document.getElementById('vieC').value);
  const k = parseFloat(document.getElementById('vieK').value);
  const f0 = parseFloat(document.getElementById('vieF').value);
  const h = parseFloat(document.getElementById('vieH').value);
  const pasos = Math.max(1, parseInt(document.getElementById('vieN').value) || 80);
  const sub = Math.max(2, parseInt(document.getElementById('vieSub').value) || 40);

  if (!(m > 0) || !(k > 0) || !(h > 0) || c < 0) {
    document.getElementById('outVie').innerHTML = '<div class="no">Ingresa m > 0, k > 0, c ≥ 0 y h > 0.</div>';
    return;
  }

  const w0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(m * k));
  const tFin = pasos * h;
  const xExactFn = solAnaliticaOscilacion(m, c, k, f0);
  const xExactFin = xExactFn(tFin);

  const deriv = (t, Y) => [Y[1], (f0 * Math.cos(w0 * t) - c * Y[1] - k * Y[0]) / m];
  const mRk2 = medir(() => rk2(deriv, 0, [1, 0], h, pasos));
  const mRk4 = medir(() => rk4(deriv, 0, [1, 0], h, pasos));
  const r2 = mRk2.res, r4 = mRk4.res;

  const x2Fin = r2[r2.length - 1].Y[0];
  const x4Fin = r4[r4.length - 1].Y[0];
  const err2 = Math.abs(xExactFin - x2Fin);
  const err4 = Math.abs(xExactFin - x4Fin);

  // Spline cúbico sobre trayectoria RK4 para integración continua sin escalonamiento
  const spRk4 = buildSplineNatural(r4.map(p => p.t), r4.map(p => p.Y[0]));
  const fEner = t => Math.pow(evalSplineNatural(spRk4, t), 2);
  const eRef = romberg(t => Math.pow(xExactFn(t), 2), 0, tFin, 6).valor;

  const mTrap = medir(() => trapecioCompuesto(fEner, 0, tFin, sub));
  const mSimp = medir(() => simpson13Compuesto(fEner, 0, tFin, sub));
  const mRom = medir(() => romberg(fEner, 0, tFin, 4).valor);

  const W = 640, H = 205, PLeft = 52, PRight = 16, PTop = 16, PBot = 28;
  const ys2 = r2.map(p => p.Y[0]), ys4 = r4.map(p => p.Y[0]), ysEx = r4.map(p => xExactFn(p.t));
  const allY = [...ys2, ...ys4, ...ysEx];
  const yMin = Math.min(...allY), yMax = Math.max(...allY), span = Math.max(1e-6, yMax - yMin);
  const Xe = i => PLeft + (W - PLeft - PRight) * i / Math.max(1, r2.length - 1);
  const Ye = v => PTop + (H - PTop - PBot) * (1 - (v - yMin) / span);

  const pEx = ysEx.map((v, i) => `${Xe(i)},${Ye(v)}`).join(' ');
  const p2 = ys2.map((v, i) => `${Xe(i)},${Ye(v)}`).join(' ');
  const p4 = ys4.map((v, i) => `${Xe(i)},${Ye(v)}`).join(' ');
  const y0 = Ye(0);

  const chartEner = svgBarChart([
    { label: 'Trapecio', val: mTrap.res },
    { label: 'Simpson 1/3', val: mSimp.res },
    { label: 'Romberg', val: mRom.res }
  ]);

  document.getElementById('outVie').innerHTML = `
    <div class="kpi-bar">
      <div class="kpi">Frecuencia natural ω₀<b>${f(w0)} rad/s</b></div>
      <div class="kpi">Amortiguamiento ζ<b>${f(zeta)}</b></div>
      <div class="kpi">x_exacta(t_fin)<b>${f(xExactFin)} m</b></div>
      <div class="kpi">Energía ref. ∫x²dt<b>${f(eRef)}</b></div>
    </div>
    <div class="wrap"><table>
      <tr><th>Método</th><th>Valor obtenido</th><th>Error abs. vs ref.</th><th>Tiempo</th></tr>
      <tr><td>RK2 (Heun) x(t_fin)</td><td>${f(x2Fin)} m</td><td>${f(err2)}</td><td>${fMs(mRk2.ms)}</td></tr>
      <tr><td>RK4 x(t_fin)</td><td>${f(x4Fin)} m</td><td>${f(err4)}</td><td>${fMs(mRk4.ms)}</td></tr>
      <tr><td>Trapecio ∫x(t)²dt</td><td>${f(mTrap.res)}</td><td>${f(Math.abs(eRef - mTrap.res))}</td><td>${fMs(mTrap.ms)}</td></tr>
      <tr><td>Simpson 1/3 ∫x(t)²dt</td><td>${f(mSimp.res)}</td><td>${f(Math.abs(eRef - mSimp.res))}</td><td>${fMs(mSimp.ms)}</td></tr>
      <tr><td>Romberg ∫x(t)²dt</td><td>${f(mRom.res)}</td><td>${f(Math.abs(eRef - mRom.res))}</td><td>${fMs(mRom.ms)}</td></tr>
    </table></div>
    <div class="two" style="margin-top:12px">
      <div class="panel">
        <h3>Gráfico 1 · Desplazamiento x(t) vs Analítica</h3>
        <div class="leg">
          <span><i style="background:var(--muted)"></i>Analítica</span>
          <span><i style="background:var(--c1)"></i>RK2</span>
          <span><i style="background:var(--c2)"></i>RK4</span>
        </div>
        <svg viewBox="0 0 ${W} ${H}">
          <line x1="${PLeft}" x2="${W - PRight}" y1="${y0}" y2="${y0}" stroke="var(--line)"/>
          <text x="${PLeft - 6}" y="${PTop + 8}" text-anchor="end">${f(yMax)}</text>
          <text x="${PLeft - 6}" y="${H - PBot}" text-anchor="end">${f(yMin)}</text>
          <polyline fill="none" stroke-width="2.5" stroke-dasharray="4,3" stroke="var(--muted)" points="${pEx}"/>
          <polyline fill="none" stroke-width="2" stroke="var(--c1)" points="${p2}"/>
          <polyline fill="none" stroke-width="2" stroke="var(--c2)" points="${p4}"/>
          <text x="${PLeft}" y="${H - 6}">t = 0 → ${f(tFin)} s</text>
        </svg>
      </div>
      <div class="panel">
        <h3>Gráfico 2 · Energía acumulada ∫x(t)²dt</h3>
        ${chartEner}
      </div>
    </div>
    <div class="two">
      <div class="panel"><h3>Conclusión numérica</h3><p>RK4 reduce el error frente a la solución analítica exacta en órdenes de magnitud respecto a RK2. Evaluar la integral sobre un spline continuo preserva la precisión de Simpson 1/3 y Romberg.</p></div>
      <div class="panel"><h3>Conclusión del problema</h3><p>${zeta < 0.05 ? 'Con amortiguamiento casi nulo (ζ < 0,05) y fuerza resonante, la amplitud crece sin disipación efectiva.' : 'El amortiguamiento disipa la energía mecánica y estabiliza la cabina tras el transitorio.'} Modelo sintético educativo.</p></div>
    </div>`;

  lastVie = { sc: curVie, m, c, k, f0, h, pasos, sub };
  lastVie.params = { tipo: 'vie', sc: curVie, m, c, k, f0, h, pasos, sub };
  lastVie.interp = 'RK2 y RK4 contrastados contra la solución analítica subamortiguada exacta, más integración continua de energía.';
  lastVie.metodos = [
    { metodo: 'RK2', paso: h, conv: true, valor: x2Fin, ref: xExactFin, ms: mRk2.ms, err: { abs: err2 } },
    { metodo: 'RK4', paso: h, conv: true, valor: x4Fin, ref: xExactFin, ms: mRk4.ms, err: { abs: err4 } },
    { metodo: 'Trapecio', paso: tFin / sub, conv: true, valor: mTrap.res, ref: eRef, ms: mTrap.ms, err: { abs: Math.abs(eRef - mTrap.res) } },
    { metodo: 'Simpson 1/3', paso: tFin / sub, conv: true, valor: mSimp.res, ref: eRef, ms: mSimp.ms, err: { abs: Math.abs(eRef - mSimp.res) } },
    { metodo: 'Romberg', paso: null, conv: true, valor: mRom.res, ref: eRef, ms: mRom.ms, err: { abs: Math.abs(eRef - mRom.res) } }
  ];
}
document.getElementById('runVie').onclick = runVie;