import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Home, FileCheck2, FilePlus2, UserPlus, Building2, Users, Eye, ShieldCheck,
  Star, MessageSquare, Flag, KeyRound, ChevronDown, ChevronUp, Globe,
} from 'lucide-react';
import { Stat, Seg, Bars, Donut } from '../../components/admin/Glass';
import { libelleSemaine } from '../../components/charts/theme';
import { useAuth } from '../../context/AuthContext';
import { adminAPI } from '../../services/api';
import { formatNumber, PROPERTY_TYPES } from '../../utils/helpers';

const UNITES = { visites: 'visite(s) du site', annonces: 'annonce(s) déposée(s)', comptes: 'compte(s) créé(s)' };

/**
 * Tableau de bord de l'administration.
 *
 * Tous les chiffres viennent d'agrégations sur la base : rien n'est estimé.
 * Les semaines sans activité valent zéro, et une évolution n'est affichée
 * que si la semaine précédente permet de la calculer.
 */
/* Teintes de la charte JIGISO : ocre, vert feuille, terre cuite, bleu fleuve, encre douce… */
const TEINTES = ['#C98A1E', '#1E6B3C', '#B4532A', '#2B5F7A', '#8A5E10', '#4A4636', '#A5622C'];

/* Évolution en % entre deux semaines ; null si elle n'a pas de sens */
const evolution = (maintenant, avant) =>
  avant > 0 ? Math.round(((maintenant - avant) / avant) * 100) : null;

export default function AdminAnalyticsPage() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [signalements, setSignalements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [serie, setSerie] = useState('visites');
  const [semaines, setSemaines] = useState(12);
  const [tableau, setTableau] = useState(false);

  useEffect(() => {
    Promise.all([
      adminAPI.getAnalytics(),
      adminAPI.getStats().catch(() => null),
    ])
      .then(([a, s]) => { setD(a.data); setSignalements(s?.data.stats.reports.pending || 0); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const barres = useMemo(() => {
    if (!d) return [];
    return d.activite.slice(-semaines).map(s => ({
      x: libelleSemaine(s.semaine),
      v: s[serie],
      tip: `Semaine du ${libelleSemaine(s.semaine)} : ${s[serie]} ${UNITES[serie]}`,
    }));
  }, [d, serie, semaines]);

  if (loading) {
    return (
      <div className="ag-grid ag-g-4">
        {[...Array(8)].map((_, i) => <div key={i} className="ag-glass" style={{ height: 128, opacity: .6 }} />)}
      </div>
    );
  }
  if (!d) return <div className="ag-glass ag-empty">Chiffres indisponibles : l'API ne répond pas.</div>;

  const k = d.kpis;
  const act = d.activite;
  const cette = act[act.length - 1] || { annonces: 0, comptes: 0 };
  const avant = act[act.length - 2] || { annonces: 0, comptes: 0 };
  const aTraiter = k.enAttente + k.kycEnAttente + signalements;
  const totalBarres = barres.reduce((a, b) => a + b.v, 0);

  const catalogue = [
    { nom: 'Publiées', valeur: d.moderation.publiees, couleur: '#1E6B3C' },
    { nom: 'En attente', valeur: d.moderation.enAttente, couleur: '#C98A1E' },
    { nom: 'Refusées', valeur: d.moderation.refusees, couleur: '#B4532A' },
    { nom: 'Louées', valeur: d.moderation.loues, couleur: '#2B5F7A' },
  ];
  const totalCatalogue = catalogue.reduce((a, p) => a + p.valeur, 0);

  const villes = d.parVille.map(v => ({
    x: v.ville, v: v.annonces,
    tip: `${v.ville} : ${v.annonces} annonce(s)${v.prixMoyen ? ` · ${formatNumber(v.prixMoyen)} FCFA en moyenne` : ''}`,
  }));
  const types = d.parType.map((t, i) => ({
    nom: PROPERTY_TYPES.find(p => p.value === t.type)?.label || t.type,
    valeur: t.annonces, couleur: TEINTES[i % TEINTES.length],
  }));

  const prenom = (user?.name || '').split(' ')[0];
  const heure = new Date().getHours();
  const salut = heure < 18 ? 'Bonjour' : 'Bonsoir';
  const date = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return (
    <>
      <div className="ag-head">
        <div>
          <h1>{salut}{prenom ? `, ${prenom}` : ''}</h1>
          <p style={{ textTransform: 'none' }}>
            {date.charAt(0).toUpperCase() + date.slice(1)} · {aTraiter > 0
              ? `${aTraiter} élément${aTraiter > 1 ? 's' : ''} à traiter`
              : 'rien en attente'}
          </p>
        </div>
        <div className="actions">
          <Link to="/admin/verifications" className="ag-btn ghost"><ShieldCheck size={15} />Identités</Link>
          <Link to="/admin" className="ag-btn dark"><FileCheck2 size={15} />Ouvrir la modération</Link>
        </div>
      </div>

      {/* ── Activité + catalogue ── */}
      <div className="ag-grid ag-g-main">
        <section className="ag-glass ag-card">
          <div className="ag-card-head">
            <div>
              <h3>Activité par semaine</h3>
              <div className="ag-sub">
                {totalBarres} {UNITES[serie]} sur les {semaines} dernières semaines
              </div>
            </div>
            <div className="right">
              <Seg label="Série" value={serie} onChange={setSerie}
                options={[['visites', 'Visites'], ['annonces', 'Annonces'], ['comptes', 'Comptes']]} />
              <Seg label="Période" value={semaines} onChange={setSemaines}
                options={[[4, '4 sem.'], [8, '8 sem.'], [12, '12 sem.']]} />
            </div>
          </div>
          {totalBarres === 0
            ? <div className="ag-empty">Aucune activité sur la période. Le graphique apparaîtra dès la première.</div>
            : <Bars data={barres} />}
        </section>

        <section className="ag-glass ag-card">
          <h3>État du catalogue</h3>
          <div className="ag-sub">Toutes les annonces, par statut. Cliquez un statut pour le mettre en avant.</div>
          {totalCatalogue === 0
            ? <div className="ag-empty">Aucune annonce en base.</div>
            : <Donut parts={catalogue} center={<><b>{formatNumber(totalCatalogue)}</b><small>annonces</small></>} />}
        </section>
      </div>

      {/* ── Chiffres ── */}
      <div className="ag-grid ag-g-4" style={{ marginTop: 16 }}>
        <Stat icon={Home} value={k.annonces} label="Annonces publiées" hint="visibles sur le site" />
        <Stat icon={FileCheck2} value={k.enAttente} label="En attente de validation" hint={k.enAttente ? 'dans la file de modération' : 'file vide'} />
        <Stat icon={FilePlus2} value={cette.annonces} label="Déposées cette semaine"
          hint={`${avant.annonces} la semaine dernière`} chip={evolution(cette.annonces, avant.annonces)} />
        <Stat icon={UserPlus} value={cette.comptes} label="Comptes créés cette semaine"
          hint={`${avant.comptes} la semaine dernière`} chip={evolution(cette.comptes, avant.comptes)} />
        <Stat icon={Building2} value={k.proprietaires} label="Propriétaires" hint="comptes propriétaires" />
        <Stat icon={Users} value={k.locataires} label="Locataires" hint="comptes locataires" />
        <Stat icon={Globe} value={k.visitesSite ?? 0} label="Visites du site"
          hint={`${k.visitesAujourdhui ?? 0} aujourd'hui · chaque visite compte`} />
        <Stat icon={Eye} value={k.vues} label="Vues des annonces" hint="toutes annonces confondues" />
        <Stat icon={KeyRound} value={k.loues} label="Logements loués" hint="marqués loués par leur propriétaire" />
        <Stat icon={ShieldCheck} value={k.kycEnAttente} label="Identités à vérifier" hint={k.kycEnAttente ? 'dossiers en attente' : 'aucun en attente'} />
        <Stat icon={Flag} value={signalements} label="Signalements ouverts" hint={signalements ? 'à examiner' : 'aucun en attente'} />
        <Stat icon={Star} value={k.avis} label="Avis locataires" hint={k.noteMoyenne ? `note moyenne ${k.noteMoyenne}/5` : 'aucun avis'} />
        <Stat icon={MessageSquare} value={k.retours} label="Retours sur le site" hint={k.satisfaction ? `satisfaction ${k.satisfaction}/5` : 'aucun retour'} />
      </div>

      {/* ── Répartitions ── */}
      <div className="ag-grid ag-g-2" style={{ marginTop: 16 }}>
        <section className="ag-glass ag-card">
          <h3>Annonces par ville</h3>
          <div className="ag-sub">Survolez une barre pour le prix moyen.</div>
          {villes.length < 2
            ? <div className="ag-empty">{villes.length === 1
                ? `Une seule ville couverte : ${villes[0].x}, ${villes[0].v} annonce(s). Un graphique n'apprendrait rien de plus.`
                : 'Aucune annonce publiée.'}</div>
            : <Bars data={villes} />}
        </section>
        <section className="ag-glass ag-card">
          <h3>Annonces par type</h3>
          <div className="ag-sub">Annonces publiées.</div>
          {types.length < 2
            ? <div className="ag-empty">{types.length === 1 ? `Un seul type publié : ${types[0].nom}.` : 'Aucune annonce publiée.'}</div>
            : <Donut parts={types} center={<><b>{types.reduce((a, t) => a + t.valeur, 0)}</b><small>publiées</small></>} />}
        </section>
      </div>

      {/* ── Les chiffres en tableau, lisibles sans dépendre des couleurs ── */}
      <div style={{ marginTop: 16 }}>
        <button onClick={() => setTableau(t => !t)} className="ag-btn ghost">
          {tableau ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          {tableau ? 'Masquer le tableau' : 'Afficher les chiffres en tableau'}
        </button>
        {tableau && (
          <div className="ag-glass ag-card" style={{ marginTop: 12, overflowX: 'auto' }}>
            <table className="ag-table">
              <caption className="sr-only">Activité hebdomadaire</caption>
              <thead><tr><th scope="col">Semaine du</th><th scope="col">Annonces déposées</th><th scope="col">Comptes créés</th></tr></thead>
              <tbody>
                {act.map(s => (
                  <tr key={s.semaine}><td>{libelleSemaine(s.semaine)}</td><td>{s.annonces}</td><td>{s.comptes}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="on-bg" style={{ fontSize: 12.5, marginTop: 16 }}>
        Chiffres calculés en direct sur la base, du {d.periode.depuis} à aujourd'hui.
      </p>
    </>
  );
}
