import { Link } from 'react-router-dom';
import {
  MessageCircle, Mail, Phone, Linkedin, Globe, LayoutDashboard, Bot,
  GraduationCap, Briefcase, FlaskConical, ArrowRight, MapPin, Check,
} from 'lucide-react';
import AnimatedText from '../components/common/AnimatedText';
import { useT } from '../context/LanguageContext';
import { whatsAppLink } from '../utils/helpers';

/**
 * Page « Développeur » — le créateur de JIGISO propose ses services aux
 * entreprises qui veulent leur propre site.
 *
 * Tout le contenu vient du CV d'Aboubacar Goita (mars 2026) : rien n'est
 * inventé (pas de faux clients, pas de témoignages, pas de prix). Les
 * informations personnelles du CV qui n'ont pas à être publiques (date de
 * naissance, numéro de pièce, genre) ne sont volontairement pas reprises.
 */
const NAME = 'Aboubacar Goita';
const EMAIL = 'goitaaboubacar6@gmail.com';
const PHONE = '+22393141819';
const PHONE_DISPLAY = '+223 93 14 18 19';
const LINKEDIN = 'https://www.linkedin.com/in/aboubacar-go%C3%AFta-9337bb230';

const SERVICES = [
  {
    icon: Globe,
    title: 'Site vitrine',
    text: "Présentez votre entreprise, vos services et vos coordonnées sur un site rapide, lisible sur téléphone et facile à trouver sur Google.",
  },
  {
    icon: LayoutDashboard,
    title: 'Application web sur mesure',
    text: "Espace client, tableau de bord, gestion de vos données : une application pensée pour votre activité, avec React, Node.js et MongoDB.",
  },
  {
    icon: Bot,
    title: 'Intelligence artificielle',
    text: "Un assistant qui répond à vos clients, l'analyse automatique de textes : l'IA au service de votre métier, comme l'assistant de JIGISO.",
  },
];

/* Ce que JIGISO fait réellement — la démonstration est sous les yeux du visiteur. */
const JIGISO_FEATURES = [
  'Recherche par ville, quartier et budget',
  'Carte des logements et des quartiers',
  'Messagerie entre locataires et propriétaires',
  "Vérification d'identité avec selfie",
  'Espace propriétaire et administration',
  'Assistant IA intégré',
];

const PARCOURS = [
  { icon: GraduationCap, period: '2024 – 2026', title: 'Master en intelligence artificielle et machine learning', place: 'Chandigarh University, Inde' },
  { icon: Briefcase, period: '2025', title: 'Développeur full-stack (stage)', place: 'CODESIGN, Bamako' },
  { icon: GraduationCap, period: '2021 – 2024', title: 'Licence en informatique (Bachelor of Computer Applications)', place: 'Chandigarh University, Inde' },
  { icon: Briefcase, period: '2023', title: 'Développeur full-stack', place: "Agence Nationale de Télésanté et d'Informatique Médicale, Bamako" },
];

const PROJETS = [
  { title: 'Détecteur de plagiat par IA', text: 'Similarité sémantique (Sentence-BERT) et tableau de bord React en temps réel.' },
  { title: 'Bras robotique assisté par IA', text: 'Reconnaissance d’objets, préhension intelligente et commande vocale.' },
];

const SKILLS = ['React.js', 'Node.js', 'JavaScript', 'Python', 'Django', 'MongoDB', 'SQL', 'TensorFlow', 'NLP', 'Figma'];

function ContactButtons({ t, dark = false }) {
  const wa = whatsAppLink(PHONE, t("Bonjour Aboubacar, j'ai vu JIGISO et je voudrais un site pour mon entreprise."));
  const subject = encodeURIComponent(t('Demande de site pour mon entreprise'));
  return (
    <div className="flex flex-wrap gap-3">
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-gold">
          <MessageCircle size={17} /> {t('Écrire sur WhatsApp')}
        </a>
      )}
      <a href={`mailto:${EMAIL}?subject=${subject}`} className={dark ? 'btn-secondary !text-cream !border-cream/30 hover:!border-cream' : 'btn-primary'}>
        <Mail size={17} /> {t('Envoyer un email')}
      </a>
      <a href={`tel:${PHONE}`} className={dark ? 'btn-secondary !text-cream !border-cream/30 hover:!border-cream' : 'btn-secondary'}>
        <Phone size={17} /> {PHONE_DISPLAY}
      </a>
    </div>
  );
}

export default function DeveloperPage() {
  const t = useT();

  return (
    <div>
      {/* En-tête */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-7 pt-16 pb-14">
        <p className="eyebrow">{t('Le créateur de JIGISO')}</p>
        <AnimatedText as="h1" className="font-display font-extrabold text-ink mt-3 max-w-[18ch]"
          style={{ fontSize: 'clamp(34px,5vw,64px)', lineHeight: 1.02, letterSpacing: '-.035em' }}>
          {t("Besoin d'un site pour votre entreprise ?")}
        </AnimatedText>

        <div className="flex items-center gap-4 mt-8">
          <div className="w-16 h-16 rounded-full bg-ink text-gold font-display font-bold text-xl flex items-center justify-center shrink-0">
            AG
          </div>
          <div>
            <p className="font-display font-bold text-[20px] text-ink leading-tight">{NAME}</p>
            <p className="text-clay-500 text-[14px] flex items-center gap-1.5 mt-0.5">
              {t('Développeur full-stack et IA')} · <MapPin size={13} /> Bamako
            </p>
          </div>
        </div>

        <p className="text-clay-600 text-[16px] leading-relaxed mt-6 max-w-[62ch]">
          {t("J'ai conçu et développé JIGISO de A à Z : le site, l'API, la base de données et l'assistant IA. Je crée aussi des sites et des applications web pour les entreprises au Mali et ailleurs. Parlons de votre projet.")}
        </p>

        <div className="mt-8"><ContactButtons t={t} /></div>
      </section>

      {/* Services */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-7 pb-16">
        <p className="eyebrow">{t('Ce que je peux faire pour vous')}</p>
        <div className="grid gap-5 mt-6 md:grid-cols-3">
          {SERVICES.map(({ icon: I, title, text }) => (
            <div key={title} className="card p-6">
              <div className="w-11 h-11 rounded-full bg-gold/15 text-gold-deep flex items-center justify-center">
                <I size={20} />
              </div>
              <h2 className="font-display font-bold text-[20px] text-ink mt-4">{t(title)}</h2>
              <p className="text-clay-500 text-[14.5px] leading-relaxed mt-2">{t(text)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* JIGISO comme démonstration */}
      <section className="bg-ink text-cream relative overflow-hidden">
        <div className="absolute inset-0 grid-texture opacity-40" />
        <div className="relative max-w-[1280px] mx-auto px-5 sm:px-7 py-16 grid gap-10 lg:grid-cols-2 items-center">
          <div>
            <p className="font-mono text-2xs tracking-eyebrow uppercase text-gold">{t('La preuve')}</p>
            <h2 className="font-display font-bold mt-3" style={{ fontSize: 'clamp(28px,3.6vw,44px)', lineHeight: 1.05, letterSpacing: '-.03em' }}>
              {t('Le site que vous visitez, je l’ai construit.')}
            </h2>
            <p className="text-clay-300 text-[15px] leading-relaxed mt-4 max-w-[50ch]">
              {t('JIGISO est une plateforme complète, du design au déploiement. Votre entreprise peut avoir le même niveau de qualité.')}
            </p>
            <Link to="/rechercher" className="inline-flex items-center gap-2 mt-6 text-gold font-semibold text-[14px] hover:text-cream transition-colors">
              {t('Voir le site en action')} <ArrowRight size={16} />
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 list-none p-0">
            {JIGISO_FEATURES.map(f => (
              <li key={f} className="flex items-start gap-3 rounded-2xl border border-cream/15 px-4 py-3.5 text-[14.5px]">
                <Check size={17} className="text-gold shrink-0 mt-0.5" /> {t(f)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Parcours, projets, compétences */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-7 py-16 grid gap-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">{t('Parcours')}</p>
          <ul className="mt-6 space-y-5 list-none p-0">
            {PARCOURS.map(({ icon: I, period, title, place }) => (
              <li key={title} className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-cream-card border border-cream-line text-gold-deep flex items-center justify-center shrink-0">
                  <I size={18} />
                </div>
                <div>
                  <p className="font-mono text-2xs tracking-label uppercase text-clay-400">{period}</p>
                  <p className="font-semibold text-ink text-[15px] leading-snug mt-0.5">{t(title)}</p>
                  <p className="text-clay-500 text-[14px]">{t(place)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow">{t('Autres projets')}</p>
          <ul className="mt-6 space-y-4 list-none p-0">
            {PROJETS.map(p => (
              <li key={p.title} className="card p-5 flex gap-4">
                <FlaskConical size={20} className="text-gold-deep shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-ink text-[15px]">{t(p.title)}</p>
                  <p className="text-clay-500 text-[14px] leading-relaxed mt-1">{t(p.text)}</p>
                </div>
              </li>
            ))}
          </ul>

          <p className="eyebrow mt-10">{t('Compétences')}</p>
          <div className="flex flex-wrap gap-2 mt-4">
            {SKILLS.map(s => (
              <span key={s} className="font-mono text-2xs tracking-label uppercase px-3 py-1.5 rounded-pill border border-cream-line text-clay-600 bg-cream-card">
                {s}
              </span>
            ))}
          </div>
          <p className="text-clay-500 text-[14px] mt-4">{t('Langues : français et anglais.')}</p>
        </div>
      </section>

      {/* Contact final */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-7 pb-20">
        <div className="bg-ink text-cream rounded-[28px] px-6 sm:px-10 py-12 relative overflow-hidden">
          <div className="mali-band h-[3px] absolute top-0 inset-x-0" />
          <h2 className="font-display font-bold" style={{ fontSize: 'clamp(26px,3.4vw,40px)', lineHeight: 1.08, letterSpacing: '-.03em' }}>
            {t('Parlons de votre projet.')}
          </h2>
          <p className="text-clay-300 text-[15px] mt-3 max-w-[52ch]">
            {t('Décrivez votre entreprise et ce que vous attendez de votre site : je vous réponds rapidement.')}
          </p>
          <div className="mt-7"><ContactButtons t={t} dark /></div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-7 text-[14px] text-clay-300">
            <a href={`mailto:${EMAIL}`} className="hover:text-gold transition-colors flex items-center gap-2"><Mail size={15} /> {EMAIL}</a>
            <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="hover:text-gold transition-colors flex items-center gap-2"><Linkedin size={15} /> LinkedIn</a>
          </div>
        </div>
      </section>
    </div>
  );
}
