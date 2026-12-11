import { useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon';
import { chargerDetecteur, lireVisages, rotationTete } from '../../utils/visage';
import { mesurerImage } from '../../utils/photoQuality';

/**
 * Selfie de vérification d'identité, pris en direct avec la caméra.
 *
 * 1. Cadrage : un seul visage, assez proche et centré.
 * 2. Présence : la personne tourne la tête d'un côté puis de l'autre. Une
 *    photo plate (imprimée, sur un écran) ne passe pas ce contrôle (voir
 *    rotationTete dans utils/visage.js).
 * 3. Photo : de face, la pièce d'identité tenue à côté du visage. On garde
 *    l'image la plus nette d'une courte rafale.
 *
 * onCapture(file, analyse) reçoit la photo et le résultat des contrôles.
 * onImporter() : la personne préfère importer une photo (ou pas de caméra).
 * onFermer() : abandon.
 */
const SEUIL_ROTATION = 0.2;     // tête nettement tournée
const SEUIL_FACE = 0.09;        // tête de face
const TAILLE_MIN = 0.22;        // largeur du visage / largeur de l'image
const RAFALE_MS = 1500;         // durée de la rafale finale
const SEUIL_FLOU = 200;         // même seuil que pour les photos d'annonces

const CONSIGNES = {
  demarrage: 'Ouverture de la caméra…',
  cadrage: 'Placez votre visage dans l’ovale',
  cote1: 'Tournez lentement la tête d’un côté',
  cote2: 'Puis de l’autre côté',
  piece: 'Regardez la caméra et tenez votre pièce d’identité à côté de votre visage',
};

export default function SelfieCamera({ onCapture, onImporter, onFermer }) {
  const videoRef = useRef(null);
  const [etape, setEtape] = useState('demarrage');
  const [aide, setAide] = useState('');
  const [erreur, setErreur] = useState('');
  const [pieceVue, setPieceVue] = useState(false);

  useEffect(() => {
    let flux;
    let arrete = false;
    let image;
    let derniere = 0;

    // État du parcours, gardé hors de React : la boucle tourne ~10 fois par seconde
    const etat = { etape: 'cadrage', premierCote: 0, rafale: null, meilleure: null, piece: false };
    const passer = (e) => { etat.etape = e; setEtape(e); };

    const capturer = (video) => {
      const c = document.createElement('canvas');
      c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      return c;
    };

    const terminer = () => {
      const { canvas, mesures, visages } = etat.meilleure;
      canvas.toBlob((blob) => {
        if (arrete || !blob) return;
        onCapture(new File([blob], 'selfie.jpg', { type: 'image/jpeg' }), {
          methode: 'camera',
          presence: true,
          visages,
          pieceVisible: etat.piece,
          tailleVisage: Math.round(etat.meilleure.taille * 100) / 100,
          ...mesures,
        });
      }, 'image/jpeg', 0.92);
    };

    const tour = (video, detecteur) => {
      if (arrete) return;
      image = requestAnimationFrame(() => tour(video, detecteur));
      const maintenant = performance.now();
      if (maintenant - derniere < 90 || video.readyState < 2) return;   // ~10 analyses par seconde
      derniere = maintenant;

      const visages = lireVisages(detecteur.detectForVideo(video, maintenant), video.videoWidth, video.videoHeight);
      const principal = visages[0];
      if (!principal) { setAide('Aucun visage détecté'); return; }

      /* Un autre visage presque aussi grand : quelqu'un d'autre est dans le
         cadre. Un petit visage, lui, est celui de la photo de la pièce. */
      const aire = (v) => v.l * v.h;
      const autres = visages.slice(1);
      if (autres.some(v => aire(v) > aire(principal) * 0.45)) { setAide('Une seule personne dans le cadre, s’il vous plaît'); return; }
      const petitVisage = autres.length > 0;

      if (principal.l < TAILLE_MIN) { setAide('Approchez-vous de la caméra'); return; }
      const cx = principal.x + principal.l / 2;
      const cy = principal.y + principal.h / 2;
      if (Math.abs(cx - 0.5) > 0.2 || Math.abs(cy - 0.5) > 0.25) { setAide('Centrez votre visage'); return; }
      setAide('');

      const r = rotationTete(principal);
      if (r === null) return;

      if (etat.etape === 'cadrage') {
        if (Math.abs(r) < SEUIL_FACE) passer('cote1');
      } else if (etat.etape === 'cote1') {
        if (Math.abs(r) > SEUIL_ROTATION) { etat.premierCote = Math.sign(r); passer('cote2'); }
      } else if (etat.etape === 'cote2') {
        if (Math.abs(r) > SEUIL_ROTATION && Math.sign(r) === -etat.premierCote) passer('piece');
      } else if (etat.etape === 'piece') {
        if (petitVisage && !etat.piece) { etat.piece = true; setPieceVue(true); }
        if (Math.abs(r) > SEUIL_FACE) { setAide('Regardez bien en face'); return; }
        // Rafale : on garde l'image la plus nette pendant 1,5 s de face
        etat.rafale = etat.rafale ?? maintenant;
        const canvas = capturer(video);
        const mesures = mesurerImage(canvas, canvas.width, canvas.height);
        if (!etat.meilleure || mesures.nettete > etat.meilleure.mesures.nettete) {
          etat.meilleure = { canvas, mesures, visages: visages.length, taille: principal.l };
        }
        if (maintenant - etat.rafale > RAFALE_MS) {
          if (etat.meilleure.mesures.luminosite < 55) { setAide('Trop sombre : rapprochez-vous d’une lumière'); etat.rafale = null; etat.meilleure = null; return; }
          if (etat.meilleure.mesures.nettete < SEUIL_FLOU) { setAide('Image floue : restez immobile un instant'); etat.rafale = null; etat.meilleure = null; return; }
          arrete = true;
          cancelAnimationFrame(image);
          terminer();
        }
      }
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErreur('Votre navigateur ne permet pas d’utiliser la caméra.');
        return;
      }
      try {
        const [f, detecteur] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false,
          }),
          chargerDetecteur('VIDEO'),
        ]);
        flux = f;
        if (arrete) return;
        const video = videoRef.current;
        video.srcObject = flux;
        await video.play();
        passer('cadrage');
        tour(video, detecteur);
      } catch (e) {
        if (arrete) return;
        setErreur(e?.name === 'NotAllowedError'
          ? 'Accès à la caméra refusé. Autorisez-le dans les réglages du navigateur, ou importez une photo.'
          : e?.name === 'NotFoundError'
            ? 'Aucune caméra trouvée sur cet appareil.'
            : 'La vérification par caméra n’a pas pu démarrer (connexion lente ?).');
      }
    })();

    return () => {
      arrete = true;
      cancelAnimationFrame(image);
      flux?.getTracks().forEach(t => t.stop());
    };
  }, [onCapture]);

  const etapes = ['cadrage', 'cote1', 'cote2', 'piece'];
  const rang = etapes.indexOf(etape);

  if (erreur) {
    return (
      <div className="rounded-xl border border-terracotta/25 bg-terracotta/[.06] p-5">
        <p className="text-ink text-[14px]">{erreur}</p>
        <div className="flex gap-3 mt-4">
          <button type="button" onClick={onImporter} className="btn-secondary">Importer une photo à la place</button>
          <button type="button" onClick={onFermer} className="text-clay-500 text-[13px] underline">Fermer</button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-cream-line bg-ink overflow-hidden">
      <div className="relative aspect-[4/3] max-h-[420px] mx-auto">
        {/* Effet miroir à l'écran seulement : la photo envoyée reste à l'endroit */}
        <video ref={videoRef} playsInline muted className="w-full h-full object-cover -scale-x-100" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className={`w-[46%] aspect-[3/4] rounded-[50%] border-[3px] transition-colors
            ${aide ? 'border-cream/50' : 'border-leaf'}`} />
        </div>
        {etape === 'demarrage' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/80 text-cream gap-3">
            <Icon name="spinner" size={22} className="animate-spin" />
            <p className="text-[13.5px]">Chargement de la vérification…</p>
          </div>
        )}
      </div>

      <div className="bg-cream p-4">
        <div className="flex gap-1.5 mb-3" aria-hidden="true">
          {etapes.map((e, i) => (
            <span key={e} className={`h-1 flex-1 rounded-full ${i < rang ? 'bg-leaf' : i === rang ? 'bg-gold' : 'bg-ink/10'}`} />
          ))}
        </div>
        <p className="font-semibold text-ink text-[14.5px]" aria-live="polite">{CONSIGNES[etape]}</p>
        <p className="text-clay-500 text-[13px] mt-1 min-h-[1.3em]" aria-live="polite">
          {aide || (etape === 'piece' && (pieceVue ? 'Pièce repérée, ne bougez plus…' : 'Ne bougez plus…'))}
        </p>
        <div className="flex items-center justify-between mt-3">
          <p className="text-clay-400 text-[12px] max-w-[46ch]">
            L’analyse se fait sur votre appareil. Seule la photo finale est envoyée, avec votre dossier.
          </p>
          <div className="flex gap-3 shrink-0 ml-3">
            <button type="button" onClick={onImporter} className="text-clay-500 text-[13px] underline">Importer</button>
            <button type="button" onClick={onFermer} className="text-clay-500 text-[13px] underline">Annuler</button>
          </div>
        </div>
      </div>
    </div>
  );
}
