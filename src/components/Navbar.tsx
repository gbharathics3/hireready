import React, { useState } from 'react';
import {
  BriefcaseBusiness,
  History,
  LogIn,
  LogOut,
  Menu,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { AppView, AuthUser } from '../types/hireready';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: AuthUser | null;
  aiModeLabel: string;
  historyCount: number;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigate,
  user,
  aiModeLabel,
  historyCount,
  onOpenAuth,
  onOpenSettings,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigate = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="group flex items-center gap-2.5 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm transition group-hover:bg-indigo-700">
            <BriefcaseBusiness className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-base font-bold tracking-tight text-slate-900">
              HireReady
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
              AI Resume & Interview Coach
            </span>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 md:flex" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => navigate('workflow')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeView === 'workflow'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Practice Studio
          </button>

          <button
            type="button"
            onClick={() => navigate('history')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeView === 'history'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <History className="h-4 w-4" />
            History
            {historyCount > 0 && (
              <span className="font-mono-num rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-700">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('admin')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeView === 'admin'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Shield className="h-4 w-4" />
            Admin Panel
          </button>
        </nav>

        {/* Desktop Right Actions */}
        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
            title="Configure Gemini AI Engine"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
            <span>{aiModeLabel}</span>
          </button>

          {user && !user.isGuest ? (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              <span className="max-w-[140px] truncate text-xs font-semibold text-slate-800">
                {user.fullName || user.email}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="ml-1 rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              {user?.isGuest ? 'Guest Mode · Sign In' : 'Sign In'}
            </button>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-100 md:hidden"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Collapsible Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => navigate('workflow')}
              className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold ${
                activeView === 'workflow'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Practice Studio
            </button>

            <button
              type="button"
              onClick={() => navigate('history')}
              className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-sm font-semibold ${
                activeView === 'history'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <History className="h-4 w-4" />
                Session History
              </span>
              <span className="font-mono-num rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-700">
                {historyCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold ${
                activeView === 'admin'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Shield className="h-4 w-4" />
              Admin Panel
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenSettings();
              }}
              className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-700"
            >
              <span className="flex items-center gap-2.5">
                <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                AI Engine Settings
              </span>
              <span className="text-xs text-slate-500">{aiModeLabel}</span>
            </button>

            {user && !user.isGuest ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 px-3.5 text-sm font-semibold text-slate-700"
              >
                <span className="truncate">{user.fullName || user.email}</span>
                <span className="inline-flex items-center gap-1 text-rose-600">
                  <LogOut className="h-4 w-4" /> Sign Out
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth();
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white"
              >
                <LogIn className="h-4 w-4" />
                Sign In / Save Cloud History
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
