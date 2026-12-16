import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, X, Plus } from 'lucide-react';
import { authAPI } from '../../services/api';
import { dashboardPath } from '../../utils/helpers';
import { useAuth } from '../../context/AuthContext';
import { useAuthModal } from '../../context/AuthModalContext';
import { useT } from '../../context/LanguageContext';
import toast from 'react-hot-toast';
import PasswordRules from './PasswordRules';
import { problemeMotDePasse } from '../../utils/password';
import './auth-neu.css';

/**
 * Fenêtre de connexion et d'inscription, style « relief doux » aux couleurs
 * JIGISO.
 *
 * Le cadenas s'ouvre quand le formulaire est complet, puis laisse place à
 * une coche quand le serveur accepte. Le bouton « timide » s'écarte de la
 * souris tant qu'il manque quelque chose — à la souris seulement : au
 * clavier et au doigt, il reste en place et le message dit ce qui manque.
 */
const EMAIL_OK = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/* Inscription « à la malienne », comme Orange Money, Wave ou WhatsApp :
   le numéro de téléphone suffit, l'email est facultatif. Le +223 est déjà
   écrit, on tape seulement les 8 chiffres, regroupés par deux. */
const chiffres = v => String(v).replace(/\D/g, '');
const formaterNumero = v => chiffres(v).slice(0, 8).replace(/(\d{2})(?=\d)/g, '$1 ');
const NUMERO_OK = v => chiffres(v).length === 8;
/* Connexion : un numéro (8 chiffres, avec ou sans +223) ou un email */
const IDENTIFIANT_OK = v => v.includes('@') ? EMAIL_OK(v) : chiffres(v).length >= 8;

/* Le bouton ne fuit que sur un appareil à souris, et jamais si l'utilisateur
   a demandé moins d'animations. */
const peutFuir = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function AuthModal() {
  const { open, tab, role: initialRole, onSuccess, closeAuth, setTab } = useAuthModal();
  const { login } = useAuth();
  const navigate = useNavigate();
  const t = useT();

  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState({ text: '', kind: '' });
  const [side, setSide] = useState(0);
  const [form, setForm] = useState({ name: '', phone: '', email: '', identifiant: '', password: '', role: 'tenant' });
  const [avecEmail, setAvecEmail] = useState(false);
  const firstFieldRef = useRef(null);
  const dialogRef = useRef(null);
  const zoneRef = useRef(null);
  const btnRef = useRef(null);

  const isRegister = tab === 'register';

  /* À l'ouverture : rôle demandé, mot de passe vidé, focus sur le premier champ */
  useEffect(() => {
    if (!open) return;
    setForm(f => ({ ...f, role: initialRole || 'tenant', password: '' }));
    setVerified(false); setMsg({ text: '', kind: '' }); setSide(0);
    const id = setTimeout(() => firstFieldRef.current?.focus(), 80);
    return () => clearTimeout(id);
  }, [open, tab, initialRole]);

  /* Échap ferme, Tab reste dans la fenêtre, la page derrière ne défile plus */
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeAuth();
      if (e.key !== 'Tab') return;
      const focusables = dialogRef.current?.querySelectorAll('button, input, select, textarea, a[href]');
      if (!focusables?.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, closeAuth]);

  if (!open) return null;

  /* Ce qui manque encore, dans l'ordre du formulaire */
  const manque = () => {
    if (isRegister) {
      if (!form.name.trim()) return t('Indiquez votre nom');
      if (!NUMERO_OK(form.phone)) return t('Indiquez votre numéro (8 chiffres)');
      if (!form.password) return t('Choisissez un mot de passe');
      if (problemeMotDePasse(form.password)) return t(problemeMotDePasse(form.password));
      if (avecEmail && form.email.trim() && !EMAIL_OK(form.email)) return t('Cet email ne semble pas valide');
      return null;
    }
    if (!IDENTIFIANT_OK(form.identifiant)) return t('Indiquez votre numéro ou votre email');
    if (!form.password) return t('Indiquez votre mot de passe');
    return null;
  };
  const valide = manque() === null;

  const set = (k) => (e) => {
    const v = k === 'phone' ? formaterNumero(e.target.value) : e.target.value;
    setForm(p => ({ ...p, [k]: v }));
    if (msg.kind === 'err') setMsg({ text: '', kind: '' });
  };

  const fuir = () => {
    if (valide || !peutFuir() || !zoneRef.current || !btnRef.current) return;
    const max = zoneRef.current.clientWidth - btnRef.current.offsetWidth;
    setSide(s => (s === 0 ? max : 0));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || verified) return;
    const probleme = manque();
    if (probleme) { setMsg({ text: probleme, kind: 'err' }); return; }

    setLoading(true);
    try {
      const { data } = isRegister
        ? await authAPI.register({
            name: form.name, phone: `+223${chiffres(form.phone)}`,
            email: avecEmail ? form.email.trim() : '',
            password: form.password, role: form.role,
          })
        : await authAPI.login({ identifiant: form.identifiant.trim(), password: form.password });

      setVerified(true);
      setMsg({ text: t(isRegister ? '✓ Compte créé' : '✓ Accès vérifié'), kind: 'ok' });
      // Le temps de voir la coche, puis chacun repart vers son espace.
      setTimeout(() => {
        login(data.token, data.user);
        toast.success(isRegister
          ? t('Bienvenue, {prenom} !', { prenom: data.user.name.split(' ')[0] })
          : t('Content de vous revoir !'));
        closeAuth();
        onSuccess?.(data.user);
        navigate(dashboardPath(data.user));
      }, 900);
    } catch (err) {
      setMsg({ text: err.response?.data?.message || t('Identifiants incorrects'), kind: 'err' });
      setForm(p => ({ ...p, password: '' }));
    } finally {
      setLoading(false);
    }
  };

  const libelleBouton = verified
    ? t(isRegister ? 'Compte créé' : 'Connecté')
    : loading
      ? t('Vérification…')
      : t(isRegister ? 'Créer mon compte' : 'Se connecter');

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm"
      onClick={closeAuth} role="presentation">
      <div ref={dialogRef} role="dialog" aria-modal="true"
        aria-label={t(isRegister ? 'Créer un compte' : 'Se connecter')}
        onClick={(e) => e.stopPropagation()}
        className={`neu animate-fade-in-up ${verified ? 'verified' : ''}`}>

        <button type="button" className="neu-close" onClick={closeAuth} aria-label={t('Fermer')}>
          <X size={17} />
        </button>

        {/* ══ Cadenas ══ */}
        <section className="neu-visual" aria-hidden="true">
          <div className="neu-brand">JIGISO</div>
          <span className="neu-ring r1" /><span className="neu-ring r2" /><span className="neu-ring r3" />
          <div className={`neu-lock ${valide ? 'ready open' : ''}`}>
            <div className="neu-shackle" />
            <div className="neu-body"><div className="neu-keyhole" /><span className="neu-led" /></div>
          </div>
          <div className="neu-badge"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
          <div className="neu-visual-footer">
            <span className="label">{t('ACCÈS SÉCURISÉ')}</span>
            <span className="neu-status"><i />{t('Connexion protégée')}</span>
          </div>
        </section>

        {/* ══ Formulaire ══ */}
        <section>
          <div className="neu-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={!isRegister} className={!isRegister ? 'on' : ''} onClick={() => setTab('login')}>{t('Connexion')}</button>
            <button type="button" role="tab" aria-selected={isRegister} className={isRegister ? 'on' : ''} onClick={() => setTab('register')}>{t('Inscription')}</button>
          </div>

          <p className="neu-eyebrow">{t(isRegister ? 'Nouveau compte' : 'Authentification')}</p>
          <h1>{t(isRegister ? 'Bienvenue chez JIGISO' : 'Content de vous revoir')}</h1>
          <p className="neu-lead">
            {t(isRegister
              ? 'Gratuit. Votre numéro de téléphone suffit, pas besoin d\'email.'
              : 'Retrouvez vos favoris, vos messages et vos demandes de location.')}
          </p>

          <form onSubmit={handleSubmit} className="neu-form" noValidate>
            {isRegister && (
              <>
                <div className="neu-roles" role="group" aria-label={t('Je suis')}>
                  <button type="button" aria-pressed={form.role === 'tenant'} className={form.role === 'tenant' ? 'on' : ''}
                    onClick={() => setForm(p => ({ ...p, role: 'tenant' }))}>{t('Je cherche à louer')}</button>
                  <button type="button" aria-pressed={form.role === 'owner'} className={form.role === 'owner' ? 'on' : ''}
                    onClick={() => setForm(p => ({ ...p, role: 'owner' }))}>{t('Je mets en location')}</button>
                </div>
                <input ref={firstFieldRef} className="neu-field" placeholder={t('Votre nom')} aria-label={t('Votre nom')}
                  autoComplete="name" value={form.name} onChange={set('name')} />
                <div className="neu-tel">
                  <span className="neu-tel-pays" aria-hidden="true">🇲🇱 +223</span>
                  <input type="tel" inputMode="numeric" className="neu-field" placeholder="70 00 00 00"
                    aria-label={t('Numéro de téléphone (8 chiffres)')} autoComplete="tel-national"
                    value={form.phone} onChange={set('phone')} />
                </div>
              </>
            )}

            {!isRegister && (
              <input type="text" className="neu-field" placeholder={t('Numéro de téléphone ou email')}
                aria-label={t('Numéro de téléphone ou email')} autoComplete="username" autoCapitalize="none"
                ref={firstFieldRef} value={form.identifiant} onChange={set('identifiant')} />
            )}

            <div className="neu-pass">
              <input type={showPassword ? 'text' : 'password'} className="neu-field" placeholder={t('Mot de passe')}
                aria-label={t('Mot de passe')} autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={form.password} onChange={set('password')} />
              <button type="button" className="neu-eye" onClick={() => setShowPassword(s => !s)}
                aria-label={t(showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe')}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {isRegister && <PasswordRules password={form.password} className="neu-rules" />}

            {isRegister && (avecEmail ? (
              <input type="email" className="neu-field" placeholder={t('Email (facultatif)')} aria-label={t('Email (facultatif)')}
                autoComplete="email" autoFocus value={form.email} onChange={set('email')} />
            ) : (
              <button type="button" className="neu-ajout" onClick={() => setAvecEmail(true)}>
                <Plus size={14} /> {t('Ajouter un email (facultatif)')}
              </button>
            ))}

            <div className="neu-btn-zone" ref={zoneRef}>
              <button ref={btnRef} type="submit" disabled={loading}
                className={`neu-btn ${valide ? 'ready' : 'shy'}`}
                style={{ transform: `translateX(${valide ? 0 : side}px)` }}
                onMouseEnter={fuir}>
                {libelleBouton}
              </button>
            </div>

            <div className="neu-row">
              <span className={`neu-msg ${msg.kind}`} role="status" aria-live="polite">
                {msg.text || t('Mot de passe jamais stocké en clair')}
              </span>
              {!isRegister && (
                <button type="button"
                  onClick={() => toast(t('Écrivez à goitaaboubacar6@gmail.com pour réinitialiser votre mot de passe.'))}>
                  {t('Mot de passe oublié ?')}
                </button>
              )}
            </div>

            {isRegister && (
              <p className="neu-legal">
                {t('En créant un compte, vous acceptez les')}{' '}
                <a href="/cgu" target="_blank" rel="noreferrer">{t('CGU')}</a>{' '}{t('et la')}{' '}
                <a href="/confidentialite" target="_blank" rel="noreferrer">{t('politique de confidentialité')}</a>.
              </p>
            )}

            <p className="neu-switch">
              {t(isRegister ? 'Déjà inscrit ?' : 'Pas encore de compte ?')}{' '}
              <button type="button" onClick={() => setTab(isRegister ? 'login' : 'register')}>
                {t(isRegister ? 'Se connecter' : 'Créer un compte')}
              </button>
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
