import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { propertyAPI } from '../../services/api';
import { useT } from '../../context/LanguageContext';
import { formatNumber } from '../../utils/helpers';
import './raccourcis.css';

/**
 * Bandeau de raccourcis qui défile : « Maisons jusqu'à 200 000 FCFA · 3 ».
 *
 * Chaque raccourci vient du serveur (GET /api/properties/raccourcis), calculé
 * sur les annonces réellement visibles, avec son nombre de résultats : un
 * raccourci ne mène jamais à une page vide. Le bandeau s'arrête au survol et
 * au doigt ; si l'appareil demande moins d'animations, il ne défile pas et
 * se fait glisser à la main.
 */
const PLURIEL = {
  maison: 'Maisons', appartement: 'Appartements', studio: 'Studios', chambre: 'Chambres',
  villa: 'Villas', bureau: 'Bureaux', terrain: 'Terrains',
};

const lien = (r) => {
  const p = new URLSearchParams();
  for (const k of ['type', 'city', 'neighborhood', 'maxPrice', 'bedrooms']) if (r[k]) p.set(k, r[k]);
  if (r.furnished) p.set('furnished', 'true');
  return `/rechercher?${p.toString()}`;
};

const libelle = (r, t) => {
  const prix = r.maxPrice && formatNumber(r.maxPrice);
  if (r.type && r.maxPrice) return t("{type} jusqu'à {prix} FCFA", { type: t(PLURIEL[r.type] || r.type), prix });
  if (r.type && r.city) return t('{type} à {ville}', { type: t(PLURIEL[r.type] || r.type), ville: r.city });
  if (r.neighborhood) return t('Logements à {quartier}', { quartier: r.neighborhood });
  if (r.furnished && r.city) return t('Meublés à {ville}', { ville: r.city });
  if (r.bedrooms) return t('{n} chambres et plus', { n: r.bedrooms });
  if (r.maxPrice) return t("Logements jusqu'à {prix} FCFA", { prix });
  return null;
};

export default function RaccourcisDefilants({ secours = [] }) {
  const t = useT();
  const [raccourcis, setRaccourcis] = useState(null);

  useEffect(() => {
    propertyAPI.getRaccourcis()
      .then(({ data }) => setRaccourcis(data.raccourcis || []))
      .catch(() => setRaccourcis([]));
  }, []);

  const items = (raccourcis || [])
    .map(r => ({ to: lien(r), label: libelle(r, t), n: r.n }))
    .filter(r => r.label);

  // Pas encore de raccourci calculé : les liens simples d'avant (villes, meublé…)
  const liste = items.length ? items : secours;
  if (!liste.length) return null;

  /* Pour un défilement sans à-coup, la bande contient deux moitiés
     identiques ; avec peu de raccourcis, chaque moitié les répète pour
     couvrir la largeur de l'écran. */
  const repetitions = Math.max(1, Math.ceil(8 / liste.length));
  const moitie = Array.from({ length: repetitions }, () => liste).flat();
  const duree = Math.max(24, moitie.length * 4);

  const puce = (r, i, cache) => (
    <Link key={`${cache ? 'b' : 'a'}${i}`} to={r.to} className="rcc-puce"
      {...(cache || i >= liste.length ? { 'aria-hidden': true, tabIndex: -1 } : {})}>
      <span>{r.label}</span>
      {r.n !== undefined && <b>{formatNumber(r.n)}</b>}
    </Link>
  );

  return (
    <nav className="rcc" aria-label={t('Raccourcis de recherche')}>
      <div className="rcc-piste" style={{ '--rcc-duree': `${duree}s` }}>
        {moitie.map((r, i) => puce(r, i, false))}
        {moitie.map((r, i) => puce(r, i, true))}
      </div>
    </nav>
  );
}
