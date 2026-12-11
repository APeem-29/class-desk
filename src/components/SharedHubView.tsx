import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { t } from '../i18n';
import {
  addShareComment,
  createShareItem,
  deleteShareComment,
  deleteShareItem,
  isValidDriveUrl,
} from '../services/classdeskApi';
import type {
  ClassMember,
  CommentItem,
  Language,
  ShareAudience,
  ShareItem,
  TaskItem,
} from '../types';
import { formatRelativeTimestamp } from '../utils/taskHelpers';

interface SharedHubViewProps {
  classId: string;
  uid: string;
  displayName: string;
  isAdmin: boolean;
  shares: ShareItem[];
  tasks: TaskItem[];
  members: ClassMember[];
  lang: Language;
  prelinkedTask?: TaskItem | null;
  onClearPrelinkedTask: () => void;
  onOpenTask: (taskId: string) => void;
}

const ShareCommentsThread: React.FC<{
  classId: string;
  share: ShareItem;
  uid: string;
  displayName: string;
  isAdmin: boolean;
  lang: Language;
}> = ({ classId, share, uid, displayName, isAdmin, lang }) => {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    const path = `classes/${classId}/shares/${share.id}/comments`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setComments(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommentItem, 'id'>),
          })),
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [classId, share.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || posting) return;
    setPosting(true);
    try {
      await addShareComment({
        classId,
        shareId: share.id,
        shareTitle: share.title,
        shareAuthorId: share.authorId,
        uid,
        authorName: displayName,
        text,
      });
      setText('');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="pt-gutter-md border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-col gap-gutter-sm">
      {comments.map((c) => (
        <div
          key={c.id}
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high p-gutter-md flex items-start justify-between gap-gutter-sm"
        >
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm">{c.authorName}</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {formatRelativeTimestamp(c.createdAt, lang)}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              {c.text}
            </p>
          </div>
          {(c.authorId === uid || isAdmin) && (
            <button
              type="button"
              onClick={() => void deleteShareComment(classId, share.id, c.id)}
              aria-label="Delete comment"
              className="text-light-on-surface-variant hover:text-light-error dark:text-dark-on-surface-variant dark:hover:text-dark-error shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>
      ))}

      <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-gutter-sm">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t(lang, 'writeCommentPlaceholder')}
          maxLength={1000}
          className="flex-1 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-md py-gutter-sm font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
        />
        <button
          type="submit"
          disabled={posting || !text.trim()}
          className="px-gutter-lg py-gutter-sm rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-50"
        >
          {t(lang, 'postComment')}
        </button>
      </form>
    </div>
  );
};

export const SharedHubView: React.FC<SharedHubViewProps> = ({
  classId,
  uid,
  displayName,
  isAdmin,
  shares,
  tasks,
  members,
  lang,
  prelinkedTask,
  onClearPrelinkedTask,
  onOpenTask,
}) => {
  const [composerOpen, setComposerOpen] = useState(Boolean(prelinkedTask));
  const [title, setTitle] = useState(prelinkedTask ? `${prelinkedTask.title}` : '');
  const [driveUrl, setDriveUrl] = useState('');
  const [description, setDescription] = useState('');
  const [taskId, setTaskId] = useState(prelinkedTask?.id || '');
  const [audience, setAudience] = useState<ShareAudience>('class');
  const [recipientIds, setRecipientIds] = useState<string[]>([]);
  const [urlError, setUrlError] = useState('');
  const [saving, setSaving] = useState(false);

  const [audienceFilter, setAudienceFilter] = useState<'all' | 'class' | 'selected'>('all');
  const [expandedShareId, setExpandedShareId] = useState<string | null>(null);

  useEffect(() => {
    if (prelinkedTask) {
      setComposerOpen(true);
      setTaskId(prelinkedTask.id);
      setTitle(prelinkedTask.title);
    }
  }, [prelinkedTask]);

  const classmates = members.filter((m) => m.uid !== uid);

  const toggleRecipient = (targetUid: string) => {
    setRecipientIds((prev) =>
      prev.includes(targetUid) ? prev.filter((id) => id !== targetUid) : [...prev, targetUid],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError('');
    if (!isValidDriveUrl(driveUrl)) {
      setUrlError(t(lang, 'driveUrlError'));
      return;
    }
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await createShareItem({
        classId,
        uid,
        authorName: displayName,
        taskId: taskId || undefined,
        title,
        description,
        driveUrl: driveUrl.trim(),
        audience,
        recipientIds,
      });
      setTitle('');
      setDriveUrl('');
      setDescription('');
      setTaskId('');
      setAudience('class');
      setRecipientIds([]);
      setComposerOpen(false);
      onClearPrelinkedTask();
    } finally {
      setSaving(false);
    }
  };

  const visibleShares = shares.filter((s) => {
    if (audienceFilter === 'class') return s.audience === 'class';
    if (audienceFilter === 'selected') return s.audience === 'selected';
    return true;
  });

  return (
    <>
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-balance">
            {t(lang, 'sharedHubTitle')}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t(lang, 'sharedHubSubtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setComposerOpen((o) => !o);
            if (composerOpen) onClearPrelinkedTask();
          }}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary shadow-sm hover:opacity-90 transition whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {composerOpen ? 'close' : 'add_link'}
          </span>
          <span className="font-label text-label-lg">
            {composerOpen ? t(lang, 'cancel') : t(lang, 'shareWorkBtn')}
          </span>
        </button>
      </section>

      {/* Composer Form */}
      {composerOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-lg"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="share-title" className="font-label text-label-lg">
                {t(lang, 'driveLinkTitleLabel')}
              </label>
              <input
                id="share-title"
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t(lang, 'driveLinkTitlePlaceholder')}
                className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="share-task" className="font-label text-label-lg">
                {t(lang, 'linkedTaskLabel')}
              </label>
              <select
                id="share-task"
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
              >
                <option value="">{t(lang, 'noLinkedTask')}</option>
                {tasks
                  .filter((tk) => tk.visibility === 'class')
                  .map((tk) => (
                    <option key={tk.id} value={tk.id}>
                      {tk.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="share-url" className="font-label text-label-lg">
              {t(lang, 'driveUrlLabel')}
            </label>
            <input
              id="share-url"
              type="url"
              required
              maxLength={500}
              value={driveUrl}
              onChange={(e) => {
                setDriveUrl(e.target.value);
                setUrlError('');
              }}
              placeholder={t(lang, 'driveUrlPlaceholder')}
              className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-mono text-mono-sm focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
            {urlError && (
              <p className="font-body text-body-md text-light-error dark:text-dark-error">
                {urlError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="share-desc" className="font-label text-label-lg">
              {t(lang, 'descriptionLabel')}
            </label>
            <textarea
              id="share-desc"
              rows={2}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
          </div>

          {/* Audience Picker */}
          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-lg">{t(lang, 'audienceLabel')}</span>
            <div className="flex flex-wrap gap-gutter-sm">
              <button
                type="button"
                onClick={() => setAudience('class')}
                className={`px-gutter-lg py-gutter-sm rounded-md font-label text-label-sm transition ${
                  audience === 'class'
                    ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-high'
                }`}
              >
                {t(lang, 'audienceClass')}
              </button>
              <button
                type="button"
                onClick={() => setAudience('selected')}
                className={`px-gutter-lg py-gutter-sm rounded-md font-label text-label-sm transition ${
                  audience === 'selected'
                    ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-high'
                }`}
              >
                {t(lang, 'audienceSelected')}
              </button>
            </div>

            {audience === 'selected' && (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high p-gutter-md flex flex-col gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t(lang, 'selectFriendsLabel')}
                </span>
                {classmates.length === 0 ? (
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    No other classmates in this class yet.
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-gutter-sm">
                    {classmates.map((m) => {
                      const picked = recipientIds.includes(m.uid);
                      return (
                        <button
                          key={m.uid}
                          type="button"
                          onClick={() => toggleRecipient(m.uid)}
                          className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition ${
                            picked
                              ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                              : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            {picked ? 'check' : 'person'}
                          </span>
                          <span>{m.displayName}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-gutter-sm">
            <button
              type="submit"
              disabled={saving || !title.trim() || !driveUrl.trim()}
              className="px-gutter-xl py-gutter-md rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg shadow-sm hover:opacity-90 disabled:opacity-50"
            >
              {saving ? t(lang, 'saving') : t(lang, 'postShare')}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-gutter-sm">
        {(
          [
            { id: 'all', label: t(lang, 'filterAllShares') },
            { id: 'class', label: t(lang, 'filterClassShares') },
            { id: 'selected', label: t(lang, 'filterSelectedShares') },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setAudienceFilter(f.id)}
            className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition ${
              audienceFilter === f.id
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-high'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Shares List */}
      {visibleShares.length === 0 ? (
        <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {t(lang, 'noSharesYet')}
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {visibleShares.map((share) => {
            const linkedTask = share.taskId ? tasks.find((tk) => tk.id === share.taskId) : undefined;
            const canDelete = share.authorId === uid || isAdmin;
            const isExpanded = expandedShareId === share.id;
            return (
              <article
                key={share.id}
                className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-md"
              >
                <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                        {share.audience === 'class'
                          ? t(lang, 'sharedWithClass')
                          : t(lang, 'sharedWithSelected', { n: share.recipientIds.length })}
                      </span>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">·</span>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {share.authorName}
                      </span>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">·</span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatRelativeTimestamp(share.createdAt, lang)}
                      </span>
                    </div>
                    <h2 className="font-headline text-headline-md">{share.title}</h2>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void deleteShareItem(classId, share.id)}
                      aria-label={t(lang, 'deleteBtn')}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/50 dark:text-dark-on-surface-variant dark:hover:text-dark-error transition"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  )}
                </header>

                {share.description && (
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty whitespace-pre-line">
                    {share.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <a
                      href={share.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-md bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm hover:opacity-90 transition"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
                      <span>{t(lang, 'openDriveLink')}</span>
                    </a>

                    {linkedTask && (
                      <button
                        type="button"
                        onClick={() => onOpenTask(linkedTask.id)}
                        className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high font-label text-label-sm hover:opacity-85"
                      >
                        <span className="material-symbols-outlined text-[16px]">task_alt</span>
                        <span className="truncate max-w-[200px]">{linkedTask.title}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedShareId(isExpanded ? null : share.id)}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high font-label text-label-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">chat_bubble_outline</span>
                    <span>{t(lang, 'comments')}</span>
                  </button>
                </div>

                {isExpanded && (
                  <ShareCommentsThread
                    classId={classId}
                    share={share}
                    uid={uid}
                    displayName={displayName}
                    isAdmin={isAdmin}
                    lang={lang}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
};
