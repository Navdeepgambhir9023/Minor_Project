import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';
import { Avatar, Logo } from './ui';

/**
 * Shared layout for both portals.
 * - lg and up: fixed sidebar.
 * - below lg: sticky top bar and a bottom tab bar, with an optional raised center action.
 */
export default function AppShell({ navItems, portal, primaryAction, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out');
    navigate('/login');
  };

  // Split nav items around the center action on mobile.
  const half = Math.ceil(navItems.length / 2);
  const leftItems = primaryAction ? navItems.slice(0, half) : navItems;
  const rightItems = primaryAction ? navItems.slice(half) : [];

  return (
    <div className="min-h-screen">
      {/* ── Desktop sidebar ── */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r border-white/[0.06] bg-surface-900/70 backdrop-blur-xl lg:flex">
        <div className="px-6 pb-6 pt-7">
          <Logo subtitle={portal} />
        </div>

        {primaryAction && (
          <div className="px-4 pb-4">
            <button type="button" onClick={primaryAction.onClick} className="btn-primary w-full py-3" id="sidebar-primary-action">
              <Icon name={primaryAction.icon} className="h-[18px] w-[18px]" />
              {primaryAction.label}
            </button>
          </div>
        )}

        <nav className="flex-1 space-y-1 px-3">
          <p className="eyebrow px-3 pb-2">Menu</p>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive ? 'bg-white/[0.07] text-white shadow-card' : 'text-white/55 hover:bg-white/[0.04] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary-400" />}
                  <Icon name={item.icon} className={`h-[18px] w-[18px] ${isActive ? 'text-primary-300' : ''}`} />
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="m-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="flex items-center gap-3">
            <Avatar name={user?.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-xs text-white/40">{user?.email}</p>
            </div>
            <button onClick={handleLogout} className="btn-icon h-9 w-9 hover:text-red-300" title="Sign out" aria-label="Sign out">
              <Icon name="logout" className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Mobile top bar ── */}
      <header
        className="sticky top-0 z-30 border-b border-white/[0.06] bg-surface-950/75 backdrop-blur-xl lg:hidden"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="flex h-16 items-center justify-between px-4 sm:px-6">
          <Logo subtitle={portal} />
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="rounded-full transition-transform active:scale-95"
              aria-label="Account menu"
              aria-expanded={menuOpen}
            >
              <Avatar name={user?.name} />
            </button>
            {menuOpen && (
              <div className="glass-card absolute right-0 top-12 w-64 bg-surface-800/95 p-2 animate-slide-up">
                <div className="px-3 py-2.5">
                  <p className="truncate text-sm font-semibold">{user?.name}</p>
                  <p className="truncate text-xs text-white/40">{user?.email}</p>
                </div>
                <div className="my-1 h-px bg-white/[0.06]" />
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-red-300 hover:bg-red-500/10"
                >
                  <Icon name="logout" className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Content ── */}
      <main className="lg:pl-[260px]">
        <div className="pb-nav mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8 lg:px-10 lg:pb-12 lg:pt-10">{children}</div>
      </main>

      {/* ── Mobile bottom nav ── */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.06] bg-surface-950/85 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex h-16 max-w-md items-stretch justify-around px-2">
          {leftItems.map((item) => (
            <BottomNavItem key={item.to} item={item} />
          ))}
          {primaryAction && (
            <div className="flex flex-1 items-start justify-center">
              <button
                type="button"
                id="mobile-primary-action"
                onClick={primaryAction.onClick}
                aria-label={primaryAction.label}
                className="-mt-6 grid h-14 w-14 place-items-center rounded-2xl bg-brand-gradient text-white shadow-glow ring-4 ring-surface-950 transition-transform active:scale-95"
              >
                <Icon name={primaryAction.icon} className="h-6 w-6" strokeWidth={2} />
              </button>
            </div>
          )}
          {rightItems.map((item) => (
            <BottomNavItem key={item.to} item={item} />
          ))}
        </div>
      </nav>
    </div>
  );
}

function BottomNavItem({ item }) {
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
          isActive ? 'text-white' : 'text-white/45 hover:text-white/70'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${isActive ? 'bg-primary-500/15 text-primary-300' : ''}`}>
            <Icon name={item.icon} className="h-5 w-5" />
          </span>
          {item.label}
        </>
      )}
    </NavLink>
  );
}
