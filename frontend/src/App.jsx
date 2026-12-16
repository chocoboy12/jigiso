import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthModalProvider } from './context/AuthModalContext';
import { LanguageProvider } from './context/LanguageContext';
import { FeedbackProvider } from './context/FeedbackContext';
import SplashScreen from './components/common/SplashScreen';
import AuthModal from './components/auth/AuthModal';
import MessagesFormulaire from './components/common/MessagesFormulaire';
import MainLayout from './components/layout/MainLayout';
import HomePage from './pages/HomePage';
import AuthRedirect from './pages/AuthRedirect';
import { compterVisite } from './services/api';

/* ── Chargement à la demande ───────────────────────────────────
   Seul l'accueil part avec le site. Chaque autre page (admin, carte,
   publication…) est un petit fichier téléchargé quand on l'ouvre :
   le premier affichage est bien plus rapide, surtout sur mobile. */
const PageSpinner = () => (
  <div className="flex items-center justify-center min-h-[50vh]">
    <div className="animate-spin w-8 h-8 border-[3px] border-gold border-t-transparent rounded-full"/>
  </div>
);
/* Après une mise à jour du site, les anciens fichiers n'existent plus :
   un onglet resté ouvert recharge alors la page une fois, au lieu d'afficher
   une page blanche. */
const chargerAvecReprise = (charger) => () => charger().then((m) => {
  sessionStorage.removeItem('jigiso_recharge');
  return m;
}, (err) => {
  if (!sessionStorage.getItem('jigiso_recharge')) {
    sessionStorage.setItem('jigiso_recharge', '1');
    window.location.reload();
    return new Promise(() => {});
  }
  throw err;
});
const page = (importer) => {
  const charger = chargerAvecReprise(importer);
  const Page = lazy(charger);
  const Chargee = (props) => <Suspense fallback={<PageSpinner />}><Page {...props} /></Suspense>;
  Chargee.precharger = charger;
  return Chargee;
};

const ConsoleLayout = page(() => import('./components/layout/ConsoleLayout'));

const SearchPage = page(() => import('./pages/SearchPage'));
const PropertyDetailPage = page(() => import('./pages/PropertyDetailPage'));
const EmailConfirmPage = page(() => import('./pages/EmailConfirmPage'));
const VerificationPage = page(() => import('./pages/VerificationPage'));
const DashboardPage = page(() => import('./pages/DashboardPage'));
const FavoritesPage = page(() => import('./pages/FavoritesPage'));
const RequestsPage = page(() => import('./pages/RequestsPage'));
const MessagesPage = page(() => import('./pages/MessagesPage'));
const ProfilePage = page(() => import('./pages/ProfilePage'));
const AlertsPage = page(() => import('./pages/AlertsPage'));
const ContactPage = page(() => import('./pages/ContactPage'));
const PhotoCreditsPage = page(() => import('./pages/PhotoCreditsPage'));
const DeveloperPage = page(() => import('./pages/DeveloperPage'));
const LegalPage = page(() => import('./pages/LegalPage'));
const AddPropertyPage = page(() => import('./pages/AddPropertyPage'));
const EditPropertyPage = page(() => import('./pages/EditPropertyPage'));
const MyPropertiesPage = page(() => import('./pages/MyPropertiesPage'));
const OwnerDashboardPage = page(() => import('./pages/OwnerDashboardPage'));
const AdminDashboardPage = page(() => import('./pages/admin/AdminDashboardPage'));
const AdminUsersPage = page(() => import('./pages/admin/AdminUsersPage'));
const AdminPropertiesPage = page(() => import('./pages/admin/AdminPropertiesPage'));
const AdminReportsPage = page(() => import('./pages/admin/AdminReportsPage'));
const AdminVerificationsPage = page(() => import('./pages/admin/AdminVerificationsPage'));
const AdminAnalyticsPage = page(() => import('./pages/admin/AdminAnalyticsPage'));
const AdminMobilePage = page(() => import('./pages/admin/AdminMobilePage'));
const AdminLieuxPage = page(() => import('./pages/admin/AdminLieuxPage'));

const Spinner = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="animate-spin w-10 h-10 border-[3px] border-gold border-t-transparent rounded-full"/>
  </div>
);

const PrivateRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Spinner />;
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

const OwnerRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  // L'administration a son propre espace : un admin n'a rien à faire ici,
  // et l'y laisser entrer affichait les deux rôles en même temps.
  if (user.role !== 'owner') return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;
  return children;
};

const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
};

/* ── Chaque rôle dans son espace ──────────────────────────────
   Le site public (accueil, recherche, annonces) est celui des locataires
   et des visiteurs. Un admin connecté reste dans l'administration, un
   propriétaire dans son espace : les adresses publiques les y ramènent.
   Les pages communes (demandes, messages, profil…) s'affichent alors dans
   leur console au lieu du site public. */
const ESPACE = {
  admin: { accueil: '/admin', annonce: (id) => `/admin/logements/${id}`, communes: ['/profil', '/verifier-email'] },
  owner: {
    accueil: '/proprietaire/tableau-de-bord',
    annonce: (id) => `/mes-annonces/${id}`,
    communes: ['/mes-demandes', '/messages', '/profil', '/verifier-email'],
  },
};

const PublicSpace = () => {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Spinner />;
  const espace = ESPACE[user?.role];
  if (!espace) return <MainLayout />;
  if (espace.communes.some(p => pathname === p || pathname.startsWith(`${p}/`))) {
    return <ConsoleLayout space={user.role} />;
  }
  const annonce = pathname.match(/^\/logements\/([^/]+)/);
  return <Navigate to={annonce ? espace.annonce(annonce[1]) : espace.accueil} replace />;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicSpace />}>
        <Route index element={<HomePage />} />
        <Route path="rechercher" element={<SearchPage />} />
        <Route path="logements/:id" element={<PropertyDetailPage />} />
        {/* La connexion se fait dans une fenêtre : ces adresses l'ouvrent
            puis ramènent à l'accueil (liens partagés, favoris, emails). */}
        <Route path="login" element={<AuthRedirect tab="login" />} />
        <Route path="inscription" element={<AuthRedirect tab="register" />} />

        <Route path="tableau-de-bord" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
        <Route path="favoris" element={<PrivateRoute><FavoritesPage /></PrivateRoute>} />
        <Route path="mes-demandes" element={<PrivateRoute><RequestsPage /></PrivateRoute>} />
        <Route path="messages" element={<PrivateRoute><MessagesPage /></PrivateRoute>} />
        <Route path="profil" element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
        <Route path="alertes" element={<PrivateRoute><AlertsPage /></PrivateRoute>} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="credits-photos" element={<PhotoCreditsPage />} />
        <Route path="developpeur" element={<DeveloperPage />} />
        <Route path="mentions-legales" element={<LegalPage page="mentions-legales" />} />
        <Route path="cgu" element={<LegalPage page="cgu" />} />
        <Route path="confidentialite" element={<LegalPage page="confidentialite" />} />
        <Route path="verification-identite" element={<LegalPage page="verification-identite" />} />
        <Route path="verifier-email" element={<EmailConfirmPage />} />

      </Route>

      {/* Espace propriétaire — barre latérale sombre */}
      <Route element={<OwnerRoute><ConsoleLayout space="owner" /></OwnerRoute>}>
        <Route path="/publier" element={<AddPropertyPage />} />
        <Route path="/mes-annonces" element={<MyPropertiesPage />} />
        <Route path="/mes-annonces/:id/modifier" element={<EditPropertyPage />} />
        {/* Aperçu de l'annonce, dans l'espace propriétaire */}
        <Route path="/mes-annonces/:id" element={<PropertyDetailPage />} />
        <Route path="/proprietaire/tableau-de-bord" element={<OwnerDashboardPage />} />
        <Route path="/verification" element={<VerificationPage />} />
      </Route>

      <Route path="/admin" element={<AdminRoute><ConsoleLayout space="admin" /></AdminRoute>}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="utilisateurs" element={<AdminUsersPage />} />
        <Route path="logements" element={<AdminPropertiesPage />} />
        {/* L'annonce vue depuis l'admin reste dans la console, sans passer par le site public */}
        <Route path="logements/:id" element={<PropertyDetailPage />} />
        <Route path="signalements" element={<AdminReportsPage />} />
        <Route path="verifications" element={<AdminVerificationsPage />} />
        <Route path="statistiques" element={<AdminAnalyticsPage />} />
        <Route path="application" element={<AdminMobilePage />} />
        <Route path="lieux" element={<AdminLieuxPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

/* Une fois le site affiché, on prépare en silence les pages les plus
   visitées, pour qu'elles s'ouvrent sans attente. */
const usePrechargement = () => {
  useEffect(() => {
    const lancer = () => [SearchPage, PropertyDetailPage].forEach(p => p.precharger().catch(() => {}));
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(lancer, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(lancer, 2500);
    return () => clearTimeout(id);
  }, []);
};

/* Chaque ouverture du site compte une visite, même si la personne revient.
   Le drapeau évite le double envoi du mode développement de React ; les
   navigateurs pilotés par un programme (tests, robots) ne comptent pas. */
let visiteComptee = false;
const useVisite = () => {
  useEffect(() => {
    if (visiteComptee || navigator.webdriver) return;
    visiteComptee = true;
    compterVisite();
  }, []);
};

export default function App() {
  usePrechargement();
  useVisite();
  return (
    <LanguageProvider>
      <AuthProvider>
        <AuthModalProvider>
          <FeedbackProvider>
            <SplashScreen />
            <MessagesFormulaire />
            <AppRoutes />
            <AuthModal />
          </FeedbackProvider>
        </AuthModalProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
