import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Check, X, Eye, Image as ImageIcon, MapPin, CheckCheck, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { Seg } from '../../components/admin/Glass';
import { adminAPI } from '../../services/api';
import { formatNumber, getMainImage, timeAgo, PROPERTY_TYPES, resolveImageUrl } from '../../utils/helpers';

/**
 * Modération des annonces, en cartes.
 *
 * Chaque annonce déposée passe ici avant d'être visible sur le site.
 * Les alertes sont calculées sur place (photos, adresse) ou viennent du
 * score de risque calculé par le serveur.
 */
const STATUTS = [
  ['pending', 'En attente'],
  ['approved', 'Publiées'],
  ['rejected', 'Refusées'],
];
const LIBELLE = Object.fromEntries(STATUTS);
const TEINTES = ['#C98A1E', '#1E6B3C', '#B4532A', '#2B5F7A', '#8A5E10', '#4A4636', '#A5622C'];
const teinte = s => TEINTES[[...(s || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % TEINTES.length];

/** Ce qui mérite un coup d'œil avant de valider. */
function alertesDe(p) {
  const a = [];
  const n = p.images?.length || 0;
  if (n < 3) a.push({ t: n === 0 ? 'Aucune photo' : 'Peu de photos', grave: n === 0 });
  if (!p.address?.trim()) a.push({ t: 'Adresse floue' });
  if (p.risk?.level === 'eleve' || p.risk?.level === 'moyen') {
    (p.risk.reasons?.length ? p.risk.reasons.slice(0, 2) : ['Risque ' + p.risk.level])
      .forEach(r => a.push({ t: r, grave: p.risk.level === 'eleve' }));
  }
  return a;
}

const initiales = nom => (nom || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');

export default function AdminDashboardPage() {
  const [params, setParams] = useSearchParams();
  const [listes, setListes] = useState({ pending: [], approved: [], rejected: [] });
  const [totaux, setTotaux] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [onglet, setOnglet] = useState('pending');
  const [type, setType] = useState('all');
  const q = params.get('q') || '';

  const charger = useCallback(() => {
    setLoading(true);
    Promise.all(STATUTS.map(([s]) => adminAPI.getProperties({ status: s, limit: 100 })))
      .then(res => {
        const l = {}, t = {};
        STATUTS.forEach(([s], i) => { l[s] = res[i].data.properties || []; t[s] = res[i].data.total ?? l[s].length; });
        setListes(l); setTotaux(t);
      })
      .catch(() => toast.error('Impossible de charger les annonces'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(charger, [charger]);

  /* Une recherche depuis la barre du haut ouvre l'onglet qui contient des résultats */
  useEffect(() => {
    if (!q || loading) return;
    const match = p => (p.title + ' ' + p.neighborhood + ' ' + p.city + ' ' + (p.address || '')).toLowerCase().includes(q.toLowerCase());
    if (!listes[onglet].some(match)) {
      const autre = STATUTS.find(([s]) => listes[s].some(match));
      if (autre) setOnglet(autre[0]);
    }
  }, [q, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const visibles = useMemo(() => {
    const term = q.toLowerCase();
    return listes[onglet].filter(p =>
      (type === 'all' || p.type === type) &&
      (!term || (p.title + ' ' + p.neighborhood + ' ' + p.city + ' ' + (p.address || '')).toLowerCase().includes(term)));
  }, [listes, onglet, type, q]);

  /* Types présents dans l'onglet courant seulement */
  const typesPresents = useMemo(() => {
    const set = new Set(listes[onglet].map(p => p.type));
    return PROPERTY_TYPES.filter(t => set.has(t.value));
  }, [listes, onglet]);

  const deplacer = (p, vers) => {
    setListes(l => {
      const n = { ...l };
      for (const [s] of STATUTS) n[s] = n[s].filter(x => x._id !== p._id);
      n[vers] = [{ ...p, status: vers }, ...n[vers]];
      return n;
    });
    setTotaux(t => ({ ...t, [p.status]: Math.max(0, t[p.status] - 1), [vers]: t[vers] + 1 }));
  };

  const valider = async p => {
    setBusy(p._id);
    try { await adminAPI.approveProperty(p._id); deplacer(p, 'approved'); toast.success(`« ${p.title} » est en ligne`); }
    catch { toast.error('Erreur lors de la validation'); }
    finally { setBusy(null); }
  };

  const refuser = async p => {
    const reason = window.prompt(p.status === 'approved'
      ? 'Raison du retrait (transmise au propriétaire) :'
      : 'Raison du refus (transmise au propriétaire) :');
    if (reason === null) return;
    setBusy(p._id);
    try { await adminAPI.rejectProperty(p._id, { reason }); deplacer(p, 'rejected'); toast.success(p.status === 'approved' ? 'Annonce retirée du site' : 'Annonce refusée'); }
    catch { toast.error('Erreur lors du refus'); }
    finally { setBusy(null); }
  };

  const propres = listes.pending.filter(p => alertesDe(p).length === 0);
  const validerPropres = async () => {
    if (!propres.length) return;
    if (!window.confirm(`Publier ${propres.length} annonce${propres.length > 1 ? 's' : ''} sans aucune alerte ?`)) return;
    setBusy('all');
    let ok = 0;
    for (const p of propres) {
      try { await adminAPI.approveProperty(p._id); deplacer(p, 'approved'); ok++; } catch { /* on continue */ }
    }
    setBusy(null);
    toast.success(`${ok} annonce${ok > 1 ? 's' : ''} publiée${ok > 1 ? 's' : ''}`);
  };

  return (
    <>
      <div className="ag-head">
        <div>
          <h1>Modération</h1>
          <p>Chaque annonce déposée est vérifiée par l'équipe avant d'apparaître sur le site.</p>
        </div>
        <div className="actions">
          <button className="ag-btn ghost" onClick={charger} disabled={loading}><RotateCcw size={15} />Actualiser</button>
          <button className="ag-btn dark" onClick={validerPropres} disabled={!propres.length || busy === 'all'}
            title={propres.length ? '' : 'Aucune annonce en attente sans alerte'}>
            <CheckCheck size={15} />Valider les annonces sans alerte{propres.length ? ` (${propres.length})` : ''}
          </button>
        </div>
      </div>

      <div className="ag-toolbar">
        <label className="ag-search2">
          <Search size={15} />
          <input value={q} placeholder="Titre, quartier, ville ou adresse…" aria-label="Filtrer les annonces"
            onChange={e => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
        </label>
        <Seg label="Statut" value={onglet} onChange={v => { setOnglet(v); setType('all'); }}
          options={STATUTS.map(([s, l]) => [s, l, totaux[s]])} />
        {typesPresents.length > 1 && (
          <Seg label="Type" value={type} onChange={setType}
            options={[['all', 'Tous'], ...typesPresents.map(t => [t.value, t.label])]} />
        )}
      </div>

      {loading ? (
        <div className="ag-grid ag-listings">
          {[...Array(4)].map((_, i) => <div key={i} className="ag-glass" style={{ height: 380, opacity: .6 }} />)}
        </div>
      ) : visibles.length === 0 ? (
        <div className="ag-glass ag-empty">
          {q || type !== 'all'
            ? 'Aucune annonce ne correspond à ce filtre.'
            : onglet === 'pending' ? 'File vide : toutes les annonces déposées ont été traitées.' : `Aucune annonce ${LIBELLE[onglet].toLowerCase()}.`}
        </div>
      ) : (
        <div className="ag-grid ag-listings">
          {visibles.map((p, i) => {
            const alertes = alertesDe(p);
            const typeLabel = PROPERTY_TYPES.find(t => t.value === p.type)?.label || p.type;
            const nb = p.images?.length || 0;
            return (
              <article key={p._id} className="ag-glass ag-listing" style={{ animationDelay: `${Math.min(i, 12) * 50}ms` }}>
                <div className="ag-photo">
                  {nb > 0 && <img src={getMainImage(p)} alt="" loading="lazy" onError={e => { e.currentTarget.remove(); }} />}
                  <span className={`ag-tag st ${p.status}`}>{LIBELLE[p.status]}</span>
                  <span className="ag-tag cnt"><ImageIcon size={11} /> {nb}</span>
                  <span className="ag-tag kind">{typeLabel}</span>
                </div>
                <div className="body">
                  <div className="ag-price">{formatNumber(p.price)} FCFA<span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ag-muted)' }}>/mois</span></div>
                  <div className="ag-ttl">{p.title}</div>
                  <div className="ag-addr"><MapPin size={12} />{[p.neighborhood, p.city].filter(Boolean).join(', ')}</div>
                  <div className="ag-agent">
                    <span className="ag-ini" style={{ background: teinte(p.owner?.name), overflow: 'hidden' }}>
                      {p.owner?.profileImage?.url
                        ? <img src={resolveImageUrl(p.owner.profileImage.url)} alt=""
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            onError={e => { e.currentTarget.remove(); }} />
                        : initiales(p.owner?.name)}
                    </span>
                    <div><b>{p.owner?.name || 'Propriétaire inconnu'}</b><small>déposée {timeAgo(p.createdAt)}</small></div>
                  </div>
                  <div className="ag-flags">
                    {alertes.length
                      ? alertes.map(a => <span key={a.t} className={`ag-flag ${a.grave ? 'bad' : ''}`}>⚠ {a.t}</span>)
                      : <span className="ag-flag ok">✓ Aucune alerte</span>}
                  </div>
                  <div className="acts">
                    {p.status === 'pending' && <>
                      <button className="ag-btn ghost" onClick={() => refuser(p)} disabled={!!busy}><X size={15} />Refuser</button>
                      <button className="ag-btn dark" onClick={() => valider(p)} disabled={!!busy}><Check size={15} />Valider</button>
                    </>}
                    {p.status === 'approved' && <>
                      <button className="ag-btn ghost" onClick={() => refuser(p)} disabled={!!busy}><X size={15} />Retirer</button>
                      <Link className="ag-btn dark" to={`/admin/logements/${p._id}?depuis=tableau`}><Eye size={15} />Ouvrir</Link>
                    </>}
                    {p.status === 'rejected' && <>
                      <Link className="ag-btn ghost" to={`/admin/logements/${p._id}?depuis=tableau`}><Eye size={15} />Ouvrir</Link>
                      <button className="ag-btn dark" onClick={() => valider(p)} disabled={!!busy}><Check size={15} />Publier</button>
                    </>}
                  </div>
                  {p.status === 'pending' && (
                    <Link to={`/admin/logements/${p._id}?depuis=tableau`} className="ag-sub"
                      style={{ textAlign: 'center', marginTop: 8, textDecoration: 'underline' }}>
                      Voir la fiche complète
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
