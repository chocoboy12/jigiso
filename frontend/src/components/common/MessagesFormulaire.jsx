import { useEffect } from 'react';
import { useT } from '../../context/LanguageContext';

/**
 * Bulles de validation des formulaires dans la langue du site.
 *
 * Sans cela, le navigateur les écrit dans SA langue : sur un téléphone
 * réglé en anglais, un champ obligatoire vide affichait « Please fill out
 * this field » même sur le site en français. Un seul écouteur couvre tous
 * les formulaires du site.
 */
export default function MessagesFormulaire() {
  const t = useT();
  useEffect(() => {
    const message = (el) => {
      const v = el.validity;
      if (v.valueMissing) return el.type === 'checkbox' ? t('Cochez cette case pour continuer.')
        : el.type === 'file' ? t('Choisissez un fichier.') : t('Remplissez ce champ.');
      if (v.typeMismatch) return el.type === 'email' ? t('Indiquez une adresse e-mail valide.') : t('Format invalide.');
      if (v.tooShort) return t('Trop court : {n} caractères minimum.', { n: el.minLength });
      if (v.tooLong) return t('Trop long : {n} caractères maximum.', { n: el.maxLength });
      if (v.rangeUnderflow) return t('Valeur minimale : {n}.', { n: el.min });
      if (v.rangeOverflow) return t('Valeur maximale : {n}.', { n: el.max });
      if (v.stepMismatch || v.badInput) return t('Valeur invalide.');
      if (v.patternMismatch) return el.title || t('Format invalide.');
      return '';
    };
    const surInvalide = (e) => {
      const el = e.target;
      if (!el?.setCustomValidity) return;
      el.setCustomValidity('');                 // repart de l'état réel du champ
      if (!el.validity.valid) el.setCustomValidity(message(el));
    };
    // Dès qu'on corrige, on efface le message, sinon le champ resterait « invalide »
    const surSaisie = (e) => e.target?.setCustomValidity?.('');
    document.addEventListener('invalid', surInvalide, true);
    document.addEventListener('input', surSaisie, true);
    document.addEventListener('change', surSaisie, true);
    return () => {
      document.removeEventListener('invalid', surInvalide, true);
      document.removeEventListener('input', surSaisie, true);
      document.removeEventListener('change', surSaisie, true);
    };
  }, [t]);
  return null;
}
