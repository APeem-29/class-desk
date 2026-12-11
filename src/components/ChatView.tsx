import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import React, { useEffect, useRef, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { t } from '../i18n';
import {
  deleteClassChatMessage,
  getDmThreadId,
  getMemberName,
  sendClassChatMessage,
  sendDmMessage,
} from '../services/classdeskApi';
import type { ChatMessage, ClassMember, DmThread, Language } from '../types';
import { formatRelativeTimestamp } from '../utils/taskHelpers';

interface ChatViewProps {
  classId: string;
  className: string;
  uid: string;
  displayName: string;
  photoURL: string;
  isAdmin: boolean;
  members: ClassMember[];
  lang: Language;
  initialDmPeerUid?: string | null;
}

export const ChatView: React.FC<ChatViewProps> = ({
  classId,
  className,
  uid,
  displayName,
  photoURL,
  isAdmin,
  members,
  lang,
  initialDmPeerUid,
}) => {
  const [activeTarget, setActiveTarget] = useState<'class' | string>(
    initialDmPeerUid && initialDmPeerUid !== uid ? initialDmPeerUid : 'class',
  );
  const [classMessages, setClassMessages] = useState<ChatMessage[]>([]);
  const [dmThreads, setDmThreads] = useState<DmThread[]>([]);
  const [dmMessages, setDmMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialDmPeerUid && initialDmPeerUid !== uid) {
      setActiveTarget(initialDmPeerUid);
    }
  }, [initialDmPeerUid, uid]);

  // Listen to class chat room
  useEffect(() => {
    const path = `classes/${classId}/chat`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setClassMessages(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatMessage, 'id'>),
          })),
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [classId]);

  // Listen to user's DM threads
  useEffect(() => {
    const path = 'dmThreads';
    const q = query(
      collection(db, path),
      where('participants', 'array-contains', uid),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setDmThreads(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DmThread, 'id'>),
          })),
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [uid]);

  // Listen to active DM thread messages
  useEffect(() => {
    if (activeTarget === 'class') {
      setDmMessages([]);
      return;
    }
    const threadId = getDmThreadId(uid, activeTarget);
    const threadExists = dmThreads.some((th) => th.id === threadId);
    if (!threadExists) {
      setDmMessages([]);
      return;
    }
    const path = `dmThreads/${threadId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setDmMessages(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatMessage, 'id'>),
          })),
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [activeTarget, uid, dmThreads]);

  const currentMessages = activeTarget === 'class' ? classMessages : dmMessages;

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages.length, activeTarget]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      if (activeTarget === 'class') {
        await sendClassChatMessage({
          classId,
          uid,
          authorName: displayName,
          authorPhoto: photoURL,
          text: draft,
        });
      } else {
        await sendDmMessage({
          classId,
          senderUid: uid,
          senderName: displayName,
          senderPhoto: photoURL,
          recipientUid: activeTarget,
          text: draft,
        });
      }
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const classmates = members.filter((m) => m.uid !== uid);
  const activeTitle =
    activeTarget === 'class'
      ? `${className} · ${t(lang, 'classRoomChannel')}`
      : getMemberName(members, activeTarget);

  return (
    <>
      <section className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg">
          {t(lang, 'chatTitle')}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {t(lang, 'chatSubtitle')}
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
        {/* Channels & Classmates List */}
        <aside className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <button
            type="button"
            onClick={() => setActiveTarget('class')}
            className={`flex items-center gap-gutter-md px-gutter-md py-gutter-md rounded-lg text-left transition ${
              activeTarget === 'class'
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-high hover:opacity-90'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">forum</span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-lg truncate">{t(lang, 'classRoomChannel')}</span>
              <span className="font-label text-label-sm opacity-80 truncate">{className}</span>
            </div>
          </button>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
              {t(lang, 'directMessagesHeading')}
            </span>
            {classmates.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
                {t(lang, 'startDmHint')}
              </p>
            ) : (
              classmates.map((m) => {
                const thread = dmThreads.find((th) => th.id === getDmThreadId(uid, m.uid));
                const active = activeTarget === m.uid;
                const letter = (m.displayName || 'S').charAt(0).toUpperCase();
                return (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => setActiveTarget(m.uid)}
                    className={`flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-lg text-left transition ${
                      active
                        ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary'
                        : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-light-surface-variant text-light-on-surface-variant dark:bg-dark-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center font-headline text-label-sm shrink-0">
                      {letter}
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="font-label text-label-lg truncate">{m.displayName}</span>
                      {thread?.lastMessage && (
                        <span className="font-body text-label-sm opacity-75 truncate">
                          {thread.lastMessage}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Conversation Feed */}
        <section className="md:col-span-2 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-sm flex flex-col h-[540px]">
          <header className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between">
            <h2 className="font-headline text-headline-md truncate">{activeTitle}</h2>
          </header>

          <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md">
            {currentMessages.length === 0 ? (
              <div className="m-auto text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t(lang, 'noMessagesYet')}
              </div>
            ) : (
              currentMessages.map((msg) => {
                const isMine = msg.authorId === uid;
                const senderName = msg.authorName || getMemberName(members, msg.authorId);
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1 max-w-[85%] ${isMine ? 'self-end items-end' : 'self-start items-start'}`}
                  >
                    <div className="flex items-center gap-gutter-xs px-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {senderName}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatRelativeTimestamp(msg.createdAt, lang)}
                      </span>
                      {activeTarget === 'class' && (isMine || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => void deleteClassChatMessage(classId, msg.id)}
                          aria-label="Delete message"
                          className="text-light-on-surface-variant hover:text-light-error"
                        >
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      )}
                    </div>
                    <div
                      className={`rounded-xl px-gutter-lg py-gutter-sm font-body text-body-md text-pretty ${
                        isMine
                          ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={feedEndRef} />
          </div>

          <form
            onSubmit={(e) => void handleSend(e)}
            className="p-gutter-md border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center gap-gutter-sm"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t(lang, 'writeMessagePlaceholder')}
              maxLength={1000}
              className="flex-1 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border-0 px-gutter-lg py-gutter-sm font-body text-body-md focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 disabled:opacity-50"
            >
              <span>{t(lang, 'send')}</span>
              <span className="material-symbols-outlined text-[16px]">send</span>
            </button>
          </form>
        </section>
      </div>
    </>
  );
};
