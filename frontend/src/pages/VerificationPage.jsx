import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/common/Icon';
import { ConsoleHeader } from '../components/layout/ConsoleHeader';
import { verificationAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import SelfieCamera from '../components/owner/SelfieCamera';
import { mesurerPhoto, remarquesQualite } from '../utils/photoQuality';
import { detecterSurPhoto } from '../utils/visage';

const DOCS = [
  { key: 'id_front', label: "Pièce d'identité — recto", hint: "CNI, passeport ou carte consulaire" },
  { key: 'id_back',  label: "Pièce d'identité — verso", hint: 'Non nécessaire pour un passeport' },
  { key: 'selfie',   label: 'Photo de vous avec la pièce', hint: 'Prise avec la caméra, en quelques secondes' },
];

/**
 * Contrôle d'une pièce choisie par la personne : qualité de l'image et
 * visage de la photo d'identité. Rien n'est bloqué : on prévient, et le
 * résultat accompagne le dossier pour l'admin.
 */
async function analyserPiece(file) {
  if (!file?.type?.startsWith('image/')) return { pdf: true };
  const [mesures, visages] = await Promise.all([mesurerPhoto(file), detecterSurPhoto(file)]);
  if (!mesures) return null;
  return {
    ...mesures,
    visages: visages ? visages.length : null,   // null : détection indisponible
    remarques: remarquesQualite(mesures),
  };
}

/** Ligne de résultat sous une pièce */
function ResultatPiece({ kind, a }) {
  if (!a) return null;
  if (a.analyse) return <p className="text-clay-400 text-[12px] mt-2">Analyse…</p>;
  if (a.pdf) return <p className="text-clay-400 text-[12px] mt-2">PDF : contrôlé par notre équipe</p>;
  const lignes = [];
  if (kind === 'selfie') {
    if (a.methode === 'camera') lignes.push({ ok: true, t: 'Présence vérifiée par la caméra' });
    else if (a.visages === 0) lignes.push({ ok: false, t: 'Aucun visage détecté sur cette photo' });
    else if (a.visages > 0) lignes.push({ ok: true, t: 'Visage détecté' });
  } else if (kind === 'id_front' && a.visages !== null && a.visages !== undefined) {
    lignes.push(a.visages > 0
      ? { ok: true, t: 'Photo d’identité repérée' }
      : { ok: false, t: 'Photo d’identité non repérée : la pièce est-elle entière et lisible ?' });
  }
  (a.remarques || []).forEach(t => lignes.push({ ok: false, t }));
  if (!lignes.length) lignes.push({ ok: true, t: 'Image nette et lisible' });
  return (
    <ul className="mt-2 space-y-1 text-left">
      {lignes.map(l => (
        <li key={l.t} className={`flex gap-1.5 text-[12px] leading-snug ${l.ok ? 'text-leaf' : 'text-gold-deep'}`}>
          <Icon name={l.ok ? 'check' : 'exclamation'} size={11} className="mt-[3px] shrink-0" />
          <span>{l.t}</span>
        </li>
      ))}
    </ul>
  );
}

/* Pastille d'état d'une étape */
function StepBadge({ state }) {
  const map = {
    done:     { label: 'Vérifié',    cls: 'bg-leaf/15 text-leaf' },
    pending:  { label: 'En examen',  cls: 'bg-gold/15 text-gold-deep' },
    rejected: { label: 'Refusé',     cls: 'bg-terracotta/15 text-terracotta' },
    todo:     { label: 'À faire',    cls: 'bg-ink/[.07] text-clay-500' },
  };
  const s = map[state] || map.todo;
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}

function Step({ n, title, desc, state, children }) {
  const done = state === 'done';
  return (
    <section className={`card p-7 ${done ? 'opacity-75' : ''}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0
            font-display font-extrabold text-[15px]
            ${done ? 'bg-leaf text-cream' : 'bg-ink text-cream'}`}>
            {done ? <Icon name="check" size={14} /> : n}
          </span>
          <div>
            <h2 className="font-display font-bold text-ink text-[18px]">{title}</h2>
            <p className="text-clay-500 text-[13.5px] mt-1 max-w-[52ch]">{desc}</p>
          </div>
        </div>
        <StepBadge state={state} />
      </div>
      {!done && children && <div className="mt-6 pl-0 sm:pl-13">{children}</div>}
    </section>
  );
}

export default function VerificationPage() {
  const { user, updateUser } = useAuth();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const [files, setFiles] = useState({});
  const [analyses, setAnalyses] = useState({});
  const [camera, setCamera] = useState(false);
  const importSelfie = useRef(null);

  const choisir = async (key, file) => {
    if (!file) return;
    setFiles(f => ({ ...f, [key]: file }));
    setAnalyses(a => ({ ...a, [key]: { analyse: true } }));
    const resultat = await analyserPiece(file).catch(() => null);
    setAnalyses(a => ({
      ...a,
      [key]: resultat && key === 'selfie' && !resultat.pdf ? { ...resultat, methode: 'import', presence: false } : resultat,
    }));
  };

  // Stable : la caméra redémarrerait si la fonction changeait à chaque rendu
  const selfiePris = useCallback((file, analyse) => {
    setCamera(false);
    setFiles(f => ({ ...f, selfie: file }));
    setAnalyses(a => ({ ...a, selfie: analyse }));
    toast.success('Selfie pris');
  }, []);

  const load = () =>
    verificationAPI.getStatus()
      .then(({ data }) => setStatus(data.status))
      .catch(() => toast.error('Statut indisponible'))
      .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const sendEmail = async () => {
    setBusy('email');
    try {
      const { data } = await verificationAPI.sendEmail();
      toast.success(data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Envoi impossible');
    } finally { setBusy(''); }
  };

  const submitIdentity = async (e) => {
    e.preventDefault();
    if (!files.id_front) return toast.error("Le recto de la pièce d'identité est obligatoire");
    setBusy('kyc');
    try {
      const data = new FormData();
      Object.entries(files).forEach(([k, f]) => f && data.append(k, f));
      // Résultat des contrôles faits sur l'appareil, pour l'admin
      const resume = {};
      for (const [k, a] of Object.entries(analyses)) {
        if (!files[k] || !a || a.analyse || a.pdf) continue;
        const { remarques, ...mesures } = a;
        resume[k] = mesures;
      }
      if (Object.keys(resume).length) data.append('analyse', JSON.stringify(resume));
      const { data: res } = await verificationAPI.submitIdentity(data);
      toast.success(res.message);
      setFiles({});
      setAnalyses({});
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Envoi impossible');
    } finally { setBusy(''); }
  };

  if (loading) {
    return (
      <div className="px-6 sm:px-9 py-9 space-y-4">
        <div className="skeleton h-10 w-72 rounded" />
        {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-40 rounded-card" />)}
      </div>
    );
  }

  const identityState = {
    approved: 'done', pending: 'pending', rejected: 'rejected', none: 'todo',
  }[status?.identity] || 'todo';

  const allDone = status?.isOwnerVerified;

  return (
    <div className="px-6 sm:px-9 py-9 max-w-[880px]">
      <ConsoleHeader
        eyebrow="Espace propriétaire · Vérification"
        title="Vérifier mon compte"
        stats={[
          { label: 'E-mail',   value: status?.emailVerified ? 'Vérifié' : 'À faire' },
          { label: 'Identité', value: { approved: 'Validée', pending: 'En examen', rejected: 'Refusée', none: 'À faire' }[status?.identity] || 'À faire' },
          { label: 'Publication', value: status?.canPublish ? 'Autorisée' : 'Bloquée',
            note: status?.canPublish ? 'vous pouvez publier' : 'terminez les étapes' },
        ]}
      />

      {allDone && (
        <div className="relative overflow-hidden rounded-card bg-leaf p-6 mt-6">
          <div className="relative flex items-center gap-4">
            <span className="w-11 h-11 rounded-full bg-cream/20 flex items-center justify-center shrink-0">
              <Icon name="shield-check" size={20} className="text-cream" />
            </span>
            <div>
              <p className="font-display font-bold text-cream text-[17px]">Propriétaire vérifié</p>
              <p className="text-cream/80 text-[13.5px] mt-0.5">
                Le badge apparaît sur vos annonces et vous pouvez publier.
              </p>
            </div>
            <Link to="/publier" className="ml-auto btn-primary shrink-0">Publier une annonce</Link>
          </div>
        </div>
      )}

      <div className="space-y-4 mt-6">

        {/* ── 1. E-mail ── */}
        {user?.email ? (
          <Step n="1" title="Confirmer votre adresse e-mail" state={status?.emailVerified ? 'done' : 'todo'}
            desc={`Nous envoyons un lien à ${user.email}. Il est valable 24 heures.`}>
            <button onClick={sendEmail} disabled={busy === 'email'} className="btn-primary">
              {busy === 'email' ? 'Envoi…' : 'Envoyer le lien de confirmation'}
            </button>
            <p className="text-clay-400 text-[13px] mt-3">
              Pensez à regarder dans les indésirables. Une fois le lien ouvert, revenez ici.
            </p>
          </Step>
        ) : (
          <Step n="1" title="Adresse e-mail (facultatif)" state="todo"
            desc="Vous vous êtes inscrit avec votre numéro. Un e-mail permet de recevoir les confirmations, mais il n'est pas obligatoire.">
            <Link to="/profil" className="btn-secondary">Ajouter un e-mail dans mon profil</Link>
          </Step>
        )}

        {/* ── 2. Identité ── */}
        <Step n="2" title="Vérifier votre identité" state={identityState}
          desc="Nos équipes contrôlent vos pièces à la main. Elles ne sont jamais publiées ni transmises à un tiers.">
          {status?.identity === 'pending' ? (
            <p className="text-clay-500 text-[14px]">
              Dossier reçu, examen sous 48 h. Vous recevrez un e-mail dès la décision.
            </p>
          ) : (
            <form onSubmit={submitIdentity}>
              {status?.identity === 'rejected' && status?.rejectionReason && (
                <div className="bg-terracotta/[.08] border border-terracotta/25 rounded-xl px-4 py-3 mb-5">
                  <p className="font-mono text-2xs tracking-label uppercase text-terracotta">Motif du refus</p>
                  <p className="text-ink text-[14px] mt-1">{status.rejectionReason}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {DOCS.map(d => {
                  const pret = Boolean(files[d.key]);
                  const contenu = (
                    <>
                      <Icon name={pret ? 'check' : d.key === 'selfie' ? 'camera' : 'cloud-upload'} size={20}
                        className={`mx-auto mb-2 ${pret ? 'text-leaf' : 'text-clay-300'}`} />
                      <span className="block font-semibold text-ink text-[13px]">{d.label}</span>
                      <span className="block text-clay-400 text-[11.5px] mt-1">
                        {(d.key !== 'selfie' && files[d.key]?.name?.slice(0, 26)) || (pret ? 'Photo prête · reprendre' : d.hint)}
                      </span>
                      <ResultatPiece kind={d.key} a={analyses[d.key]} />
                    </>
                  );
                  const cadre = `block w-full rounded-xl border border-dashed p-4 cursor-pointer transition-colors text-center
                    ${pret ? 'border-leaf bg-leaf/[.05]' : 'border-cream-line hover:border-gold'}`;
                  return d.key === 'selfie' ? (
                    <button key={d.key} type="button" onClick={() => setCamera(true)} className={cadre}>
                      {contenu}
                    </button>
                  ) : (
                    <label key={d.key} className={cadre}>
                      {contenu}
                      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={e => choisir(d.key, e.target.files[0])} />
                    </label>
                  );
                })}
              </div>

              {camera && (
                <div className="mt-4">
                  <SelfieCamera onCapture={selfiePris}
                    onImporter={() => { setCamera(false); importSelfie.current?.click(); }}
                    onFermer={() => setCamera(false)} />
                </div>
              )}
              <input ref={importSelfie} type="file" accept="image/jpeg,image/png,image/webp"
                className="hidden" onChange={e => choisir('selfie', e.target.files[0])} />

              <p className="text-clay-400 text-[12.5px] mt-4">
                JPG, PNG, WEBP ou PDF — 5 Mo maximum par fichier.
              </p>

              <button type="submit" disabled={busy === 'kyc'} className="btn-primary mt-5">
                {busy === 'kyc' ? 'Envoi…' : 'Envoyer mon dossier'}
              </button>
            </form>
          )}
        </Step>
      </div>
    </div>
  );
}
