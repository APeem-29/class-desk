import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ClassMember,
  Language,
  NotificationType,
  ShareAudience,
  TaskPriority,
  TaskStatus,
  TaskType,
  TaskVisibility,
  UserRole,
} from '../types';

function clamp(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function normalizeInviteCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 24);
}

export function isValidDriveUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length < 8 || trimmed.length > 500) return false;
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname.includes('drive.google.com') ||
        parsed.hostname.includes('docs.google.com') ||
        parsed.hostname.includes('sheets.google.com') ||
        parsed.hostname.includes('slides.google.com'))
    );
  } catch {
    return false;
  }
}

export function getDmThreadId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function getSortedParticipants(uidA: string, uidB: string): [string, string] {
  return uidA < uidB ? [uidA, uidB] : [uidB, uidA];
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        displayName: clamp(user.displayName || user.email?.split('@')[0] || 'Student', 80),
        email: clamp(user.email || '', 120),
        photoURL: (user.photoURL || '').slice(0, 500),
        language: 'en',
        emailNotify: true,
        classId: '',
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      const nextName = clamp(user.displayName || data.displayName || 'Student', 80);
      const nextPhoto = (user.photoURL || data.photoURL || '').slice(0, 500);
      if (nextName !== data.displayName || nextPhoto !== data.photoURL) {
        await updateDoc(ref, {
          displayName: nextName,
          photoURL: nextPhoto,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: { language?: Language; emailNotify?: boolean; displayName?: string },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (prefs.language) payload.language = prefs.language;
    if (typeof prefs.emailNotify === 'boolean') payload.emailNotify = prefs.emailNotify;
    if (prefs.displayName !== undefined) payload.displayName = clamp(prefs.displayName, 80);
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

const DEFAULT_SUBJECTS = [
  { id: 'physics', name: 'Physics', color: '#3B6E8C' },
  { id: 'math', name: 'Calculus', color: '#7C4D8A' },
  { id: 'english', name: 'English', color: '#006A60' },
  { id: 'thai', name: 'Thai Lit', color: '#B85038' },
  { id: 'chem', name: 'Chemistry', color: '#A66321' },
];

export async function joinClassByInviteCode(
  user: User,
  rawCode: string,
  displayNameOverride?: string,
): Promise<{ ok: true; classId: string } | { ok: false; reason: 'not-found' }> {
  const code = normalizeInviteCode(rawCode);
  if (code.length < 4) return { ok: false, reason: 'not-found' };

  const lookupPath = `inviteCodes/${code}`;
  try {
    const codeSnap = await getDoc(doc(db, 'inviteCodes', code));
    if (!codeSnap.exists()) {
      return { ok: false, reason: 'not-found' };
    }
    const { classId } = codeSnap.data() as { classId: string };
    const memberRef = doc(db, 'classes', classId, 'members', user.uid);
    const existingMember = await getDoc(memberRef);

    const batch = writeBatch(db);
    if (!existingMember.exists()) {
      batch.set(memberRef, {
        role: 'student',
        displayName: clamp(displayNameOverride || user.displayName || 'Student', 80),
        photoURL: (user.photoURL || '').slice(0, 500),
        joinedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'users', user.uid), {
      classId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { ok: true, classId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lookupPath);
  }
}

export async function createNewClass(params: {
  user: User;
  className: string;
  inviteCode: string;
  seedSamples: boolean;
}): Promise<{ ok: true; classId: string } | { ok: false; reason: 'code-taken' | 'invalid' }> {
  const code = normalizeInviteCode(params.inviteCode);
  const name = clamp(params.className, 80);
  if (code.length < 4 || name.length < 1) {
    return { ok: false, reason: 'invalid' };
  }

  try {
    const existingCode = await getDoc(doc(db, 'inviteCodes', code));
    if (existingCode.exists()) {
      return { ok: false, reason: 'code-taken' };
    }

    const classRef = doc(collection(db, 'classes'));
    const classId = classRef.id;
    const batch = writeBatch(db);

    batch.set(classRef, {
      name,
      inviteCode: code,
      createdBy: params.user.uid,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'inviteCodes', code), {
      classId,
      className: name,
      createdBy: params.user.uid,
    });

    batch.set(doc(db, 'classes', classId, 'members', params.user.uid), {
      role: 'admin',
      displayName: clamp(params.user.displayName || 'Admin', 80),
      photoURL: (params.user.photoURL || '').slice(0, 500),
      joinedAt: serverTimestamp(),
    });

    for (const subj of DEFAULT_SUBJECTS) {
      batch.set(doc(db, 'classes', classId, 'subjects', subj.id), {
        name: subj.name,
        color: subj.color,
      });
    }

    batch.update(doc(db, 'users', params.user.uid), {
      classId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    if (params.seedSamples) {
      await seedStarterTasks(classId, params.user.uid);
    }

    return { ok: true, classId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'classes');
  }
}

async function seedStarterTasks(classId: string, uid: string): Promise<void> {
  const now = new Date();
  const addDaysIso = (days: number, timeStr: string) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}T${timeStr}`;
  };

  const samples = [
    {
      title: 'Midterm exam schedule & Room 304 seating',
      subjectId: 'physics',
      type: 'exam' as TaskType,
      dueDate: addDaysIso(3, '09:00'),
      description: 'ตารางสอบกลางภาคออกแล้ว! Check Room 304 seating chart before Monday 08:30. Bring scientific calculator.',
      status: 'in-progress' as TaskStatus,
      priority: 'high' as TaskPriority,
      visibility: 'class' as TaskVisibility,
      pinned: true,
    },
    {
      title: 'Lab Report: Projectile Motion',
      subjectId: 'physics',
      type: 'homework' as TaskType,
      dueDate: addDaysIso(1, '18:00'),
      description: 'ส่งรายงานแล็บการเคลื่อนที่แบบโพรเจกไทล์ พร้อมตารางบันทึกผลและกราฟความสัมพันธ์ระหว่างมุมยิงกับระยะทาง',
      status: 'in-progress' as TaskStatus,
      priority: 'high' as TaskPriority,
      visibility: 'class' as TaskVisibility,
      pinned: false,
    },
    {
      title: 'Group Podcast Script (3–4 min)',
      subjectId: 'english',
      type: 'project' as TaskType,
      dueDate: addDaysIso(2, '16:00'),
      description: 'Project · 3–4 min audio + transcript. Share your Google Drive script link in Shared Hub.',
      status: 'todo' as TaskStatus,
      priority: 'medium' as TaskPriority,
      visibility: 'class' as TaskVisibility,
      pinned: false,
    },
    {
      title: 'Derivatives Quiz Ch. 3',
      subjectId: 'math',
      type: 'exam' as TaskType,
      dueDate: addDaysIso(6, '13:30'),
      description: 'Room 201 · Chain rule, implicit differentiation, and related rates.',
      status: 'todo' as TaskStatus,
      priority: 'medium' as TaskPriority,
      visibility: 'class' as TaskVisibility,
      pinned: false,
    },
    {
      title: 'แบบฝึกหัดสมดุลเคมี ข้อ 1–15',
      subjectId: 'chem',
      type: 'homework' as TaskType,
      dueDate: addDaysIso(4, '20:00'),
      description: 'ส่วนตัว: ทบทวนสมการค่าคงที่สมดุล K และหลักของเลอชาเตอลิเอ',
      status: 'done' as TaskStatus,
      priority: 'low' as TaskPriority,
      visibility: 'private' as TaskVisibility,
      pinned: false,
    },
  ];

  const batch = writeBatch(db);
  for (const item of samples) {
    const taskRef = doc(collection(db, 'classes', classId, 'tasks'));
    batch.set(taskRef, {
      ownerId: uid,
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function leaveCurrentClass(uid: string, classId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'classes', classId, 'members', uid));
    batch.update(doc(db, 'users', uid), {
      classId: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classes/${classId}/members/${uid}`);
  }
}

export async function notifyClassMembers(params: {
  classId: string;
  actorUid: string;
  actorName: string;
  type: NotificationType;
  refPath: string;
  title: string;
  recipientUids?: string[];
}): Promise<void> {
  try {
    let targets = params.recipientUids;
    if (!targets) {
      const snap = await getDocs(query(collection(db, 'classes', params.classId, 'members'), limit(50)));
      targets = snap.docs.map((d) => d.id);
    }
    const filtered = targets.filter((id) => id !== params.actorUid).slice(0, 30);
    if (filtered.length === 0) return;

    const batch = writeBatch(db);
    for (const targetUid of filtered) {
      const notifRef = doc(collection(db, 'users', targetUid, 'notifications'));
      batch.set(notifRef, {
        type: params.type,
        refPath: clamp(params.refPath, 200),
        title: clamp(params.title, 140),
        actorName: clamp(params.actorName, 80),
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    // Notifications should not block primary action; log details safely
    console.warn('Notification dispatch skipped:', error);
  }
}

export async function createTask(
  classId: string,
  uid: string,
  actorName: string,
  input: {
    subjectId: string;
    title: string;
    type: TaskType;
    dueDate: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    visibility: TaskVisibility;
    pinned: boolean;
  },
): Promise<string> {
  const path = `classes/${classId}/tasks`;
  try {
    const taskRef = doc(collection(db, 'classes', classId, 'tasks'));
    await setDoc(taskRef, {
      ownerId: uid,
      visibility: input.visibility,
      pinned: input.pinned,
      subjectId: input.subjectId,
      title: clamp(input.title, 140),
      type: input.type,
      dueDate: clamp(input.dueDate, 40),
      description: clamp(input.description, 2000),
      status: input.status,
      priority: input.priority,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.visibility === 'class') {
      void notifyClassMembers({
        classId,
        actorUid: uid,
        actorName,
        type: input.pinned ? 'announcement' : 'task',
        refPath: `task:${taskRef.id}`,
        title: input.title,
      });
    }
    return taskRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTask(
  classId: string,
  taskId: string,
  input: {
    subjectId: string;
    title: string;
    type: TaskType;
    dueDate: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    visibility: TaskVisibility;
    pinned: boolean;
  },
): Promise<void> {
  const path = `classes/${classId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'classes', classId, 'tasks', taskId), {
      subjectId: input.subjectId,
      title: clamp(input.title, 140),
      type: input.type,
      dueDate: clamp(input.dueDate, 40),
      description: clamp(input.description, 2000),
      status: input.status,
      priority: input.priority,
      visibility: input.visibility,
      pinned: input.pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTaskPin(classId: string, taskId: string, pinned: boolean): Promise<void> {
  const path = `classes/${classId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'classes', classId, 'tasks', taskId), {
      pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(classId: string, taskId: string): Promise<void> {
  const path = `classes/${classId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setMyTaskStatus(
  classId: string,
  taskId: string,
  uid: string,
  visibility: TaskVisibility,
  status: TaskStatus,
): Promise<void> {
  if (visibility === 'private') {
    const path = `classes/${classId}/tasks/${taskId}`;
    try {
      await updateDoc(doc(db, 'classes', classId, 'tasks', taskId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const path = `classes/${classId}/tasks/${taskId}/progress/${uid}`;
    try {
      await setDoc(doc(db, 'classes', classId, 'tasks', taskId, 'progress', uid), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function addTaskComment(params: {
  classId: string;
  taskId: string;
  taskTitle: string;
  taskVisibility: TaskVisibility;
  taskOwnerId: string;
  uid: string;
  authorName: string;
  text: string;
}): Promise<void> {
  const path = `classes/${params.classId}/tasks/${params.taskId}/comments`;
  try {
    const ref = doc(collection(db, 'classes', params.classId, 'tasks', params.taskId, 'comments'));
    await setDoc(ref, {
      authorId: params.uid,
      authorName: clamp(params.authorName, 80),
      text: clamp(params.text, 1000),
      createdAt: serverTimestamp(),
    });
    if (params.taskVisibility === 'class' && params.taskOwnerId !== params.uid) {
      void notifyClassMembers({
        classId: params.classId,
        actorUid: params.uid,
        actorName: params.authorName,
        type: 'comment',
        refPath: `task:${params.taskId}`,
        title: params.taskTitle,
        recipientUids: [params.taskOwnerId],
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTaskComment(
  classId: string,
  taskId: string,
  commentId: string,
): Promise<void> {
  const path = `classes/${classId}/tasks/${taskId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId, 'tasks', taskId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createShareItem(params: {
  classId: string;
  uid: string;
  authorName: string;
  taskId?: string;
  title: string;
  description: string;
  driveUrl: string;
  audience: ShareAudience;
  recipientIds: string[];
}): Promise<string> {
  const path = `classes/${params.classId}/shares`;
  try {
    const shareRef = doc(collection(db, 'classes', params.classId, 'shares'));
    const cleanRecipients = params.audience === 'selected' ? params.recipientIds.slice(0, 50) : [];
    await setDoc(shareRef, {
      authorId: params.uid,
      authorName: clamp(params.authorName, 80),
      taskId: params.taskId ? clamp(params.taskId, 128) : '',
      title: clamp(params.title, 140),
      description: clamp(params.description, 2000),
      driveUrl: clamp(params.driveUrl, 500),
      audience: params.audience,
      recipientIds: cleanRecipients,
      createdAt: serverTimestamp(),
    });

    void notifyClassMembers({
      classId: params.classId,
      actorUid: params.uid,
      actorName: params.authorName,
      type: 'share',
      refPath: `share:${shareRef.id}`,
      title: params.title,
      recipientUids: params.audience === 'selected' ? cleanRecipients : undefined,
    });
    return shareRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteShareItem(classId: string, shareId: string): Promise<void> {
  const path = `classes/${classId}/shares/${shareId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId, 'shares', shareId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addShareComment(params: {
  classId: string;
  shareId: string;
  shareTitle: string;
  shareAuthorId: string;
  uid: string;
  authorName: string;
  text: string;
}): Promise<void> {
  const path = `classes/${params.classId}/shares/${params.shareId}/comments`;
  try {
    const ref = doc(collection(db, 'classes', params.classId, 'shares', params.shareId, 'comments'));
    await setDoc(ref, {
      authorId: params.uid,
      authorName: clamp(params.authorName, 80),
      text: clamp(params.text, 1000),
      createdAt: serverTimestamp(),
    });
    if (params.shareAuthorId !== params.uid) {
      void notifyClassMembers({
        classId: params.classId,
        actorUid: params.uid,
        actorName: params.authorName,
        type: 'comment',
        refPath: `share:${params.shareId}`,
        title: params.shareTitle,
        recipientUids: [params.shareAuthorId],
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteShareComment(
  classId: string,
  shareId: string,
  commentId: string,
): Promise<void> {
  const path = `classes/${classId}/shares/${shareId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId, 'shares', shareId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function sendClassChatMessage(params: {
  classId: string;
  uid: string;
  authorName: string;
  authorPhoto: string;
  text: string;
}): Promise<void> {
  const path = `classes/${params.classId}/chat`;
  try {
    const msgRef = doc(collection(db, 'classes', params.classId, 'chat'));
    await setDoc(msgRef, {
      authorId: params.uid,
      authorName: clamp(params.authorName, 80),
      authorPhoto: params.authorPhoto.slice(0, 500),
      text: clamp(params.text, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteClassChatMessage(classId: string, messageId: string): Promise<void> {
  const path = `classes/${classId}/chat/${messageId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId, 'chat', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function sendDmMessage(params: {
  classId: string;
  senderUid: string;
  senderName: string;
  senderPhoto: string;
  recipientUid: string;
  text: string;
}): Promise<void> {
  const threadId = getDmThreadId(params.senderUid, params.recipientUid);
  const participants = getSortedParticipants(params.senderUid, params.recipientUid);
  const path = `dmThreads/${threadId}/messages`;
  try {
    const threadRef = doc(db, 'dmThreads', threadId);
    const threadSnap = await getDoc(threadRef);
    const msgRef = doc(collection(db, 'dmThreads', threadId, 'messages'));
    const batch = writeBatch(db);
    const cleanText = clamp(params.text, 1000);

    if (!threadSnap.exists()) {
      batch.set(threadRef, {
        participants,
        lastMessage: cleanText.slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(threadRef, {
        lastMessage: cleanText.slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(msgRef, {
      authorId: params.senderUid,
      authorName: clamp(params.senderName, 80),
      authorPhoto: params.senderPhoto.slice(0, 500),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    void notifyClassMembers({
      classId: params.classId,
      actorUid: params.senderUid,
      actorName: params.senderName,
      type: 'dm',
      refPath: `dm:${params.senderUid}`,
      title: cleanText.slice(0, 80),
      recipientUids: [params.recipientUid],
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(uid: string, unreadIds: string[]): Promise<void> {
  if (unreadIds.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    const batch = writeBatch(db);
    for (const id of unreadIds.slice(0, 50)) {
      batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotification(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Admin Operations
export async function updateClassDetails(classId: string, name: string): Promise<void> {
  const path = `classes/${classId}`;
  try {
    await updateDoc(doc(db, 'classes', classId), {
      name: clamp(name, 80),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberRole(classId: string, memberUid: string, role: UserRole): Promise<void> {
  const path = `classes/${classId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'classes', classId, 'members', memberUid), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeClassMember(classId: string, memberUid: string): Promise<void> {
  const path = `classes/${classId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'classes', classId, 'members', memberUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSubject(classId: string, name: string, color: string): Promise<void> {
  const path = `classes/${classId}/subjects`;
  try {
    const ref = doc(collection(db, 'classes', classId, 'subjects'));
    await setDoc(ref, {
      name: clamp(name, 40),
      color: /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#3B6E8C',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubject(classId: string, subjectId: string, name: string, color: string): Promise<void> {
  const path = `classes/${classId}/subjects/${subjectId}`;
  try {
    await updateDoc(doc(db, 'classes', classId, 'subjects', subjectId), {
      name: clamp(name, 40),
      color: /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#3B6E8C',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubject(classId: string, subjectId: string): Promise<void> {
  const path = `classes/${classId}/subjects/${subjectId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId, 'subjects', subjectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function getMemberName(members: ClassMember[], uid: string, fallback?: string): string {
  return members.find((m) => m.uid === uid)?.displayName || fallback || 'Classmate';
}

export async function checkUserClassMembership(classId: string, uid: string): Promise<boolean> {
  if (!classId) return false;
  try {
    const snap = await getDoc(doc(db, 'classes', classId, 'members', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchMyCreatedClasses(uid: string): Promise<{ id: string; name: string; inviteCode: string }[]> {
  try {
    const q = query(collection(db, 'classes'), where('createdBy', '==', uid), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      name: d.data().name as string,
      inviteCode: d.data().inviteCode as string,
    }));
  } catch {
    return [];
  }
}
