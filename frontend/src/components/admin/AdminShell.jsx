import { useState, useEffect, useRef, useMemo } from 'react';
import { NavLink, Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LayoutGrid, FileCheck2, Home, Flag, MapPin, Users, ShieldCheck, Smartphone,
  UserRound, ExternalLink, Search, LogOut, Menu, ChevronLeft, ChevronUp, RotateCcw,
  ListChecks, UserCheck, Globe,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { adminAPI } from '../../services/api';
import { resolveImageUrl } from '../../utils/helpers';
import { useViewKey } from './Glass';
import './admin-glass.css';

/**
 * Coque de l'administration.
 *
 * Barre latérale « Merlot » : l'entrée active fusionne avec un rail blanc qui
 * porte les raccourcis de la section ouverte. La barre se replie (mémorisé),
 * et ⌘K / Ctrl+K place le curseur dans la recherche du menu.
 * Les pastilles sont les vrais compteurs de la base.
 */
const MENU = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutGrid, to: '/admin/statistiques' },
  { id: 'annonces', label: 'Annonces', icon: Home, badges: ['pending', 'reports'], children: [
    { to: '/admin', label: 'Modération', end: true, badge: 'pending' },
    { to: '/admin/logements', label: 'Toutes les annonces' },
    { to: '/admin/signalements', label: 'Signalements', badge: 'reports' },
    { to: '/admin/lieux', label: 'Lieux signalés' },
  ] },
  { id: 'personnes', label: 'Personnes', icon: Users, badges: ['kyc'], children: [
    { to: '/admin/utilisateurs', label: 'Comptes' },
    { to: '/admin/verifications', label: 'Identités', badge: 'kyc' },
  ] },
  { id: 'app', label: 'Application mobile', icon: Smartphone, to: '/admin/application' },
  { id: 'profil', label: 'Mon profil', icon: UserRound, to: '/profil' },
  { id: 'site', label: 'Voir le site', icon: ExternalLink, to: '/' },
];

/* Raccourcis du rail blanc, par section : uniquement des actions réelles. */
const RELOAD = { icon: RotateCcw, title: 'Actualiser la page', reload: true };
const RAIL = {
  dashboard: [RELOAD, { icon: FileCheck2, title: 'Modération', to: '/admin' }, { icon: UserCheck, title: 'Identités', to: '/admin/verifications' }],
  annonces: [RELOAD, { icon: ListChecks, title: 'Toutes les annonces', to: '/admin/logements' }, { icon: Flag, title: 'Signalements', to: '/admin/signalements' }, { icon: MapPin, title: 'Lieux signalés', to: '/admin/lieux' }],
  personnes: [RELOAD, { icon: Users, title: 'Comptes', to: '/admin/utilisateurs' }, { icon: ShieldCheck, title: 'Identités', to: '/admin/verifications' }],
  app: [RELOAD, { icon: LayoutGrid, title: 'Tableau de bord', to: '/admin/statistiques' }],
  profil: [{ icon: Globe, title: 'Voir le site', to: '/' }],
  site: [{ icon: Globe, title: 'Voir le site', to: '/' }],
};

const matches = (item, path) =>
  item.end ? path === item.to : path === item.to || path.startsWith(item.to + '/');

/* Section active : l'entrée du menu (ou le groupe) qui contient la page */
function sectionOf(path) {
  for (const m of MENU) {
    if (m.children?.some(c => matches(c, path))) return m.id;
    if (m.to && m.to !== '/' && matches(m, path)) return m.id;
  }
  return 'annonces';
}

function currentLabel(path) {
  if (/^\/admin\/logements\/[^/]+/.test(path)) return 'Fiche annonce';
  for (const m of MENU) {
    const c = m.children?.find(x => matches(x, path));
    if (c) return c.label;
    if (m.to === path) return m.label;
  }
  return 'Modération';
}

const isMobile = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 860px)').matches;

export default function AdminShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const [counts, setCounts] = useState({});
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('jigiso_admin_side') === 'replie');
  const [menuQ, setMenuQ] = useState('');
  const [q, setQ] = useState(params.get('q') || '');
  const section = sectionOf(pathname);
  const [openGroup, setOpenGroup] = useState(section);
  const searchRef = useRef(null);
  const viewRef = useViewKey(pathname);

  /* Espace privé : jamais dans les résultats de Google */
  useEffect(() => {
    let el = document.head.querySelector('meta[name="robots"]');
    if (!el) { el = document.createElement('meta'); el.name = 'robots'; document.head.appendChild(el); }
    el.content = 'noindex, nofollow';
    return () => { el.content = 'index, follow'; };
  }, []);

  /* Compteurs réels, rafraîchis à chaque changement de page */
  useEffect(() => {
    Promise.all([
      adminAPI.getStats(),
      adminAPI.getVerifications({ status: 'pending' }).catch(() => ({ data: { count: 0 } })),
    ]).then(([s, v]) => setCounts({
      pending: s.data.stats.properties.pending,
      approved: s.data.stats.properties.approved,
      reports: s.data.stats.reports.pending,
      kyc: v.data.count || 0,
    })).catch(() => {});
    setMobileOpen(false);
    setOpenGroup(sectionOf(pathname));
  }, [pathname]);

  useEffect(() => { localStorage.setItem('jigiso_admin_side', collapsed ? 'replie' : 'ouvert'); }, [collapsed]);

  /* ⌘K / Ctrl+K : ouvre la barre et place le curseur dans la recherche du menu */
  useEffect(() => {
    const onKey = e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCollapsed(false); setMobileOpen(true);
        setTimeout(() => searchRef.current?.focus(), 50);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  /* Recherche du menu : garde une entrée si son libellé ou un sous-menu correspond */
  const menu = useMemo(() => {
    const t = menuQ.trim().toLowerCase();
    if (!t) return MENU;
    return MENU.map(m => {
      if (m.label.toLowerCase().includes(t)) return m;
      const kids = m.children?.filter(c => c.label.toLowerCase().includes(t));
      return kids?.length ? { ...m, children: kids, forceOpen: true } : null;
    }).filter(Boolean);
  }, [menuQ]);

  const handleLogout = async () => {
    await logout();
    toast.success('À bientôt !');
    navigate('/');
  };

  const searchListings = e => {
    e.preventDefault();
    const term = q.trim();
    navigate(term ? `/admin?q=${encodeURIComponent(term)}` : '/admin');
  };

  const clickItem = m => {
    if (m.children) {
      if (collapsed && !isMobile()) { navigate(m.children[0].to); return; }
      setOpenGroup(g => (g === m.id ? null : m.id));
    } else {
      navigate(m.to);
    }
  };

  const total = m => (m.badges || []).reduce((a, k) => a + (counts[k] || 0), 0);
  const initials = (user?.name || '').split(' ').filter(Boolean).slice(0, 2)
    .map(w => w[0]?.toUpperCase()).join('') || '—';
  const curMenu = MENU.find(m => m.id === section);
  const actions = RAIL[section] || [];
  const showCollapsed = collapsed && !mobileOpen;

  /* Carte du bas : la vraie file de modération (à la place du « Go Pro ») */
  const pending = counts.pending ?? 0;
  const publies = counts.approved ?? 0;
  const part = pending + publies > 0 ? publies / (pending + publies) : 1;
  const C = 2 * Math.PI * 17;

  return (
    <div className="ag">
      <aside className={`mx-side ${showCollapsed ? 'collapsed' : ''} ${mobileOpen ? 'open' : ''}`}
        aria-label="Navigation de l'administration">
        <div className="mx-main">
          <div className="mx-brand">
            <div className="mx-brand-text"><b>JIGISO</b><small>Administration</small></div>
            <button className="mx-toggle" onClick={() => setCollapsed(c => !c)}
              title={collapsed ? 'Déplier la barre' : 'Replier la barre'}
              aria-label={collapsed ? 'Déplier la barre' : 'Replier la barre'}>
              <ChevronLeft size={14} />
            </button>
            {mobileOpen && (
              <button className="mx-toggle" style={{ display: 'grid' }} onClick={() => setMobileOpen(false)} aria-label="Fermer le menu">
                <ChevronLeft size={14} />
              </button>
            )}
          </div>

          <label className="mx-search" onClick={() => collapsed && setCollapsed(false)}>
            <Search size={19} strokeWidth={1.8} />
            <input ref={searchRef} value={menuQ} onChange={e => setMenuQ(e.target.value)}
              placeholder="Chercher…" aria-label="Chercher dans le menu" />
            <span className="mx-kbd">⌘K</span>
          </label>

          <nav className="mx-nav">
            {menu.length === 0 && <p className="mx-none">Aucune entrée ne correspond.</p>}
            {menu.map(m => {
              const Icon = m.icon;
              const open = m.forceOpen || openGroup === m.id;
              const n = total(m);
              const cls = `mx-item ${m.id === section ? 'active' : ''} ${m.children && open ? 'open' : ''} ${n ? 'has-dot' : ''}`;
              return (
                <div key={m.id} style={{ display: 'contents' }}>
                  <button type="button" className={cls} title={m.label} onClick={() => clickItem(m)}
                    aria-expanded={m.children ? open : undefined}
                    aria-current={!m.children && m.id === section ? 'page' : undefined}>
                    <Icon size={19} strokeWidth={1.8} />
                    <span className="mx-label">{m.label}</span>
                    {n > 0 && <span className="mx-badge">{n}</span>}
                    {m.children && <span className="mx-chev"><ChevronUp size={15} /></span>}
                  </button>
                  {m.children && (
                    <div className={`mx-sub ${open ? 'open' : ''}`}>
                      <div>
                        {m.children.map(c => (
                          <NavLink key={c.to} to={c.to} end={c.end}
                            className={({ isActive }) => (isActive ? 'on' : '')}>
                            {c.label}
                            {c.badge && counts[c.badge] > 0 && <span className="n">{counts[c.badge]}</span>}
                          </NavLink>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="mx-spacer" />

          <div className="mx-pro" title={`${publies} publiée(s), ${pending} en attente`}>
            <svg className="mx-ring" viewBox="0 0 42 42" aria-hidden="true">
              <circle cx="21" cy="21" r="17" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="3" />
              <circle cx="21" cy="21" r="17" fill="none" stroke="#E9B44C" strokeWidth="3" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * (1 - part)} transform="rotate(-90 21 21)"
                style={{ transition: 'stroke-dashoffset .6s' }} />
              <path d="m15 21 4 4 8-8" fill="none" stroke="#E9B44C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="mx-pro-text">
              <b>Modération</b>
              <small>{pending ? `${pending} en attente` : 'file vide'}</small>
            </div>
            <Link to="/admin" className="mx-upgrade">Ouvrir</Link>
          </div>

          <div className="mx-user">
            <div className="mx-avatar">
              {user?.profileImage?.url
                ? <img src={resolveImageUrl(user.profileImage.url)} alt=""
                    onError={e => { e.currentTarget.style.display = 'none'; }} />
                : initials}
            </div>
            <div className="mx-user-text"><b>{user?.name}</b><small>{user?.email || 'Équipe JIGISO'}</small></div>
            <button className="mx-more" onClick={handleLogout} title="Déconnexion" aria-label="Déconnexion">
              <LogOut size={16} />
            </button>
          </div>
        </div>

        <div className="mx-rail">
          <Link to="/admin" className="mx-primary" title="File de modération" aria-label="File de modération">
            <FileCheck2 size={19} strokeWidth={1.8} />
            {pending > 0 && <span className="dot">{pending}</span>}
          </Link>
          <span className="mx-sep" />
          {actions.map(({ icon: I, title, to, reload }, i) => (
            reload
              ? <button key={pathname + title} className="mx-act" style={{ animationDelay: `${i * 60}ms` }}
                  title={title} aria-label={title} onClick={() => window.location.reload()}><I size={18} strokeWidth={1.8} /></button>
              : <Link key={pathname + title} to={to} className="mx-act" style={{ animationDelay: `${i * 60}ms` }}
                  title={title} aria-label={title}><I size={18} strokeWidth={1.8} /></Link>
          ))}
          <span className="mx-vlabel">{curMenu?.label}</span>
        </div>
      </aside>

      <main className="ag-main">
        <div className="ag-topbar">
          <button className="ag-burger" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu"><Menu size={20} /></button>
          <span className="ag-crumb">Administration / {currentLabel(pathname)}</span>
          <form className="ag-search" onSubmit={searchListings} role="search">
            <Search size={15} />
            <input value={q} onChange={e => setQ(e.target.value)}
              placeholder="Chercher une annonce…" aria-label="Chercher une annonce" />
          </form>
        </div>
        <div ref={viewRef} className="ag-view">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
