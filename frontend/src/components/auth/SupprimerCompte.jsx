import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Trash2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { userAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useT } from '../../context/LanguageContext';

/**
 * « Supprimer mon compte » — en bas de la page Profil.
 *
 * Deux temps pour éviter l'accident : le bouton ouvre une confirmation qui
 * dit exactement ce qui sera effacé, puis le mot de passe est redemandé.
 * Le serveur efface tout (services/suppressionCompte.js).
 */
export default function SupprimerCompte() {
  const { user, oublierSession } = useAuth();
  const navigate = useNavigate();
  const t = useT();
  const [ouvert, setOuvert] = useState(false);
  const [password, setPassword] = useState('');
  const [enCours, setEnCours] = useState(false);

  // Un administrateur ne supprime pas son compte d'ici
  if (!user || user.role === 'admin') return null;

  const supprimer = async (e) => {
    e.preventDefault();
    if (!password) return toast.error(t('Entrez votre mot de passe pour confirmer.'));
    setEnCours(true);
    try {
      await userAPI.deleteMe(password);
      oublierSession();
      toast.success(t('Votre compte a été supprimé.'));
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || t('Suppression impossible pour le moment. Réessayez.'));
      setPassword('');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="card p-6 mt-6 border border-terracotta/30">
      <h2 className="font-display font-bold text-lg text-gray-800 mb-2 flex items-center gap-2">
        <Trash2 size={18} className="text-terracotta" /> {t('Supprimer mon compte')}
      </h2>

      {!ouvert ? (
        <>
          <p className="text-sm text-clay-500 mb-4">
            {t('Vous pouvez supprimer votre compte à tout moment. Cette action est définitive.')}
          </p>
          <button type="button" onClick={() => setOuvert(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-terracotta text-terracotta font-semibold text-sm hover:bg-terracotta hover:text-white transition-colors">
            <Trash2 size={16} /> {t('Supprimer mon compte')}
          </button>
        </>
      ) : (
        <form onSubmit={supprimer} className="space-y-4">
          <div className="flex gap-3 p-4 rounded-xl bg-terracotta/10 text-[14px] text-ink">
            <AlertTriangle size={18} className="text-terracotta flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{t('Tout sera effacé définitivement :')}</p>
              <ul className="list-disc pl-5 mt-1.5 space-y-0.5 text-clay-600">
                <li>{t('votre profil et votre photo')}</li>
                {user.role === 'owner' && <li>{t('vos annonces, leurs photos et vos pièces d\'identité')}</li>}
                <li>{t('vos messages, demandes, visites, avis, favoris et alertes')}</li>
              </ul>
              <p className="mt-2 text-clay-500">
                {t('Rien ne pourra être récupéré.')}{' '}
                <Link to="/confidentialite" className="underline underline-offset-2">{t('En savoir plus')}</Link>
              </p>
            </div>
          </div>
          <div>
            <label className="label">{t('Votre mot de passe, pour confirmer')}</label>
            <input type="password" className="input-field" autoComplete="current-password" value={password}
              onChange={e => setPassword(e.target.value)} autoFocus />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={enCours}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-terracotta text-white font-semibold text-sm hover:bg-clayred transition-colors disabled:opacity-60">
              {enCours
                ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Trash2 size={16} />}
              {t('Supprimer définitivement')}
            </button>
            <button type="button" onClick={() => { setOuvert(false); setPassword(''); }}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-clay-600 hover:bg-cream">
              {t('Annuler')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
