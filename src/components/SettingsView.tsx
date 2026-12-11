import { signOut } from 'firebase/auth';
import React, { useState } from 'react';
import { auth } from '../firebase';
import { t } from '../i18n';
import {
  joinClassByInviteCode,
  leaveCurrentClass,
  normalizeInviteCode,
  updateUserPreferences,
} from '../services/classdeskApi';
import type { ClassMember, ClassRoom, Language, UserProfile } from '../types';

interface SettingsViewProps {
  userProfile: UserProfile;
  classRoom: ClassRoom;
  myMember: ClassMember | undefined;
  lang: Language;
  onSetLang: (lang: Language) => void;
  isDark: boolean;
  onSetDark: (dark: boolean) => void;
  onClassChanged: (classId: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  userProfile,
  classRoom,
  myMember,
  lang,
  onSetLang,
  isDark,
  onSetDark,
  onClassChanged,
}) => {
  const [copied, setCopied] = useState(false);
  const [switchCode, setSwitchCode] = useState('');
  const [switchError, setSwitchError] = useState('');
  const [switching, setSwitching] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(classRoom.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const handleToggleNotify = async () => {
    await updateUserPreferences(userProfile.uid, {
      emailNotify: !userProfile.emailNotify,
    });
  };

  const handleSwitchClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user || !switchCode.trim()) return;
    setSwitching(true);
    setSwitchError('');
    try {
      const res = await joinClassByInviteCode(user, switchCode, userProfile.displayName);
      if (res.ok) {
        setSwitchCode('');
        onClassChanged(res.classId);
      } else {
        setSwitchError(t(lang, 'invalidInviteCode'));
      }
    } finally {
      setSwitching(false);
    }
  };

  const handleLeaveClass = async () => {
    await leaveCurrentClass(userProfile.uid, classRoom.id);
    onClassChanged('');
  };

  return (
    <>
      <section className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg">
          {t(lang, 'settingsTitle')}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {t(lang, 'settingsSubtitle')}
        </p>
      </section>

      {/* Profile Card */}
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          {userProfile.photoURL ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.displayName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center font-headline text-headline-md">
              {(userProfile.displayName || 'S').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="flex flex-col">
            <span className="font-title text-title-md">{userProfile.displayName}</span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {userProfile.email} · {myMember?.role === 'admin' ? t(lang, 'roleAdmin') : t(lang, 'roleStudent')}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-md bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container font-label text-label-sm hover:opacity-90 transition"
        >
          <span className="material-symbols-outlined text-[18px]">logout</span>
          <span>{t(lang, 'signOutBtn')}</span>
        </button>
      </section>

      {/* Preferences */}
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
        <h2 className="font-headline text-headline-md">{t(lang, 'preferencesSection')}</h2>

        {/* Language */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <span className="font-label text-label-lg">{t(lang, 'languageLabel')}</span>
          <div className="inline-flex p-1 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high">
            <button
              type="button"
              onClick={() => onSetLang('en')}
              className={`px-gutter-lg py-gutter-xs rounded-sm font-label text-label-sm transition ${
                lang === 'en'
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onSetLang('th')}
              className={`px-gutter-lg py-gutter-xs rounded-sm font-label text-label-sm transition ${
                lang === 'th'
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              ไทย
            </button>
          </div>
        </div>

        {/* Theme */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <span className="font-label text-label-lg">{t(lang, 'themeLabel')}</span>
          <div className="inline-flex p-1 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high">
            <button
              type="button"
              onClick={() => onSetDark(false)}
              className={`inline-flex items-center gap-1 px-gutter-lg py-gutter-xs rounded-sm font-label text-label-sm transition ${
                !isDark
                  ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                  : 'text-dark-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">light_mode</span>
              <span>{t(lang, 'themeLight')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSetDark(true)}
              className={`inline-flex items-center gap-1 px-gutter-lg py-gutter-xs rounded-sm font-label text-label-sm transition ${
                isDark
                  ? 'bg-dark-surface-container-lowest text-dark-on-surface shadow-sm'
                  : 'text-light-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">dark_mode</span>
              <span>{t(lang, 'themeDark')}</span>
            </button>
          </div>
        </div>

        {/* Notifications Toggle */}
        <div className="flex items-center justify-between gap-gutter-md p-gutter-lg rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg">{t(lang, 'notificationsToggleLabel')}</span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t(lang, 'notificationsToggleDesc')}
            </span>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={userProfile.emailNotify}
              onChange={() => void handleToggleNotify()}
              className="sr-only peer"
            />
            <div className="w-11 h-6 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest peer-checked:bg-light-primary dark:peer-checked:bg-dark-primary after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-light-on-primary dark:after:bg-dark-on-primary after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:after:translate-x-5" />
          </label>
        </div>
      </section>

      {/* Class Membership */}
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
        <h2 className="font-headline text-headline-md">{t(lang, 'classMembershipSection')}</h2>

        <div className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-lg rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t(lang, 'currentClassLabel')}
            </span>
            <span className="font-title text-title-md">
              {classRoom.name} · <span className="font-mono">{classRoom.inviteCode}</span>
            </span>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="px-gutter-md py-gutter-xs rounded-md bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm"
            >
              {copied ? t(lang, 'copied') : t(lang, 'inviteCodeCopy')}
            </button>
            <button
              type="button"
              onClick={() => void handleLeaveClass()}
              className="px-gutter-md py-gutter-xs rounded-md bg-light-surface-container text-light-error dark:bg-dark-surface-container dark:text-dark-error font-label text-label-sm"
            >
              {t(lang, 'leaveClassBtn')}
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleSwitchClass(e)} className="flex flex-col gap-gutter-sm">
          <label htmlFor="switch-class-code" className="font-label text-label-lg">
            {t(lang, 'switchClassLabel')}
          </label>
          <div className="flex flex-wrap gap-gutter-sm">
            <input
              id="switch-class-code"
              type="text"
              value={switchCode}
              onChange={(e) => setSwitchCode(normalizeInviteCode(e.target.value))}
              placeholder={t(lang, 'inviteCodePlaceholder')}
              className="flex-1 min-w-[180px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-sm font-mono text-body-md uppercase focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
            <button
              type="submit"
              disabled={switching || switchCode.length < 4}
              className="px-gutter-lg py-gutter-sm rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-50"
            >
              {t(lang, 'joinClassBtn')}
            </button>
          </div>
          {switchError && (
            <p className="font-body text-body-md text-light-error dark:text-dark-error">
              {switchError}
            </p>
          )}
        </form>
      </section>
    </>
  );
};
