import React, { useState } from 'react';
import { t } from '../i18n';
import {
  createSubject,
  deleteShareItem,
  deleteSubject,
  deleteTask,
  removeClassMember,
  toggleTaskPin,
  updateClassDetails,
  updateMemberRole,
} from '../services/classdeskApi';
import type {
  ClassMember,
  ClassRoom,
  Language,
  ShareItem,
  Subject,
  TaskItem,
} from '../types';

interface AdminViewProps {
  uid: string;
  classRoom: ClassRoom;
  members: ClassMember[];
  subjects: Subject[];
  tasks: TaskItem[];
  shares: ShareItem[];
  lang: Language;
}

const SUBJECT_COLOR_PRESETS = [
  '#3B6E8C',
  '#7C4D8A',
  '#B85038',
  '#006A60',
  '#A66321',
  '#1E7B56',
  '#B25E09',
];

export const AdminView: React.FC<AdminViewProps> = ({
  uid,
  classRoom,
  members,
  subjects,
  tasks,
  shares,
  lang,
}) => {
  const [className, setClassName] = useState(classRoom.name);
  const [savingClass, setSavingClass] = useState(false);

  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjColor, setNewSubjColor] = useState(SUBJECT_COLOR_PRESETS[0]);
  const [addingSubj, setAddingSubj] = useState(false);

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || savingClass) return;
    setSavingClass(true);
    try {
      await updateClassDetails(classRoom.id, className);
    } finally {
      setSavingClass(false);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim() || addingSubj) return;
    setAddingSubj(true);
    try {
      await createSubject(classRoom.id, newSubjName, newSubjColor);
      setNewSubjName('');
    } finally {
      setAddingSubj(false);
    }
  };

  const classTasks = tasks.filter((item) => item.visibility === 'class');

  return (
    <>
      <section className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg">
          {t(lang, 'adminTitle')}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {t(lang, 'adminSubtitle')}
        </p>
      </section>

      {/* Class Details */}
      <form
        onSubmit={(e) => void handleSaveClass(e)}
        className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md">{t(lang, 'classSettingsCard')}</h2>
          <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
            {classRoom.inviteCode}
          </span>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            maxLength={80}
            required
            className="flex-1 min-w-[200px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-sm font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
          <button
            type="submit"
            disabled={savingClass || !className.trim()}
            className="px-gutter-lg py-gutter-sm rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-50"
          >
            {t(lang, 'saveClassBtn')}
          </button>
        </div>
      </form>

      {/* Subjects Management */}
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md">{t(lang, 'subjectsCard')}</h2>

        <div className="flex flex-wrap gap-gutter-sm">
          {subjects.map((subj) => (
            <div
              key={subj.id}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: subj.color }}
              />
              <span className="font-label text-label-sm">{subj.name}</span>
              <button
                type="button"
                onClick={() => void deleteSubject(classRoom.id, subj.id)}
                aria-label={`Delete ${subj.name}`}
                className="text-light-on-surface-variant hover:text-light-error"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={(e) => void handleAddSubject(e)} className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
          <input
            type="text"
            value={newSubjName}
            onChange={(e) => setNewSubjName(e.target.value)}
            placeholder={t(lang, 'subjectNamePlaceholder')}
            maxLength={40}
            className="flex-1 min-w-[180px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-sm font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
          <div className="flex items-center gap-1.5">
            {SUBJECT_COLOR_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setNewSubjColor(hex)}
                aria-label={`Select color ${hex}`}
                className={`w-6 h-6 rounded-full transition ${
                  newSubjColor === hex ? 'ring-2 ring-offset-2 ring-light-primary dark:ring-dark-primary' : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <button
            type="submit"
            disabled={addingSubj || !newSubjName.trim()}
            className="px-gutter-lg py-gutter-sm rounded-md bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary font-label text-label-sm disabled:opacity-50"
          >
            {t(lang, 'addSubjectBtn')}
          </button>
        </form>
      </section>

      {/* Members Management */}
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md">
          {t(lang, 'membersCard')} ({members.length})
        </h2>

        <div className="flex flex-col gap-gutter-sm">
          {members.map((m) => {
            const isSelf = m.uid === uid;
            return (
              <div
                key={m.uid}
                className="flex flex-wrap items-center justify-between gap-gutter-sm p-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high"
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <div className="w-8 h-8 rounded-full bg-light-surface-variant text-light-on-surface-variant dark:bg-dark-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center font-headline text-label-sm shrink-0">
                    {(m.displayName || 'S').charAt(0).toUpperCase()}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg truncate">{m.displayName}</span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {m.role === 'admin' ? t(lang, 'roleAdmin') : t(lang, 'roleStudent')}
                    </span>
                  </div>
                </div>

                {!isSelf && (
                  <div className="flex items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() =>
                        void updateMemberRole(
                          classRoom.id,
                          m.uid,
                          m.role === 'admin' ? 'student' : 'admin',
                        )
                      }
                      className="px-gutter-md py-gutter-xs rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-sm"
                    >
                      {m.role === 'admin' ? t(lang, 'makeStudent') : t(lang, 'makeAdmin')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeClassMember(classRoom.id, m.uid)}
                      className="px-gutter-md py-gutter-xs rounded-md bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container font-label text-label-sm"
                    >
                      {t(lang, 'removeMember')}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Pinned Announcements & Content Moderation */}
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md">{t(lang, 'contentModerationCard')}</h2>

        <div className="flex flex-col gap-gutter-sm">
          {classTasks.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-gutter-sm p-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high"
            >
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-title text-title-md truncate">{item.title}</span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t(lang, item.type)} · {item.pinned ? t(lang, 'pinnedStatus') : t(lang, 'unpinnedStatus')}
                </span>
              </div>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => void toggleTaskPin(classRoom.id, item.id, !item.pinned)}
                  className={`px-gutter-md py-gutter-xs rounded-md font-label text-label-sm ${
                    item.pinned
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low'
                  }`}
                >
                  {item.pinned ? t(lang, 'unpinAnnouncement') : t(lang, 'pinAnnouncement')}
                </button>
                <button
                  type="button"
                  onClick={() => void deleteTask(classRoom.id, item.id)}
                  className="px-gutter-md py-gutter-xs rounded-md bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container font-label text-label-sm"
                >
                  {t(lang, 'deleteBtn')}
                </button>
              </div>
            </div>
          ))}

          {shares.map((share) => (
            <div
              key={share.id}
              className="flex flex-wrap items-center justify-between gap-gutter-sm p-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high"
            >
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-title text-title-md truncate">{share.title}</span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t(lang, 'navShared')} · {share.authorName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void deleteShareItem(classRoom.id, share.id)}
                className="px-gutter-md py-gutter-xs rounded-md bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container font-label text-label-sm"
              >
                {t(lang, 'deleteBtn')}
              </button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
};
