import { signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import React, { useEffect, useState } from 'react';
import { auth, googleProvider } from '../firebase';
import { t } from '../i18n';
import {
  createNewClass,
  fetchMyCreatedClasses,
  joinClassByInviteCode,
  normalizeInviteCode,
} from '../services/classdeskApi';
import type { Language } from '../types';

interface AuthGateProps {
  user: User | null;
  lang: Language;
  onToggleLang: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onClassJoined: (classId: string) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  user,
  lang,
  onToggleLang,
  isDark,
  onToggleTheme,
  onClassJoined,
}) => {
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');

  const [className, setClassName] = useState('M.5/2 · ห้อง 5/2');
  const [newCode, setNewCode] = useState('M52-2026');
  const [seedSamples, setSeedSamples] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [myClasses, setMyClasses] = useState<{ id: string; name: string; inviteCode: string }[]>([]);

  useEffect(() => {
    if (!user) return;
    void fetchMyCreatedClasses(user.uid).then(setMyClasses);
  }, [user]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setJoining(true);
    setJoinError('');
    try {
      const res = await joinClassByInviteCode(user, inviteCode);
      if (res.ok) {
        onClassJoined(res.classId);
      } else {
        setJoinError(t(lang, 'invalidInviteCode'));
      }
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Unable to join class');
    } finally {
      setJoining(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreating(true);
    setCreateError('');
    try {
      const res = await createNewClass({
        user,
        className,
        inviteCode: newCode,
        seedSamples,
      });
      if (res.ok) {
        onClassJoined(res.classId);
      } else {
        setCreateError(
          res.reason === 'code-taken' ? t(lang, 'inviteCodeTaken') : 'Please enter valid class details.',
        );
      }
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create class');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-4xl mx-auto px-page-margin lg:px-section py-gutter-lg flex items-center justify-between">
        <div className="flex items-center gap-gutter-md">
          <div className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">school</span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md">ClassDesk</span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Classroom Workspace
            </span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onToggleLang}
            className="px-gutter-md py-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition whitespace-nowrap"
          >
            {lang === 'en' ? 'ไทย' : 'EN'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition"
          >
            <span className="material-symbols-outlined text-[20px]">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
          {user && (
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="px-gutter-md py-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface"
            >
              {t(lang, 'signOutBtn')}
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-page-margin lg:px-section py-gutter-xl flex items-center justify-center">
        {!user ? (
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-sm">
              <div className="w-12 h-12 rounded-xl bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px]" aria-hidden="true">menu_book</span>
              </div>
              <h1 className="font-display text-display-lg-mobile md:text-headline-lg text-balance">
                {t(lang, 'signInTitle')}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                {t(lang, 'signInSubtitle')}
              </p>
            </div>

            {authError && (
              <div className="rounded-lg bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container p-gutter-md font-body text-body-md">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={authBusy}
              className="w-full inline-flex items-center justify-center gap-gutter-md px-gutter-xl py-gutter-md rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary shadow-sm hover:opacity-90 active:scale-[0.99] transition font-label text-label-lg disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">login</span>
              <span>{authBusy ? t(lang, 'signingIn') : t(lang, 'signInWithGoogle')}</span>
            </button>

            <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center">
              {t(lang, 'googleOnlyNote')}
            </p>
          </div>
        ) : (
          <div className="w-full max-w-3xl flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-balance">
                {t(lang, 'joinClassTitle')}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t(lang, 'joinClassSubtitle')}
              </p>
            </div>

            {myClasses.length > 0 && (
              <section className="rounded-xl bg-light-surface-variant dark:bg-dark-surface-container-high p-gutter-lg flex flex-col gap-gutter-sm">
                <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                  Your created classes
                </span>
                <div className="flex flex-wrap gap-gutter-sm">
                  {myClasses.map((cls) => (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => void joinClassByInviteCode(user, cls.inviteCode).then((r) => r.ok && onClassJoined(r.classId))}
                      className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-sm hover:opacity-90 transition font-label text-label-sm"
                    >
                      <span>{cls.name}</span>
                      <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                        {cls.inviteCode}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
              {/* Join by Invite Code */}
              <form
                onSubmit={(e) => void handleJoin(e)}
                className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg"
              >
                <div className="flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary" aria-hidden="true">key</span>
                    <h2 className="font-headline text-headline-md">{t(lang, 'joinClassBtn')}</h2>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="join-invite-code" className="font-label text-label-lg">
                      {t(lang, 'inviteCodeLabel')}
                    </label>
                    <input
                      id="join-invite-code"
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(normalizeInviteCode(e.target.value))}
                      placeholder={t(lang, 'inviteCodePlaceholder')}
                      required
                      className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-mono text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary uppercase"
                    />
                  </div>

                  {joinError && (
                    <p className="font-body text-body-md text-light-error dark:text-dark-error">
                      {joinError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={joining || inviteCode.length < 4}
                  className="w-full py-gutter-md px-gutter-lg rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg shadow-sm hover:opacity-90 transition disabled:opacity-50"
                >
                  {joining ? t(lang, 'joining') : t(lang, 'joinClassBtn')}
                </button>
              </form>

              {/* Create New Class */}
              <form
                onSubmit={(e) => void handleCreate(e)}
                className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg"
              >
                <div className="flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-[20px] text-light-secondary dark:text-dark-secondary" aria-hidden="true">add_business</span>
                    <h2 className="font-headline text-headline-md">{t(lang, 'createClassBtn')}</h2>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="new-class-name" className="font-label text-label-lg">
                      {t(lang, 'classNameLabel')}
                    </label>
                    <input
                      id="new-class-name"
                      type="text"
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      placeholder={t(lang, 'classNamePlaceholder')}
                      required
                      maxLength={80}
                      className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-secondary dark:focus:ring-dark-secondary"
                    />
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="new-class-code" className="font-label text-label-lg">
                      {t(lang, 'newInviteCodeLabel')}
                    </label>
                    <input
                      id="new-class-code"
                      type="text"
                      value={newCode}
                      onChange={(e) => setNewCode(normalizeInviteCode(e.target.value))}
                      placeholder="M52-2026"
                      required
                      minLength={4}
                      maxLength={24}
                      className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-mono text-body-md focus:ring-2 focus:ring-light-secondary dark:focus:ring-dark-secondary uppercase"
                    />
                  </div>

                  <label className="flex items-center gap-gutter-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={seedSamples}
                      onChange={(e) => setSeedSamples(e.target.checked)}
                      className="rounded text-light-secondary focus:ring-light-secondary"
                    />
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {t(lang, 'seedSamplesLabel')}
                    </span>
                  </label>

                  {createError && (
                    <p className="font-body text-body-md text-light-error dark:text-dark-error">
                      {createError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={creating || newCode.length < 4 || !className.trim()}
                  className="w-full py-gutter-md px-gutter-lg rounded-md bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary font-label text-label-lg shadow-sm hover:opacity-90 transition disabled:opacity-50"
                >
                  {creating ? t(lang, 'creating') : t(lang, 'createClassBtn')}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
