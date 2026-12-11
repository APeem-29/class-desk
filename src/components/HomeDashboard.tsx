import React from 'react';
import { t } from '../i18n';
import { getMemberName } from '../services/classdeskApi';
import type { ClassMember, Language, Subject, TaskItem, TaskStatus } from '../types';
import {
  formatDueShort,
  formatRelativeCountdown,
  getDayDiff,
  getEffectiveStatus,
  getGreetingKey,
  getSubjectById,
} from '../utils/taskHelpers';

interface HomeDashboardProps {
  displayName: string;
  tasks: TaskItem[];
  subjects: Subject[];
  members: ClassMember[];
  progressMap: Record<string, TaskStatus>;
  lang: Language;
  onAddTask: () => void;
  onOpenTask: (taskId: string) => void;
  onOpenCalendar: () => void;
  onOpenAllTasks: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  displayName,
  tasks,
  subjects,
  members,
  progressMap,
  lang,
  onAddTask,
  onOpenTask,
  onOpenCalendar,
  onOpenAllTasks,
}) => {
  const firstName = displayName.split(' ')[0] || displayName;
  const greeting = t(lang, getGreetingKey());

  const todayFormatted = new Date().toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  const activeTasks = tasks.filter((item) => getEffectiveStatus(item, progressMap) !== 'done');

  const dueThisWeekCount = activeTasks.filter((item) => {
    const diff = getDayDiff(item.dueDate);
    return diff !== null && diff >= 0 && diff <= 7;
  }).length;

  const pinnedAnnouncements = tasks.filter((item) => item.pinned).slice(0, 4);

  const upcomingExams = activeTasks
    .filter((item) => item.type === 'exam')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);

  const nextExam = upcomingExams[0];
  const nextExamSubject = nextExam ? getSubjectById(subjects, nextExam.subjectId) : null;
  const nextExamDiff = nextExam ? getDayDiff(nextExam.dueDate) : null;

  const upcomingDeadlines = [...tasks]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);

  const statusLabel = (s: TaskStatus) =>
    s === 'done' ? t(lang, 'done') : s === 'in-progress' ? t(lang, 'inProgress') : t(lang, 'todo');

  return (
    <>
      {/* Greeting & Quick Action */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            {greeting}, {firstName}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {todayFormatted} · {dueThisWeekCount} {t(lang, 'dueThisWeekSummary')}
          </p>
        </div>

        <button
          type="button"
          onClick={onAddTask}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary shadow-sm hover:opacity-90 active:scale-95 transition whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
          <span className="font-label text-label-lg">{t(lang, 'addTask')}</span>
        </button>
      </section>

      {/* Pinned Announcements */}
      <section aria-labelledby="announcements-heading" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 id="announcements-heading" className="font-headline text-headline-md">
            {t(lang, 'pinnedAnnouncements')}
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {pinnedAnnouncements.length} {t(lang, 'pinnedCount')}
          </span>
        </div>

        {pinnedAnnouncements.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-xl text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-md">
            {t(lang, 'noPinnedAnnouncements')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
            {pinnedAnnouncements.map((item, idx) => {
              const subj = getSubjectById(subjects, item.subjectId);
              const authorName = getMemberName(members, item.ownerId);
              const isHighlighted = idx === 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenTask(item.id)}
                  className={`h-full text-left rounded-xl p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-md transition hover:opacity-95 ${
                    isHighlighted
                      ? 'bg-light-surface-variant dark:bg-dark-surface-container-high'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low'
                  }`}
                >
                  <header className="flex items-start justify-between gap-gutter-sm w-full">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`material-symbols-outlined text-[18px] shrink-0 ${
                          isHighlighted
                            ? 'text-light-primary dark:text-dark-primary'
                            : 'text-light-secondary dark:text-dark-secondary'
                        }`}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                        aria-hidden="true"
                      >
                        push_pin
                      </span>
                      <h3 className="font-title text-title-md truncate">{item.title}</h3>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                      {formatRelativeCountdown(item.dueDate, lang)}
                    </span>
                  </header>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty line-clamp-2">
                    {item.description || formatDueShort(item.dueDate, lang)}
                  </p>
                  <footer className="flex items-center gap-gutter-sm">
                    <span
                      className={`font-label text-label-sm ${
                        isHighlighted
                          ? 'text-light-primary dark:text-dark-primary'
                          : 'text-light-secondary dark:text-dark-secondary'
                      }`}
                    >
                      {authorName} · {subj.name}
                    </span>
                  </footer>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 2-Column Quick Summary */}
      <section aria-label="Weekly summary" className="grid grid-cols-2 gap-gutter-md items-stretch">
        <div className="h-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t(lang, 'dueThisWeek')}
          </span>
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-display text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
              {dueThisWeekCount}
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t(lang, 'tasksUnit')}
            </span>
          </div>
        </div>

        <div className="h-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t(lang, 'nextExam')}
          </span>
          {nextExam && nextExamSubject ? (
            <div className="flex items-baseline gap-gutter-sm min-w-0">
              <span className="font-display text-headline-lg text-light-secondary dark:text-dark-secondary tabular-nums shrink-0">
                {nextExamDiff !== null && nextExamDiff >= 0 ? `${nextExamDiff}d` : t(lang, 'today')}
              </span>
              <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {nextExamSubject.name}
              </span>
            </div>
          ) : (
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t(lang, 'noUpcomingExams')}
            </span>
          )}
        </div>
      </section>

      {/* Exams Soon */}
      <section aria-labelledby="exams-heading" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 id="exams-heading" className="font-headline text-headline-md">
            {t(lang, 'examsSoon')}
          </h2>
          <button
            type="button"
            onClick={onOpenCalendar}
            className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
          >
            <span>{t(lang, 'seeCalendar')}</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
          </button>
        </div>

        {upcomingExams.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t(lang, 'noUpcomingExams')}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
            {upcomingExams.map((exam) => {
              const subj = getSubjectById(subjects, exam.subjectId);
              return (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => onOpenTask(exam.id)}
                  className="h-full text-left rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex items-center justify-between gap-gutter-sm w-full">
                    <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: subj.color }}
                        aria-hidden="true"
                      />
                      <span className="font-label text-label-sm">{subj.name}</span>
                    </span>
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                      {formatRelativeCountdown(exam.dueDate, lang)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <h3 className="font-title text-title-md">{exam.title}</h3>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {formatDueShort(exam.dueDate, lang)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Deadlines */}
      <section aria-labelledby="deadlines-heading" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 id="deadlines-heading" className="font-headline text-headline-md">
            {t(lang, 'upcomingDeadlines')}
          </h2>
          <button
            type="button"
            onClick={onOpenAllTasks}
            className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
          >
            <span>{t(lang, 'allTasks')}</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
          </button>
        </div>

        {upcomingDeadlines.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t(lang, 'noUpcomingDeadlines')}
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {upcomingDeadlines.map((task) => {
              const subj = getSubjectById(subjects, task.subjectId);
              const effStatus = getEffectiveStatus(task, progressMap);
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onOpenTask(task.id)}
                  className="text-left rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition flex flex-col gap-gutter-sm"
                >
                  <header className="flex items-center justify-between gap-gutter-sm w-full">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: subj.color }}
                          aria-hidden="true"
                        />
                        <span className="font-label text-label-sm">{subj.name}</span>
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
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                      {formatDueShort(task.dueDate, lang)}
                    </span>
                  </header>
                  <div className="flex items-center justify-between gap-gutter-md w-full">
                    <h3 className="font-title text-title-md text-left">{task.title}</h3>
                    <span
                      className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm shrink-0 ${
                        effStatus === 'done'
                          ? 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                          : 'bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {statusLabel(effStatus)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
};
