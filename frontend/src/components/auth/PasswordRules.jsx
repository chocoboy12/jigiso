import { Check } from 'lucide-react';
import { REGLES } from '../../utils/password';
import { useT } from '../../context/LanguageContext';

/* Liste des règles du mot de passe, cochées au fur et à mesure de la saisie. */
export default function PasswordRules({ password = '', className = '' }) {
  const t = useT();
  return (
    <ul className={`grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] leading-snug ${className}`}
      aria-label={t('Règles du mot de passe')}>
      {REGLES.map((r) => {
        const ok = r.ok(password);
        return (
          <li key={r.cle} className={`flex items-center gap-1.5 transition-colors ${ok ? 'text-leaf font-semibold' : 'text-clay-500'}`}>
            <span className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border transition-all
              ${ok ? 'bg-leaf border-leaf text-white scale-110' : 'border-clay-300'}`}>
              {ok && <Check size={9} strokeWidth={3.5} />}
            </span>
            <span>{t(r.texte)}</span>
            <span className="sr-only">{ok ? t('respecté') : t('manquant')}</span>
          </li>
        );
      })}
    </ul>
  );
}
