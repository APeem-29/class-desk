import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { t } from '../i18n';
import {
  addTaskComment,
  deleteTask,
  deleteTaskComment,
  getMemberName,
  setMyTaskStatus,
  toggleTaskPin,
} from '../services/classdeskApi';
import type {
  ClassMember,
  CommentItem,
  Language,
  Subject,
  TaskItem,
  TaskStatus,
} from '../types';
import {
  formatDueShort,
  formatRelativeTimestamp,
  getEffectiveStatus,
  getSubjectById,
} from '../utils/taskHelpers';

interface TaskDetailViewProps {
  classId: string;
  uid: string;
  displayName: string;
  isAdmin: boolean;
  task: TaskItem | undefined;
  subjects: Subject[];
  members: ClassMember[];
  progressMap: Record<string, TaskStatus>;
  lang: Language;
  isDark: boolean;
  onToggleTheme: () => void;
  onBack: () => void;
  onEdit: (task: TaskItem) => void;
  onShareWork: (task: TaskItem) => void;
}

export const TaskDetailView: React.FC<TaskDetailViewProps> = ({
  classId,
  uid,
  displayName,
  isAdmin,
  task,
  subjects,
  members,
  progressMap,
  lang,
  isDark,
  onToggleTheme,
  onBack,
  onEdit,
  onShareWork,
}) => {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    if (!task) return;
    const path = `classes/${classId}/tasks/${task.id}/comments`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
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
  }, [classId, task?.id]);

  if (!task) {
    return (
      <div className="min-h-screen bg-light-surface dark:bg-dark-surface flex items-center justify-center p-gutter-xl">
        <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
          <p className="font-body text-body-md">Task not found.</p>
          <button
            type="button"
            onClick={onBack}
            className="px-gutter-lg py-gutter-sm rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm"
          >
            {t(lang, 'backToTasks')}
          </button>
        </div>
      </div>
    );
  }

  const subj = getSubjectById(subjects, task.subjectId);
  const effStatus = getEffectiveStatus(task, progressMap);
  const canEdit = task.ownerId === uid || (isAdmin && task.visibility === 'class');
  const canDelete = canEdit;
  const ownerName = getMemberName(members, task.ownerId);

  const handleStatusChange = async (next: TaskStatus) => {
    setBusyAction(true);
    try {
      await setMyTaskStatus(classId, task.id, uid, task.visibility, next);
    } finally {
      setBusyAction(false);
    }
  };

  const handleTogglePin = async () => {
    setBusyAction(true);
    try {
      await toggleTaskPin(classId, task.id, !task.pinned);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteTask = async () => {
    setBusyAction(true);
    try {
      await deleteTask(classId, task.id);
      onBack();
    } finally {
      setBusyAction(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || posting) return;
    setPosting(true);
    try {
      await addTaskComment({
        classId,
        taskId: task.id,
        taskTitle: task.title,
        taskVisibility: task.visibility,
        taskOwnerId: task.ownerId,
        uid,
        authorName: displayName,
        text: commentText,
      });
      setCommentText('');
    } finally {
      setPosting(false);
    }
  };

  const statusLabel = (s: TaskStatus) =>
    s === 'done' ? t(lang, 'done') : s === 'in-progress' ? t(lang, 'inProgress') : t(lang, 'todo');

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface pb-section">
      {/* Contextual Detail Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm px-page-margin lg:px-section py-gutter-lg flex items-center justify-between gap-gutter-md max-w-3xl w-full mx-auto">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onBack}
            aria-label={t(lang, 'backToTasks')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
          </button>
          <span className="font-headline text-title-md">{t(lang, 'taskDetail')}</span>
        </div>

        <div className="flex items-center gap-gutter-sm">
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

          {isAdmin && task.visibility === 'class' && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleTogglePin()}
              aria-label={task.pinned ? t(lang, 'unpinAnnouncement') : t(lang, 'pinAnnouncement')}
              title={task.pinned ? t(lang, 'unpinAnnouncement') : t(lang, 'pinAnnouncement')}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-full transition ${
                task.pinned
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                style={task.pinned ? { fontVariationSettings: "'FILL' 1" } : undefined}
              >
                push_pin
              </span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={t(lang, 'editTask')}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">edit</span>
            </button>
          )}

          {canDelete && !confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label={t(lang, 'deleteTask')}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-error dark:bg-dark-surface-container-high dark:text-dark-error hover:bg-light-error-container dark:hover:bg-dark-error-container transition"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">delete</span>
            </button>
          )}
        </div>
      </header>

      {/* Detail Content */}
      <main className="w-full max-w-3xl mx-auto px-page-margin lg:px-section flex flex-col gap-gutter-xl">
        {confirmDelete && (
          <div className="rounded-xl bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
            <span className="font-label text-label-lg">{t(lang, 'confirmDeleteTask')}</span>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-gutter-md py-gutter-xs rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleDeleteTask()}
                className="px-gutter-md py-gutter-xs rounded-md bg-light-error text-light-on-error dark:bg-dark-error dark:text-dark-on-error font-label text-label-sm"
              >
                {t(lang, 'deleteTask')}
              </button>
            </div>
          </div>
        )}

        {/* Task Overview Card */}
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: subj.color }}
                  aria-hidden="true"
                />
                <span className="font-label text-label-sm">{subj.name}</span>
              </span>
              <span className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant font-label text-label-sm">
                {t(lang, task.type)}
              </span>
              <span
                className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                  task.priority === 'high'
                    ? 'bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container'
                    : 'bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant'
                }`}
              >
                {t(lang, task.priority)}
              </span>
            </div>

            <span className="px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm">
              {task.visibility === 'class' ? t(lang, 'classTask') : t(lang, 'privateTask')}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-display text-display-lg-mobile md:text-headline-lg text-balance">
              {task.title}
            </h1>
            <div className="flex flex-wrap items-center gap-gutter-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm tabular-nums">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">event</span>
                {t(lang, 'dueLabel')} {formatDueShort(task.dueDate, lang)}
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">pending_actions</span>
                {task.visibility === 'class' ? t(lang, 'myProgress') : t(lang, 'statusLabel')}: {statusLabel(effStatus)}
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">person</span>
                {ownerName}
              </span>
            </div>
          </div>

          {task.description && (
            <p className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface text-pretty max-w-prose whitespace-pre-line">
              {task.description}
            </p>
          )}

          {/* Status Selector + Share My Work CTA */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-md">
              <button
                type="button"
                onClick={() => onShareWork(task)}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary shadow-sm hover:opacity-90 active:scale-95 transition"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">share</span>
                <span className="font-label text-label-lg">{t(lang, 'shareMyWork')}</span>
              </button>

              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  void handleStatusChange(effStatus === 'done' ? 'in-progress' : 'done')
                }
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-md bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container hover:opacity-90 active:scale-95 transition"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
                <span className="font-label text-label-lg">
                  {effStatus === 'done' ? t(lang, 'reopenTask') : t(lang, 'markDone')}
                </span>
              </button>
            </div>

            {/* Granular Status Switch */}
            <div className="inline-flex items-center p-1 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high">
              {(['todo', 'in-progress', 'done'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleStatusChange(st)}
                  className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition whitespace-nowrap ${
                    effStatus === st
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {statusLabel(st)}
                </button>
              ))}
            </div>
          </div>
        </article>

        {/* Comments Section */}
        <section aria-labelledby="comments-heading" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 id="comments-heading" className="font-headline text-headline-md">
              {t(lang, 'comments')}
            </h2>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {t(lang, 'repliesCount', { n: comments.length })}
            </span>
          </div>

          {comments.length === 0 ? (
            <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t(lang, 'noCommentsYet')}
            </div>
          ) : (
            comments.map((comment) => {
              const letter = (comment.authorName || 'S').charAt(0).toUpperCase();
              const canDelComment = comment.authorId === uid || isAdmin;
              return (
                <div
                  key={comment.id}
                  className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm flex gap-gutter-md"
                >
                  <div className="w-9 h-9 rounded-full bg-light-surface-variant text-light-on-surface-variant dark:bg-dark-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center font-headline text-label-lg shrink-0">
                    <span>{letter}</span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-label text-label-lg truncate">{comment.authorName}</span>
                      <div className="flex items-center gap-gutter-sm shrink-0">
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatRelativeTimestamp(comment.createdAt, lang)}
                        </span>
                        {canDelComment && (
                          <button
                            type="button"
                            onClick={() => void deleteTaskComment(classId, task.id, comment.id)}
                            aria-label="Delete comment"
                            className="text-light-on-surface-variant hover:text-light-error dark:text-dark-on-surface-variant dark:hover:text-dark-error"
                          >
                            <span className="material-symbols-outlined text-[16px]">close</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                      {comment.text}
                    </p>
                  </div>
                </div>
              );
            })
          )}

          {/* Add Comment Form */}
          <form
            onSubmit={(e) => void handlePostComment(e)}
            className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md shadow-sm flex items-center gap-gutter-sm"
          >
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={t(lang, 'writeCommentPlaceholder')}
              aria-label={t(lang, 'writeCommentPlaceholder')}
              maxLength={1000}
              className="flex-1 bg-transparent border-0 text-light-on-surface dark:text-dark-on-surface placeholder-light-on-surface-variant dark:placeholder-dark-on-surface-variant font-body text-body-md focus:ring-0"
            />
            <button
              type="submit"
              disabled={posting || !commentText.trim()}
              className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 transition disabled:opacity-50"
            >
              {t(lang, 'postComment')}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};
