import { useEffect, useRef, useState } from 'react';

/**
 * Briques de l'administration « verre » : tuile de chiffre, barres
 * verticales, anneau et sélecteur segmenté. Elles n'affichent que ce qu'on
 * leur donne — aucune valeur par défaut qui pourrait passer pour une donnée.
 */

const reduit = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Compte de 0 jusqu'à la valeur, en 0,8 s. */
export function CountUp({ value, format = n => n.toLocaleString('fr-FR') }) {
  const [shown, setShown] = useState(reduit() ? value : 0);
  useEffect(() => {
    if (typeof value !== 'number' || reduit()) { setShown(value); return; }
    let raf; const t0 = performance.now();
    const step = t => {
      const k = Math.min((t - t0) / 800, 1);
      setShown(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  if (typeof value !== 'number') return value ?? '—';
  return format(Number.isInteger(value) ? Math.round(shown) : Math.round(shown * 10) / 10);
}

/**
 * Tuile de chiffre.
 * @param chip  évolution réelle en %, ou null si on ne peut pas la calculer
 */
export function Stat({ icon: Icon, value, label, hint, chip = null, format }) {
  return (
    <div className="ag-glass ag-stat">
      <div className="top">
        <span className="ic">{Icon && <Icon size={16} />}</span>
        {chip !== null && (
          <span className={`ag-chip ${chip > 0 ? 'up' : chip < 0 ? 'down' : 'flat'}`}>
            {chip > 0 ? '↗' : chip < 0 ? '↘' : '→'} {Math.abs(chip)}%
          </span>
        )}
      </div>
      <div className="v"><CountUp value={value} format={format} /></div>
      <div className="l">{label}</div>
      {hint && <div className="h">{hint}</div>}
    </div>
  );
}

/** Sélecteur segmenté : [[valeur, libellé, compteur?], …] */
export function Seg({ value, onChange, options, label }) {
  return (
    <div className="ag-seg" role="group" aria-label={label}>
      {options.map(([v, l, n]) => (
        <button key={v} type="button" className={v === value ? 'on' : ''}
          aria-pressed={v === value} onClick={() => onChange(v)}>
          {l}{n !== undefined && <span className="n">{n}</span>}
        </button>
      ))}
    </div>
  );
}

/* Graduation « ronde » de l'axe : 1, 2, 5 × 10ⁿ */
function niceMax(v) {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = [1, 2, 2.5, 5, 10].find(x => x * p >= v);
  return m * p;
}

/**
 * Barres verticales qui poussent à l'affichage, infobulle au survol.
 * @param data [{ x: 'libellé', v: nombre, tip?: 'texte de l'infobulle' }]
 */
export function Bars({ data, unit = '' }) {
  const [tip, setTip] = useState(null);
  const [grown, setGrown] = useState(reduit());
  useEffect(() => {
    if (reduit()) return;
    setGrown(false);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
    return () => cancelAnimationFrame(id);
  }, [data]);

  const W = 640, H = 220, pad = { l: 34, r: 10, t: 10, b: 26 };
  const max = niceMax(Math.max(1, ...data.map(d => d.v)));
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const step = iw / data.length, bw = Math.min(46, step * 0.5);

  return (
    <>
      <svg className="ag-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
        aria-label={data.map(d => `${d.x} : ${d.v}${unit ? ' ' + unit : ''}`).join(', ')}>
        {[0, 0.25, 0.5, 0.75, 1].map(f => {
          const y = pad.t + ih * (1 - f);
          return (
            <g key={f}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="rgba(15,30,43,.07)" />
              <text x={pad.l - 8} y={y + 3} textAnchor="end">{Math.round(max * f)}</text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (ih * d.v) / max, x = pad.l + step * i + (step - bw) / 2;
          const hh = grown ? h : 0;
          return (
            <g key={d.x + i}>
              <rect className={`b ${i === data.length - 1 ? 'last' : ''}`}
                x={x} y={pad.t + ih - hh} width={bw} height={Math.max(hh, 0)} rx={6}
                style={{ transition: `y .65s cubic-bezier(.2,.8,.2,1) ${i * 40}ms, height .65s cubic-bezier(.2,.8,.2,1) ${i * 40}ms` }}
                onMouseMove={e => setTip({ x: e.clientX, y: e.clientY, t: d.tip || `${d.x} : ${d.v}${unit ? ' ' + unit : ''}` })}
                onMouseLeave={() => setTip(null)} />
              <text x={x + bw / 2} y={H - 8} textAnchor="middle">{d.x}</text>
            </g>
          );
        })}
      </svg>
      {tip && <div className="ag-tip" style={{ left: tip.x + 12, top: tip.y - 34 }}>{tip.t}</div>}
    </>
  );
}

/**
 * Anneau avec légende cliquable : cliquer une part met les autres en retrait.
 * @param parts [{ nom, valeur, couleur }]
 */
export function Donut({ parts, center, size = 150, stroke = 18, format = n => n.toLocaleString('fr-FR') }) {
  const [focus, setFocus] = useState(null);
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const total = parts.reduce((a, p) => a + p.valeur, 0) || 1;
  const gap = parts.length > 1 ? 3 : 0;
  let off = 0;
  return (
    <>
      <div className="ag-donut">
        <svg width={size} height={size} role="img"
          aria-label={parts.map(p => `${p.nom} : ${p.valeur}`).join(', ')}>
          {parts.map((p, i) => {
            const len = Math.max((c * p.valeur) / total - gap, 0.1);
            const el = (
              <circle key={p.nom} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.couleur}
                strokeWidth={stroke} strokeLinecap={parts.length > 1 ? 'round' : 'butt'}
                strokeDasharray={`${len} ${c}`} strokeDashoffset={-off}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                style={{ transition: 'opacity .2s', opacity: focus === null || focus === i ? 1 : 0.2 }} />
            );
            off += (c * p.valeur) / total;
            return el;
          })}
        </svg>
        <div className="c">{center}</div>
      </div>
      <div className="ag-legend">
        {parts.map((p, i) => (
          <button key={p.nom} type="button" className={focus === i ? 'on' : ''}
            onClick={() => setFocus(f => (f === i ? null : i))}>
            <i style={{ background: p.couleur }} />{p.nom}<b>{format(p.valeur)}</b>
          </button>
        ))}
      </div>
    </>
  );
}

/** Ajoute la classe d'animation d'entrée à chaque changement de page. */
export function useViewKey(key) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    el.classList.remove('ag-view'); void el.offsetWidth; el.classList.add('ag-view');
  }, [key]);
  return ref;
}
