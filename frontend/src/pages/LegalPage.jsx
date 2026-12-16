import { Link, NavLink } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useSeo } from '../hooks/useSeo';

/**
 * Pages légales : mentions légales, CGU, confidentialité, vérification
 * d'identité (KYC).
 *
 * Tout ce qui est écrit ici décrit ce que le site fait réellement (voir le
 * code cité en commentaire). Si le fonctionnement change, ces pages doivent
 * changer avec lui. Aucune information n'est inventée : ce qui manque
 * (adresse postale, immatriculation) n'est pas affiché.
 */
const EMAIL = 'goitaaboubacar6@gmail.com';
const PHONE_DISPLAY = '+223 93 14 18 19';
const MISE_A_JOUR = '16 décembre 2026';

const Mail = () => <a href={`mailto:${EMAIL}`} className="text-gold-deep underline underline-offset-2">{EMAIL}</a>;

const PAGES = {
  /* ═══════════════════════ Mentions légales ═══════════════════════ */
  'mentions-legales': {
    titre: 'Mentions légales',
    description: 'Éditeur, hébergement et contact du site JIGISO.',
    sections: [
      ['Éditeur du site', <>
        <p>Le site JIGISO (jigiso-mali.vercel.app) est édité et développé par <strong>Aboubacar Goïta</strong>, à titre personnel.</p>
        <p>Contact : <Mail /> · {PHONE_DISPLAY}</p>
        <p>Responsable de la publication : Aboubacar Goïta.</p>
      </>],
      ['Hébergement', <>
        <p>Le site et son serveur sont hébergés par <strong>Vercel Inc.</strong> (États-Unis), <a className="text-gold-deep underline underline-offset-2" href="https://vercel.com" target="_blank" rel="noreferrer">vercel.com</a>. Le serveur fonctionne dans la région de Paris (France).</p>
        <p>La base de données est hébergée par <strong>MongoDB Atlas</strong> (MongoDB, Inc.), dans la région de Paris. Les photos des annonces et des profils sont stockées par <strong>Cloudinary</strong>.</p>
      </>],
      ['Propriété du contenu', <>
        <p>Le code, le design et les textes de JIGISO appartiennent à leur auteur. Les annonces, photos et avis restent la propriété de ceux qui les publient, qui autorisent JIGISO à les afficher sur le site.</p>
        <p>Les photos d'illustration de l'accueil sont publiées sous licence libre ; leurs auteurs sont cités sur la page <Link to="/credits-photos" className="text-gold-deep underline underline-offset-2">Crédits photo</Link>. Les cartes utilisent les données © contributeurs OpenStreetMap.</p>
      </>],
      ['Nous signaler un problème', <>
        <p>Pour signaler une annonce, un contenu illicite ou une erreur, utilisez le bouton « Signaler » de l'annonce, la page <Link to="/contact" className="text-gold-deep underline underline-offset-2">Contact</Link>, ou écrivez à <Mail />.</p>
      </>],
    ],
  },

  /* ═══════════════════════ CGU ═══════════════════════ */
  cgu: {
    titre: "Conditions générales d'utilisation",
    court: 'CGU',
    description: "Les règles d'utilisation de JIGISO, pour les locataires et les propriétaires.",
    sections: [
      ['1. Ce que fait JIGISO', <>
        <p>JIGISO met en relation, au Mali, des personnes qui cherchent un logement et des propriétaires qui en proposent. Le site est <strong>gratuit</strong> et ne prend <strong>aucune commission</strong> sur le loyer.</p>
        <p>JIGISO n'est ni une agence immobilière, ni le propriétaire des logements. Le contrat de location se conclut directement entre le locataire et le propriétaire, qui en restent seuls responsables.</p>
      </>],
      ['2. Votre compte', <>
        <ul>
          <li>On s'inscrit avec son nom, son numéro de téléphone et un mot de passe ; l'e-mail est facultatif.</li>
          <li>Un numéro de téléphone ne peut servir qu'à un seul compte.</li>
          <li>Vous donnez des informations exactes et gardez votre mot de passe secret. JIGISO ne vous le demandera jamais, ni aucun code reçu par SMS.</li>
          <li>Vous êtes responsable de ce qui est fait avec votre compte.</li>
        </ul>
      </>],
      ['3. Publier une annonce', <>
        <ul>
          <li>Seul un propriétaire dont l'identité a été vérifiée à la main par notre équipe peut publier (voir <Link to="/verification-identite" className="text-gold-deep underline underline-offset-2">Vérification d'identité</Link>).</li>
          <li>Chaque annonce est relue avant d'être mise en ligne. Elle peut être refusée ou retirée si elle ne respecte pas ces règles.</li>
          <li>L'annonce doit décrire un logement réel, que vous avez le droit de louer, avec de vraies photos, le vrai prix en FCFA et un emplacement exact.</li>
          <li>L'adresse précise n'est jamais publiée : le site montre un secteur approximatif (± 400 m). L'adresse exacte n'est donnée qu'au locataire dont vous confirmez la visite ou acceptez la demande.</li>
        </ul>
      </>],
      ['4. Ce qui est interdit', <>
        <ul>
          <li>Les fausses annonces, les photos d'un autre logement, les prix trompeurs.</li>
          <li>Demander de l'argent (caution, frais de dossier, « frais de visite ») avant que le locataire ait vu le logement.</li>
          <li>Les propos insultants, discriminatoires ou menaçants, dans les annonces, les messages ou les avis.</li>
          <li>Créer plusieurs comptes pour contourner un refus ou un blocage.</li>
        </ul>
        <p>En cas de manquement, JIGISO peut retirer un contenu, bloquer ou supprimer un compte.</p>
      </>],
      ['5. Avis', <>
        <p>Les avis doivent être honnêtes et porter sur un logement réellement visité ou loué. Le badge « vérifié » signale un avis laissé après une demande de location acceptée. Le propriétaire peut y répondre.</p>
      </>],
      ['6. Prudence', <>
        <p>Visitez toujours le logement avant de verser de l'argent. Signalez toute annonce suspecte avec le bouton « Signaler ». Les contrôles de JIGISO réduisent les risques mais ne peuvent garantir l'absence totale de fraude.</p>
      </>],
      ['7. Responsabilité', <>
        <p>JIGISO s'efforce de garder le site disponible et exact, sans pouvoir le garantir en permanence. JIGISO n'est pas responsable de l'état d'un logement, du respect d'un contrat de location ou d'un litige entre locataire et propriétaire.</p>
      </>],
      ['8. Assistant JIGISO', <>
        <p>L'assistant répond automatiquement à vos questions. Ses réponses sont indicatives et peuvent contenir des erreurs : vérifiez toujours les informations importantes auprès du propriétaire.</p>
      </>],
      ['9. Modifications et droit applicable', <>
        <p>Ces conditions peuvent évoluer ; la date de mise à jour figure en haut de la page. Elles sont soumises au droit malien. En cas de litige, une solution amiable est recherchée d'abord, en écrivant à <Mail />.</p>
      </>],
    ],
  },

  /* ═══════════════════════ Confidentialité ═══════════════════════ */
  confidentialite: {
    titre: 'Politique de confidentialité',
    court: 'Confidentialité',
    description: 'Quelles données JIGISO collecte, pourquoi, combien de temps et vos droits.',
    sections: [
      ['Qui est responsable', <>
        <p>Les données sont traitées par l'éditeur du site, Aboubacar Goïta (voir <Link to="/mentions-legales" className="text-gold-deep underline underline-offset-2">Mentions légales</Link>). Contact : <Mail />.</p>
        <p>JIGISO applique la loi malienne n° 2013-015 du 21 mai 2013 portant protection des données à caractère personnel.</p>
      </>],
      ['Ce que nous collectons', <>
        <ul>
          <li><strong>Votre compte</strong> : nom, numéro de téléphone, rôle (locataire ou propriétaire), e-mail si vous le donnez, photo de profil et numéro WhatsApp si vous les ajoutez. Le mot de passe n'est jamais stocké en clair : seule une empreinte chiffrée (bcrypt) est gardée.</li>
          <li><strong>Ce que vous publiez</strong> : annonces et photos, messages, demandes de location et de visite, avis, alertes, favoris.</li>
          <li><strong>Pièces d'identité</strong> des propriétaires qui demandent la vérification (voir <Link to="/verification-identite" className="text-gold-deep underline underline-offset-2">Vérification d'identité</Link>).</li>
          <li><strong>Sécurité</strong> : adresse IP et navigateur lors de l'inscription, des connexions et des actions sensibles, pour détecter les fraudes et les tentatives d'intrusion.</li>
          <li><strong>Mesure d'audience</strong> : un simple total de visites par jour, sans IP ni identifiant ; les recherches faites (ville, type, budget) sans lien avec une personne.</li>
          <li><strong>Recommandations</strong> : les annonces consultées, mises en favori ou demandées, liées à votre compte ou à un identifiant aléatoire gardé dans votre navigateur.</li>
        </ul>
      </>],
      ['Pourquoi', <>
        <ul>
          <li>Faire fonctionner le site : compte, annonces, messages, demandes, visites.</li>
          <li>Protéger les utilisateurs : vérifier les propriétaires, repérer les fausses annonces et les comptes frauduleux.</li>
          <li>Vous prévenir : e-mails de confirmation et d'alerte, si vous avez donné un e-mail.</li>
          <li>Améliorer le service : statistiques anonymes et suggestions de logements.</li>
        </ul>
        <p>Vos données ne sont <strong>jamais vendues</strong> ni utilisées pour de la publicité.</p>
      </>],
      ['Qui voit quoi', <>
        <ul>
          <li>Le public voit les annonces avec un emplacement approximatif, ainsi que le nom, la photo et les coordonnées du propriétaire (téléphone, WhatsApp, e-mail s'il en a donné un), pour pouvoir le contacter.</li>
          <li>Le propriétaire voit le nom et les coordonnées des personnes qui lui écrivent ou lui envoient une demande.</li>
          <li>L'équipe JIGISO (administrateurs) voit les comptes et, pour la vérification, les pièces d'identité.</li>
        </ul>
      </>],
      ['Services utilisés', <>
        <p>Pour fonctionner, JIGISO s'appuie sur ces prestataires, qui ne reçoivent que ce qui leur est nécessaire :</p>
        <ul>
          <li>Vercel (hébergement du site et du serveur) ; MongoDB Atlas (base de données, région de Paris) ; Cloudinary (photos des annonces et des profils).</li>
          <li>Google (envoi des e-mails).</li>
          <li>Anthropic (réponses de l'Assistant JIGISO : les messages que vous lui écrivez lui sont transmis).</li>
          <li>OpenStreetMap (fonds de carte et recherche d'adresses).</li>
        </ul>
        <p>Certains de ces prestataires sont situés hors du Mali (États-Unis, Europe).</p>
      </>],
      ['Combien de temps', <>
        <ul>
          <li>Compte, annonces, messages et pièces d'identité : tant que le compte existe. À sa suppression, tout est effacé : profil et photo, annonces et leurs photos, pièces d'identité, messages, demandes, visites, avis, favoris et alertes. Les signalements et retours sur le site sont gardés, sans lien avec vous.</li>
          <li>Journal de sécurité et historique des consultations : effacés automatiquement après un an.</li>
          <li>Recherches anonymes : effacées automatiquement après six mois.</li>
        </ul>
      </>],
      ['Stockage dans votre navigateur', <>
        <p>JIGISO n'utilise <strong>pas de cookies publicitaires ni de traceurs</strong>. Le navigateur garde seulement : votre session de connexion, la langue choisie, l'identifiant aléatoire des recommandations et quelques réglages d'affichage. Les effacer vous déconnecte, sans autre effet.</p>
      </>],
      ['Vos droits', <>
        <p>Vous pouvez demander à consulter, corriger ou supprimer vos données, ou vous opposer à un traitement. Une partie se fait directement dans votre profil (nom, téléphone, e-mail, photo). Pour supprimer votre compte, utilisez le bouton <strong>« Supprimer mon compte »</strong> en bas de votre <Link to="/profil" className="text-gold-deep underline underline-offset-2">profil</Link> : votre mot de passe vous est redemandé, puis tout est effacé. Pour le reste, écrivez à <Mail /> depuis le numéro ou l'e-mail du compte.</p>
        <p>Vous pouvez aussi saisir l'Autorité de Protection des Données à caractère Personnel du Mali (APDP).</p>
      </>],
    ],
  },

  /* ═══════════════════════ KYC ═══════════════════════ */
  'verification-identite': {
    titre: "Vérification d'identité (KYC)",
    court: 'Vérification (KYC)',
    description: "Pourquoi et comment JIGISO vérifie l'identité des propriétaires, et ce que deviennent vos pièces.",
    sections: [
      ['Pourquoi', <>
        <p>Pour protéger les locataires contre les fausses annonces, <strong>seuls les propriétaires dont l'identité a été vérifiée peuvent publier</strong>. C'est ce qu'on appelle le KYC (« Know Your Customer », connaître son client).</p>
        <p>Les locataires n'ont pas besoin de cette vérification pour chercher, contacter un propriétaire ou demander une visite.</p>
      </>],
      ['Ce qui est demandé', <>
        <ul>
          <li>La photo du recto et du verso de votre pièce d'identité (carte d'identité, passeport…).</li>
          <li>Un selfie, pour vérifier que c'est bien vous.</li>
        </ul>
        <p>Avant l'envoi, votre navigateur contrôle la qualité des photos et la présence d'un visage, <strong>directement sur votre appareil</strong> : aucune image n'est envoyée pour cette analyse. Seules les pièces que vous choisissez d'envoyer partent vers JIGISO.</p>
      </>],
      ['Comment c\'est vérifié', <>
        <p>Un membre de l'équipe JIGISO examine vos pièces <strong>à la main</strong>, puis valide ou refuse la demande en indiquant le motif. Une fois validé, le badge « Vérifié » apparaît sur vos annonces.</p>
      </>],
      ['Ce que deviennent vos pièces', <>
        <ul>
          <li>Elles sont rangées dans un <strong>espace privé</strong>, séparé des photos d'annonces. Elles ne sont <strong>jamais publiées</strong>, ni montrées aux locataires, ni transmises à un tiers.</li>
          <li>Seuls les administrateurs de JIGISO peuvent les ouvrir, pour la vérification.</li>
          <li>Elles sont conservées tant que votre compte existe, et <strong>effacées à la suppression du compte</strong>, que vous pouvez faire à tout moment avec le bouton « Supprimer mon compte » de votre <Link to="/profil" className="text-gold-deep underline underline-offset-2">profil</Link>.</li>
        </ul>
      </>],
      ['Faire vérifier mon identité', <>
        <p>Connectez-vous avec un compte propriétaire, puis ouvrez <Link to="/verification" className="text-gold-deep underline underline-offset-2">Vérification</Link> dans votre espace.</p>
      </>],
    ],
  },
};

const ORDRE = ['mentions-legales', 'cgu', 'confidentialite', 'verification-identite'];

export default function LegalPage({ page }) {
  const { lang } = useLanguage();
  const p = PAGES[page];
  useSeo({ title: p.titre, description: p.description });

  return (
    <div className="bg-cream min-h-screen">
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <p className="label">JIGISO · {lang === 'en' ? 'Legal' : 'Informations légales'}</p>
        <h1 className="font-display font-extrabold text-ink text-[34px] sm:text-[44px] leading-[1.05] tracking-tight mt-3">{p.titre}</h1>
        <p className="font-mono text-2xs tracking-label uppercase text-clay-500 mt-4">Dernière mise à jour : {MISE_A_JOUR}</p>
        {lang === 'en' && (
          <p className="mt-4 text-[14px] text-clay-600 bg-cream-card border border-cream-line rounded-xl px-4 py-3">
            This page is currently available in French only.
          </p>
        )}

        {/* Les autres pages légales */}
        <nav className="flex flex-wrap gap-2 mt-7" aria-label="Pages légales">
          {ORDRE.map(cle => (
            <NavLink key={cle} to={`/${cle}`}
              className={({ isActive }) => `text-[13px] font-semibold rounded-pill px-3.5 py-1.5 border transition-colors ${
                isActive ? 'bg-ink text-cream border-ink' : 'border-cream-line text-clay-600 hover:border-gold hover:text-gold-deep'}`}>
              {PAGES[cle].court || PAGES[cle].titre}
            </NavLink>
          ))}
        </nav>

        <div className="legal mt-10 space-y-9">
          {p.sections.map(([titre, contenu]) => (
            <section key={titre}>
              <h2 className="font-display font-bold text-ink text-[22px] mb-3">{titre}</h2>
              <div className="text-[15.5px] leading-[1.7] text-clay-600 space-y-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_strong]:text-ink">
                {contenu}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-14 pt-6 border-t border-cream-line text-[14px] text-clay-500">
          Une question sur ces informations ? Écrivez à <Mail />.
        </p>
      </div>
    </div>
  );
}
