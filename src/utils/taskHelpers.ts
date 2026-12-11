import type { Timestamp } from 'firebase/firestore';
import { t } from '../i18n';
import type { Language, Subject, TaskItem, TaskStatus } from '../types';

export function getEffectiveStatus(
  task: TaskItem,
  progressMap: Record<string, TaskStatus>,
): TaskStatus {
  if (task.visibility === 'class' && progressMap[task.id]) {
    return progressMap[task.id];
  }
  return task.status;
}

export function getSubjectById(subjects: Subject[], subjectId: string): Subject {
  return (
    subjects.find((s) => s.id === subjectId) || {
      id: subjectId,
      name: subjectId || 'General',
      color: '#3B6E8C',
    }
  );
}

export function parseDueDate(dueDateStr: string): Date | null {
  if (!dueDateStr) return null;
  const d = new Date(dueDateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function getDayDiff(dueDateStr: string): number | null {
  const d = parseDueDate(dueDateStr);
  if (!d) return null;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((startTarget.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatDueShort(dueDateStr: string, lang: Language): string {
  const d = parseDueDate(dueDateStr);
  if (!d) return dueDateStr;
  const locale = lang === 'th' ? 'th-TH' : 'en-GB';
  const datePart = d.toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const hasTime = dueDateStr.includes('T');
  if (!hasTime) return datePart;
  const timePart = d.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart} · ${timePart}`;
}

export function formatRelativeCountdown(dueDateStr: string, lang: Language): string {
  const diff = getDayDiff(dueDateStr);
  if (diff === null) return '';
  if (diff < 0) return t(lang, 'overdue');
  if (diff === 0) return t(lang, 'today');
  if (diff === 1) return t(lang, 'tomorrow');
  return t(lang, 'inDays', { n: diff });
}

export function formatRelativeTimestamp(ts: Timestamp | undefined, lang: Language): string {
  if (!ts) return '';
  const date = ts.toDate();
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return lang === 'th' ? 'เมื่อสักครู่' : 'Just now';
  if (mins < 60) return lang === 'th' ? `${mins} นาทีที่แล้ว` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'th' ? `${hrs} ชม. ที่แล้ว` : `${hrs}h ago`;
  return date.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

export function toDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getGreetingKey(): 'greetingMorning' | 'greetingAfternoon' | 'greetingEvening' {
  const hr = new Date().getHours();
  if (hr < 12) return 'greetingMorning';
  if (hr < 18) return 'greetingAfternoon';
  return 'greetingEvening';
}
