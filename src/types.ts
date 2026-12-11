import type { Timestamp } from 'firebase/firestore';

export type Language = 'en' | 'th';
export type UserRole = 'student' | 'admin';
export type TaskType = 'homework' | 'exam' | 'project';
export type TaskStatus = 'todo' | 'in-progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskVisibility = 'private' | 'class';
export type ShareAudience = 'class' | 'selected';
export type NotificationType = 'task' | 'share' | 'comment' | 'dm' | 'announcement';

export type RouteView =
  | 'home'
  | 'tasks'
  | 'task-detail'
  | 'task-form'
  | 'shared'
  | 'chat'
  | 'notifications'
  | 'settings'
  | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  language: Language;
  emailNotify: boolean;
  classId: string;
  updatedAt?: Timestamp;
}

export interface ClassRoom {
  id: string;
  name: string;
  inviteCode: string;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface ClassMember {
  uid: string;
  role: UserRole;
  displayName: string;
  photoURL: string;
  joinedAt?: Timestamp;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  visibility: TaskVisibility;
  pinned: boolean;
  subjectId: string;
  title: string;
  type: TaskType;
  dueDate: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TaskProgress {
  taskId: string;
  status: TaskStatus;
  updatedAt?: Timestamp;
}

export interface CommentItem {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt?: Timestamp;
}

export interface ShareItem {
  id: string;
  authorId: string;
  authorName: string;
  taskId?: string;
  title: string;
  description: string;
  driveUrl: string;
  audience: ShareAudience;
  recipientIds: string[];
  createdAt?: Timestamp;
}

export interface ChatMessage {
  id: string;
  authorId: string;
  authorName?: string;
  authorPhoto?: string;
  text: string;
  createdAt?: Timestamp;
}

export interface DmThread {
  id: string;
  participants: string[];
  lastMessage: string;
  updatedAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  refPath: string;
  title: string;
  actorName: string;
  read: boolean;
  createdAt?: Timestamp;
}
