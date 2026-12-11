import React, { useState } from 'react';
import { t } from '../i18n';
import { createTask, updateTask } from '../services/classdeskApi';
import type {
  Language,
  Subject,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TaskType,
  TaskVisibility,
} from '../types';

interface TaskFormViewProps {
  classId: string;
  uid: string;
  displayName: string;
  isAdmin: boolean;
  subjects: Subject[];
  existingTask?: TaskItem;
  lang: Language;
  isDark: boolean;
  onToggleTheme: () => void;
  onCancel: () => void;
  onSaved: (taskId: string) => void;
}

export const TaskFormView: React.FC<TaskFormViewProps> = ({
  classId,
  uid,
  displayName,
  isAdmin,
  subjects,
  existingTask,
  lang,
  isDark,
  onToggleTheme,
  onCancel,
  onSaved,
}) => {
  const defaultDue = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}T18:00`;
  };

  const [title, setTitle] = useState(existingTask?.title || '');
  const [subjectId, setSubjectId] = useState(existingTask?.subjectId || subjects[0]?.id || 'physics');
  const [type, setType] = useState<TaskType>(existingTask?.type || 'homework');
  const [dueDate, setDueDate] = useState(existingTask?.dueDate || defaultDue());
  const [status, setStatus] = useState<TaskStatus>(existingTask?.status || 'todo');
  const [priority, setPriority] = useState<TaskPriority>(existingTask?.priority || 'medium');
  const [description, setDescription] = useState(existingTask?.description || '');
  const [visibility, setVisibility] = useState<TaskVisibility>(existingTask?.visibility || 'class');
  const [pinned, setPinned] = useState<boolean>(existingTask?.pinned || false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const effectivePinned = visibility === 'class' && isAdmin ? pinned : false;
      if (existingTask) {
        await updateTask(classId, existingTask.id, {
          subjectId,
          title,
          type,
          dueDate,
          description,
          status,
          priority,
          visibility,
          pinned: effectivePinned,
        });
        onSaved(existingTask.id);
      } else {
        const id = await createTask(classId, uid, displayName, {
          subjectId,
          title,
          type,
          dueDate,
          description,
          status,
          priority,
          visibility,
          pinned: effectivePinned,
        });
        onSaved(id);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Focused Task Flow Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm px-page-margin lg:px-section py-gutter-lg flex items-center justify-between gap-gutter-md max-w-2xl w-full mx-auto">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onCancel}
            aria-label={t(lang, 'cancel')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-highest transition"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
          </button>
          <h1 className="font-headline text-headline-md">
            {existingTask ? t(lang, 'editTaskTitle') : t(lang, 'addTaskTitle')}
          </h1>
        </div>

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
      </header>

      {/* Single-Column Form */}
      <main className="w-full max-w-2xl mx-auto px-page-margin lg:px-section pb-section flex-1">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col gap-gutter-lg"
        >
          {/* Title */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="task-title" className="font-label text-label-lg">
              {t(lang, 'taskTitleLabel')}
            </label>
            <input
              id="task-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(lang, 'taskTitlePlaceholder')}
              className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
          </div>

          {/* Subject & Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="task-subject" className="font-label text-label-lg">
                {t(lang, 'subjectLabel')}
              </label>
              <select
                id="task-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="task-type" className="font-label text-label-lg">
                {t(lang, 'typeLabel')}
              </label>
              <select
                id="task-type"
                value={type}
                onChange={(e) => setType(e.target.value as TaskType)}
                className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
              >
                <option value="homework">{t(lang, 'homework')}</option>
                <option value="exam">{t(lang, 'exam')}</option>
                <option value="project">{t(lang, 'project')}</option>
              </select>
            </div>
          </div>

          {/* Due Date & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="task-due" className="font-label text-label-lg">
                {t(lang, 'dueDateLabel')}
              </label>
              <input
                id="task-due"
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-mono text-mono-sm focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="task-status" className="font-label text-label-lg">
                {t(lang, 'statusLabel')}
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
              >
                <option value="todo">{t(lang, 'todo')}</option>
                <option value="in-progress">{t(lang, 'inProgress')}</option>
                <option value="done">{t(lang, 'done')}</option>
              </select>
            </div>
          </div>

          {/* Priority */}
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg">{t(lang, 'priorityLabel')}</span>
            <div className="grid grid-cols-3 gap-gutter-sm">
              {(['low', 'medium', 'high'] as const).map((p) => {
                const selected = priority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`flex items-center justify-center py-gutter-sm rounded-md font-label text-label-sm transition ${
                      selected
                        ? p === 'high'
                          ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                          : 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary'
                        : 'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {t(lang, p)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="task-desc" className="font-label text-label-lg">
              {t(lang, 'descriptionLabel')}
            </label>
            <textarea
              id="task-desc"
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(lang, 'descriptionPlaceholder')}
              className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-md font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
          </div>

          {/* Private / Class Visibility Toggle */}
          <div className="flex items-center justify-between gap-gutter-md p-gutter-lg rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg">{t(lang, 'shareWithClassTitle')}</span>
              <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t(lang, 'shareWithClassDesc')}
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={visibility === 'class'}
                onChange={(e) => setVisibility(e.target.checked ? 'class' : 'private')}
                className="sr-only peer"
              />
              <div className="w-11 h-6 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest peer-checked:bg-light-primary dark:peer-checked:bg-dark-primary after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-light-on-primary dark:after:bg-dark-on-primary after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:after:translate-x-5" />
            </label>
          </div>

          {/* Admin Pin Toggle */}
          {isAdmin && visibility === 'class' && (
            <div className="flex items-center justify-between gap-gutter-md p-gutter-lg rounded-lg bg-light-surface-variant/60 dark:bg-dark-surface-container-high">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg">{t(lang, 'pinOnCreateTitle')}</span>
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t(lang, 'pinOnCreateDesc')}
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest peer-checked:bg-light-primary dark:peer-checked:bg-dark-primary after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-light-on-primary dark:after:bg-dark-on-primary after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:after:translate-x-5" />
              </label>
            </div>
          )}

          {/* Submit Actions */}
          <div className="flex flex-wrap items-center justify-end gap-gutter-md pt-gutter-sm">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center justify-center px-gutter-xl py-gutter-md rounded-md bg-light-surface-container text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface font-label text-label-lg hover:opacity-90 transition"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="inline-flex items-center justify-center px-gutter-xl py-gutter-md rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary shadow-sm hover:opacity-90 active:scale-95 transition font-label text-label-lg disabled:opacity-50"
            >
              {saving ? t(lang, 'saving') : t(lang, 'saveTask')}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};
