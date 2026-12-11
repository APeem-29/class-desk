import React, { useState } from 'react';
import { t } from '../i18n';
import type { ClassMember, ClassRoom, Language, RouteView, UserProfile } from '../types';

interface AppShellProps {
  route: RouteView;
  onNavigate: (route: RouteView) => void;
  userProfile: UserProfile;
  classRoom: ClassRoom;
  myMember: ClassMember | undefined;
  unreadNotifications: number;
  lang: Language;
  onToggleLang: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  route,
  onNavigate,
  userProfile,
  classRoom,
  myMember,
  unreadNotifications,
  lang,
  onToggleLang,
  isDark,
  onToggleTheme,
  children,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const isAdmin = myMember?.role === 'admin';

  const navItems: { id: RouteView; icon: string; label: string; badge?: number; adminOnly?: boolean }[] = [
    { id: 'home', icon: 'home', label: t(lang, 'navHome') },
    { id: 'tasks', icon: 'task_alt', label: t(lang, 'navTasks') },
    { id: 'shared', icon: 'folder_shared', label: t(lang, 'navShared') },
    { id: 'chat', icon: 'chat_bubble', label: t(lang, 'navChat') },
    { id: 'notifications', icon: 'notifications', label: t(lang, 'navNotifications'), badge: unreadNotifications },
    { id: 'settings', icon: 'settings', label: t(lang, 'navSettings') },
    { id: 'admin', icon: 'admin_panel_settings', label: t(lang, 'navAdmin'), adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdmin);
  const activeNavId: RouteView =
    route === 'task-detail' || route === 'task-form' ? 'tasks' : route;
  const initialLetter = (userProfile.displayName || 'S').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-xl justify-between">
        <div className="flex flex-col gap-section">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-gutter-md text-left"
          >
            <div className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">school</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                ClassDesk
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {classRoom.name}
              </span>
            </div>
          </button>

          {/* Primary Navigation */}
          <nav aria-label="Primary" className="flex flex-col gap-gutter-xs">
            {visibleNav.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md rounded-md transition duration-150 text-left ${
                    isActive
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <span className="flex items-center gap-gutter-md min-w-0">
                    <span
                      className="material-symbols-outlined text-[20px] shrink-0"
                      style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="font-label text-label-lg truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono text-mono-sm tabular-nums px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-light-on-primary/20 text-light-on-primary dark:bg-dark-on-primary/20 dark:text-dark-on-primary'
                          : 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary dark:text-dark-on-primary'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Student Profile Footer */}
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="flex items-center gap-gutter-md pt-gutter-lg text-left hover:opacity-85 transition"
        >
          {userProfile.photoURL ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.displayName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center font-headline text-label-lg shrink-0">
              <span>{initialLetter}</span>
            </div>
          )}
          <div className="flex flex-col min-w-0">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
              {userProfile.displayName}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {isAdmin ? t(lang, 'roleAdmin') : t(lang, 'roleStudent')}
            </span>
          </div>
        </button>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-section">
        {/* Top App Bar */}
        <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm px-page-margin lg:px-section py-gutter-lg flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md lg:hidden min-w-0">
            <div className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">school</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md truncate">ClassDesk</span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {classRoom.name}
              </span>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-gutter-sm min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {classRoom.name} · <span className="font-mono text-mono-sm">{classRoom.inviteCode}</span>
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              aria-label="Switch language"
              className="inline-flex items-center justify-center h-10 px-gutter-md rounded-full bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition font-label text-label-sm whitespace-nowrap"
            >
              {lang === 'en' ? 'ไทย' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle dark mode"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition"
            >
              <span className="material-symbols-outlined text-[20px]">
                {isDark ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label="Notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              {unreadNotifications > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Profile & settings"
              className="lg:hidden w-9 h-9 rounded-full overflow-hidden bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center font-headline text-label-lg shrink-0"
            >
              {userProfile.photoURL ? (
                <img
                  src={userProfile.photoURL}
                  alt={userProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 object-cover"
                />
              ) : (
                <span>{initialLetter}</span>
              )}
            </button>
          </div>
        </header>

        <main className="w-full max-w-5xl mx-auto px-page-margin lg:px-section flex flex-col gap-gutter-xl">
          {children}
        </main>
      </div>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/40 flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-gutter-sm">
              <span className="font-headline text-headline-md">{t(lang, 'navMore')}</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center bg-light-surface-container-low dark:bg-dark-surface-container-high"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onNavigate('notifications');
              }}
              className="flex items-center justify-between px-gutter-lg py-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high"
            >
              <span className="flex items-center gap-gutter-md font-label text-label-lg">
                <span className="material-symbols-outlined text-[20px]">notifications</span>
                {t(lang, 'navNotifications')}
              </span>
              {unreadNotifications > 0 && (
                <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onNavigate('settings');
              }}
              className="flex items-center gap-gutter-md px-gutter-lg py-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[20px]">settings</span>
              {t(lang, 'navSettings')}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onNavigate('admin');
                }}
                className="flex items-center gap-gutter-md px-gutter-lg py-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high font-label text-label-lg"
              >
                <span className="material-symbols-outlined text-[20px]">admin_panel_settings</span>
                {t(lang, 'navAdmin')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-lg px-gutter-sm py-gutter-sm"
      >
        <div className="grid grid-cols-5 items-center">
          {(
            [
              { id: 'home', icon: 'home', label: t(lang, 'navHome') },
              { id: 'tasks', icon: 'task_alt', label: t(lang, 'navTasks') },
              { id: 'shared', icon: 'folder_shared', label: t(lang, 'navSharedShort') },
              { id: 'chat', icon: 'chat_bubble', label: t(lang, 'navChat') },
            ] as const
          ).map((item) => {
            const isActive = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs ${
                  isActive
                    ? 'text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="font-label text-label-sm whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs ${
              route === 'notifications' || route === 'settings' || route === 'admin'
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">more_horiz</span>
            <span className="font-label text-label-sm whitespace-nowrap">{t(lang, 'navMore')}</span>
            {unreadNotifications > 0 && (
              <span className="absolute top-1 right-4 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary" />
            )}
          </button>
        </div>
      </nav>
    </div>
  );
};
