import React from 'react';
import { t } from '../i18n';
import {
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/classdeskApi';
import type { AppNotification, Language } from '../types';
import { formatRelativeTimestamp } from '../utils/taskHelpers';

interface NotificationsViewProps {
  uid: string;
  notifications: AppNotification[];
  notificationsEnabled: boolean;
  lang: Language;
  onNavigateRef: (refPath: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  uid,
  notifications,
  notificationsEnabled,
  lang,
  onNavigateRef,
}) => {
  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);

  const iconForType = (type: AppNotification['type']) => {
    switch (type) {
      case 'announcement':
        return 'push_pin';
      case 'share':
        return 'folder_shared';
      case 'comment':
        return 'chat_bubble';
      case 'dm':
        return 'mail';
      default:
        return 'task_alt';
    }
  };

  const handleOpen = async (notif: AppNotification) => {
    if (!notif.read) {
      await markNotificationRead(uid, notif.id);
    }
    onNavigateRef(notif.refPath);
  };

  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-display text-display-lg-mobile md:text-display-lg">
            {t(lang, 'notificationsTitle')}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t(lang, 'notificationsSubtitle')}
          </p>
        </div>

        {unreadIds.length > 0 && (
          <button
            type="button"
            onClick={() => void markAllNotificationsRead(uid, unreadIds)}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high font-label text-label-sm hover:opacity-85 transition"
          >
            <span className="material-symbols-outlined text-[16px]">done_all</span>
            <span>{t(lang, 'markAllRead')}</span>
          </button>
        )}
      </section>

      {!notificationsEnabled && (
        <div className="rounded-xl bg-light-surface-variant dark:bg-dark-surface-container-high p-gutter-lg flex items-center gap-gutter-md">
          <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary">
            notifications_off
          </span>
          <span className="font-body text-body-md">{t(lang, 'notificationsMutedBanner')}</span>
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl shadow-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {t(lang, 'noNotifications')}
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl p-gutter-lg shadow-sm flex items-center justify-between gap-gutter-md transition ${
                n.read
                  ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low opacity-80'
                  : 'bg-light-surface-variant/60 dark:bg-dark-surface-container-high'
              }`}
            >
              <button
                type="button"
                onClick={() => void handleOpen(n)}
                className="flex items-start gap-gutter-md flex-1 min-w-0 text-left"
              >
                <div className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">
                    {iconForType(n.type)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-md truncate">{n.title}</span>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {n.actorName} · {formatRelativeTimestamp(n.createdAt, lang)}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void deleteNotification(uid, n.id)}
                aria-label="Dismiss notification"
                className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-light-error shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
};
