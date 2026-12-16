/* ── Règle du mot de passe ──────────────────────────────────────
   La même que sur le serveur (backend/utils/security.js) : le formulaire
   prévient avant l'envoi, le serveur reste le seul juge. */

export const LONGUEUR_MIN = 10;

export const REGLES = [
  { cle: 'longueur', texte: `${LONGUEUR_MIN} caractères minimum`, ok: (p) => [...p].length >= LONGUEUR_MIN },
  { cle: 'majuscule', texte: 'Une majuscule', ok: (p) => /\p{Lu}/u.test(p) },
  { cle: 'minuscule', texte: 'Une minuscule', ok: (p) => /\p{Ll}/u.test(p) },
  { cle: 'chiffre', texte: 'Un chiffre', ok: (p) => /[0-9]/.test(p) },
  { cle: 'symbole', texte: 'Un symbole (@ # ! $ …)', ok: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
];

const COURANTS = ['password', 'motdepasse', '12345678', 'azerty', 'qwerty', 'jigiso'];
export const motCourant = (p) => COURANTS.some((m) => p.toLowerCase().includes(m));

/** Première règle non respectée (texte à traduire), ou null si tout va bien. */
export function problemeMotDePasse(p = '') {
  const regle = REGLES.find((r) => !r.ok(p));
  if (regle) return `Mot de passe : ${regle.texte.toLowerCase()}`;
  if (motCourant(p)) return 'Mot de passe : évitez les mots courants';
  return null;
}
