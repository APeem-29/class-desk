import React, { useMemo, useState } from 'react';
import { t } from '../i18n';
import type { Language, Subject, TaskItem, TaskStatus, TaskType } from '../types';
import {
  formatDueShort,
  getEffectiveStatus,
  getSubjectById,
  parseDueDate,
  toDateKey,
} from '../utils/taskHelpers';

interface TaskListViewProps {
  tasks: TaskItem[];
  subjects: Subject[];
  progressMap: Record<string, TaskStatus>;
  lang: Language;
  initialViewMode?: 'list' | 'calendar';
  onAddTask: () => void;
  onOpenTask: (taskId: string) => void;
}

export const TaskListView: React.FC<TaskListViewProps> = ({
  tasks,
  subjects,
  progressMap,
  lang,
  initialViewMode = 'list',
  onAddTask,
  onOpenTask,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>(initialViewMode);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | TaskType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey(new Date()));

  const activeCount = useMemo(
    () => tasks.filter((item) => getEffectiveStatus(item, progressMap) !== 'done').length,
    [tasks, progressMap],
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks
      .filter((item) => {
        if (subjectFilter !== 'all' && item.subjectId !== subjectFilter) return false;
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        const effStatus = getEffectiveStatus(item, progressMap);
        if (statusFilter !== 'all' && effStatus !== statusFilter) return false;
        if (q) {
          const hay = `${item.title} ${item.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks, subjectFilter, typeFilter, statusFilter, searchQuery, progressMap]);

  const tasksByDateKey = useMemo(() => {
    const map: Record<string, TaskItem[]> = {};
    for (const item of filteredTasks) {
      const d = parseDueDate(item.dueDate);
      if (!d) continue;
      const key = toDateKey(d);
      if (!map[key]) map[key] = [];
      map[key].push(item);
    }
    return map;
  }, [filteredTasks]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { date: Date; inMonth: boolean }[] = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      cells.push({ date: new Date(year, month, -i), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(year, month, d), inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextOffset = cells.length - (firstDayOfWeek + daysInMonth) + 1;
      cells.push({ date: new Date(year, month + 1, nextOffset), inMonth: false });
    }
    return cells;
  }, [calendarMonth]);

  const selectedDayTasks = tasksByDateKey[selectedDateKey] || [];
  const todayKey = toDateKey(new Date());

  const statusLabel = (s: TaskStatus) =>
    s === 'done' ? t(lang, 'done') : s === 'in-progress' ? t(lang, 'inProgress') : t(lang, 'todo');

  const monthHeading = calendarMonth.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  const weekdays =
    lang === 'th'
      ? ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <>
      {/* Title, View Toggle & Add Task */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-balance">
            {t(lang, 'tasksAndExams')}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {t(lang, 'tasksSubtitle', { n: activeCount })}
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-light-surface-container-lowest text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">view_list</span>
              <span>{t(lang, 'viewList')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              aria-pressed={viewMode === 'calendar'}
              className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm font-label text-label-sm transition whitespace-nowrap ${
                viewMode === 'calendar'
                  ? 'bg-light-surface-container-lowest text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_month</span>
              <span>{t(lang, 'viewCalendar')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onAddTask}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary shadow-sm hover:opacity-90 active:scale-95 transition whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span className="font-label text-label-lg">{t(lang, 'addTask')}</span>
          </button>
        </div>
      </section>

      {/* Filters */}
      <section aria-label="Task filters" className="flex flex-col gap-gutter-sm">
        {/* Search Input */}
        <div className="relative">
          <span
            className="material-symbols-outlined text-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(lang, 'searchTasksPlaceholder')}
            className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 pl-10 pr-gutter-lg py-gutter-sm font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
        </div>

        {/* Subject Filter Row */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-gutter-xs">
            {t(lang, 'subjectFilter')}
          </span>
          <button
            type="button"
            onClick={() => setSubjectFilter('all')}
            aria-pressed={subjectFilter === 'all'}
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition whitespace-nowrap ${
              subjectFilter === 'all'
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
            }`}
          >
            {t(lang, 'all')}
          </button>
          {subjects.map((subj) => {
            const active = subjectFilter === subj.id;
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => setSubjectFilter(subj.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition whitespace-nowrap ${
                  active
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: subj.color }}
                  aria-hidden="true"
                />
                <span>{subj.name}</span>
              </button>
            );
          })}
        </div>

        {/* Type & Status Filter Row */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-gutter-xs">
            {t(lang, 'typeFilter')}
          </span>
          {(['all', 'homework', 'exam', 'project'] as const).map((tp) => {
            const active = typeFilter === tp;
            return (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                aria-pressed={active}
                className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition whitespace-nowrap ${
                  active
                    ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary'
                    : 'bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                }`}
              >
                {tp === 'all' ? t(lang, 'all') : t(lang, tp)}
              </button>
            );
          })}

          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant ml-gutter-sm mr-gutter-xs">
            {t(lang, 'statusFilter')}
          </span>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | TaskStatus)}
            className="rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-0 px-gutter-md py-gutter-xs font-label text-label-sm focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          >
            <option value="all">{t(lang, 'allStatuses')}</option>
            <option value="todo">{t(lang, 'todo')}</option>
            <option value="in-progress">{t(lang, 'inProgress')}</option>
            <option value="done">{t(lang, 'done')}</option>
          </select>
        </div>
      </section>

      {viewMode === 'list' ? (
        filteredTasks.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm flex flex-col items-start gap-gutter-md">
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t(lang, 'noTasksMatch')}
            </p>
            <div className="flex gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setSubjectFilter('all');
                  setTypeFilter('all');
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
                className="px-gutter-lg py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high font-label text-label-sm"
              >
                {t(lang, 'clearFilters')}
              </button>
              <button
                type="button"
                onClick={onAddTask}
                className="px-gutter-lg py-gutter-sm rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm"
              >
                {t(lang, 'addTask')}
              </button>
            </div>
          </div>
        ) : (
          <section aria-label="Task list" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
            {filteredTasks.map((task) => {
              const subj = getSubjectById(subjects, task.subjectId);
              const effStatus = getEffectiveStatus(task, progressMap);
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onOpenTask(task.id)}
                  className="h-full text-left rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition flex flex-col justify-between gap-gutter-md"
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

                  <div className="flex flex-col gap-gutter-xs w-full">
                    <h2 className="font-title text-title-md">{task.title}</h2>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-1">
                      {t(lang, task.type)}
                      {task.description ? ` · ${task.description}` : ''}
                    </p>
                  </div>

                  <footer className="flex items-center justify-between gap-gutter-sm w-full">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-1">
                      {task.pinned && (
                        <span className="material-symbols-outlined text-[14px] text-light-primary dark:text-dark-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                          push_pin
                        </span>
                      )}
                      {task.visibility === 'class' ? t(lang, 'classTask') : t(lang, 'privateTask')}
                    </span>
                    <span
                      className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${
                        effStatus === 'done'
                          ? 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                          : 'bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {statusLabel(effStatus)}
                    </span>
                  </footer>
                </button>
              );
            })}
          </section>
        )
      ) : (
        /* Calendar View */
        <section
          aria-label="Calendar"
          className="flex flex-col gap-gutter-lg rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
                }
                className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high flex items-center justify-center hover:opacity-85"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_left</span>
              </button>
              <h2 className="font-headline text-headline-md">{monthHeading}</h2>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
                }
                className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high flex items-center justify-center hover:opacity-85"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_right</span>
              </button>
            </div>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t(lang, 'tapDateInspect')}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-gutter-xs text-center">
            {weekdays.map((wd) => (
              <span
                key={wd}
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-xs"
              >
                {wd}
              </span>
            ))}

            {calendarDays.map(({ date, inMonth }) => {
              const key = toDateKey(date);
              const dayTasks = tasksByDateKey[key] || [];
              const isSelected = key === selectedDateKey;
              const isToday = key === todayKey;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDateKey(key)}
                  className={`py-gutter-sm rounded-md flex flex-col items-center justify-center gap-gutter-xs min-h-[52px] transition ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : isToday
                        ? 'bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary'
                        : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                  } ${!inMonth ? 'opacity-40' : ''}`}
                >
                  <span className="font-mono text-mono-sm tabular-nums font-bold">
                    {date.getDate()}
                  </span>
                  <div className="flex items-center gap-0.5 h-2">
                    {dayTasks.slice(0, 3).map((dt) => {
                      const subj = getSubjectById(subjects, dt.subjectId);
                      return (
                        <span
                          key={dt.id}
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            backgroundColor: isSelected ? 'currentColor' : subj.color,
                          }}
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Day Tasks */}
          <div className="pt-gutter-md border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md font-mono tabular-nums">{selectedDateKey}</h3>
            {selectedDayTasks.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t(lang, 'noTasksOnDate')}
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {selectedDayTasks.map((task) => {
                  const subj = getSubjectById(subjects, task.subjectId);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onOpenTask(task.id)}
                      className="text-left rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-high p-gutter-md flex items-center justify-between gap-gutter-md hover:opacity-90 transition"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: subj.color }}
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-md truncate">{task.title}</span>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {subj.name} · {t(lang, task.type)}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary shrink-0">
                        {formatDueShort(task.dueDate, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
};
