import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { AdminView } from './components/AdminView';
import { AppShell } from './components/AppShell';
import { AuthGate } from './components/AuthGate';
import { ChatView } from './components/ChatView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeDashboard } from './components/HomeDashboard';
import { NotificationsView } from './components/NotificationsView';
import { SettingsView } from './components/SettingsView';
import { SharedHubView } from './components/SharedHubView';
import { TaskDetailView } from './components/TaskDetailView';
import { TaskFormView } from './components/TaskFormView';
import { TaskListView } from './components/TaskListView';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { updateUserPreferences, upsertUserProfile } from './services/classdeskApi';
import type {
  AppNotification,
  ClassMember,
  ClassRoom,
  Language,
  RouteView,
  ShareItem,
  Subject,
  TaskItem,
  TaskStatus,
  UserProfile,
} from './types';

function ClassDeskApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [classRoom, setClassRoom] = useState<ClassRoom | null>(null);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classTasks, setClassTasks] = useState<TaskItem[]>([]);
  const [myPrivateTasks, setMyPrivateTasks] = useState<TaskItem[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, TaskStatus>>({});
  const [classShares, setClassShares] = useState<ShareItem[]>([]);
  const [myShares, setMyShares] = useState<ShareItem[]>([]);
  const [targetedShares, setTargetedShares] = useState<ShareItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [route, setRoute] = useState<RouteView>('home');
  const [taskListMode, setTaskListMode] = useState<'list' | 'calendar'>('list');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<TaskItem | undefined>(undefined);
  const [sharePrelinkedTask, setSharePrelinkedTask] = useState<TaskItem | null>(null);
  const [dmPeerUid, setDmPeerUid] = useState<string | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('classdesk-theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [localLang, setLocalLang] = useState<Language>(() => {
    try {
      return localStorage.getItem('classdesk-lang') === 'th' ? 'th' : 'en';
    } catch {
      return 'en';
    }
  });

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('classdesk-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  const lang: Language = userProfile?.language || localLang;

  const handleSetLang = (next: Language) => {
    setLocalLang(next);
    try {
      localStorage.setItem('classdesk-lang', next);
    } catch {
      // ignore
    }
    if (user) {
      void updateUserPreferences(user.uid, { language: next });
    }
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void upsertUserProfile(firebaseUser);
      } else {
        setUserProfile(null);
        setClassRoom(null);
      }
    });
    return unsub;
  }, []);

  // User profile + notifications listeners
  useEffect(() => {
    if (!authReady || !user) return;
    const userPath = `users/${user.uid}`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Omit<UserProfile, 'uid'>;
          setUserProfile({ uid: snap.id, ...data });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, userPath);
      },
    );

    const notifPath = `users/${user.uid}/notifications`;
    const unsubNotifs = onSnapshot(
      query(collection(db, notifPath), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AppNotification, 'id'>),
          })),
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, notifPath);
      },
    );

    return () => {
      unsubProfile();
      unsubNotifs();
    };
  }, [authReady, user?.uid]);

  const activeClassId = userProfile?.classId || '';

  // Active class listeners
  useEffect(() => {
    if (!authReady || !user || !activeClassId) {
      setClassRoom(null);
      setMembers([]);
      setSubjects([]);
      setClassTasks([]);
      setMyPrivateTasks([]);
      setClassShares([]);
      setMyShares([]);
      setTargetedShares([]);
      return;
    }

    let cancelled = false;
    const unsubs: (() => void)[] = [];

    const setup = async () => {
      // Verify membership before attaching class subcollection listeners
      try {
        const memSnap = await getDoc(doc(db, 'classes', activeClassId, 'members', user.uid));
        if (!memSnap.exists()) {
          if (!cancelled) {
            setClassRoom(null);
          }
          return;
        }
      } catch {
        return;
      }
      if (cancelled) return;

      const classPath = `classes/${activeClassId}`;
      unsubs.push(
        onSnapshot(
          doc(db, 'classes', activeClassId),
          (snap) => {
            if (snap.exists()) {
              setClassRoom({ id: snap.id, ...(snap.data() as Omit<ClassRoom, 'id'>) });
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, classPath),
        ),
      );

      const membersPath = `classes/${activeClassId}/members`;
      unsubs.push(
        onSnapshot(
          query(collection(db, membersPath), limit(100)),
          (snap) => {
            setMembers(
              snap.docs.map((d) => ({
                uid: d.id,
                ...(d.data() as Omit<ClassMember, 'uid'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, membersPath),
        ),
      );

      const subjectsPath = `classes/${activeClassId}/subjects`;
      unsubs.push(
        onSnapshot(
          query(collection(db, subjectsPath), limit(50)),
          (snap) => {
            setSubjects(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<Subject, 'id'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, subjectsPath),
        ),
      );

      const tasksPath = `classes/${activeClassId}/tasks`;
      unsubs.push(
        onSnapshot(
          query(collection(db, tasksPath), where('visibility', '==', 'class'), limit(100)),
          (snap) => {
            setClassTasks(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<TaskItem, 'id'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, tasksPath),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, tasksPath), where('ownerId', '==', user.uid), limit(100)),
          (snap) => {
            setMyPrivateTasks(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<TaskItem, 'id'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, tasksPath),
        ),
      );

      const sharesPath = `classes/${activeClassId}/shares`;
      unsubs.push(
        onSnapshot(
          query(collection(db, sharesPath), where('audience', '==', 'class'), limit(100)),
          (snap) => {
            setClassShares(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<ShareItem, 'id'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, sharesPath),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, sharesPath), where('authorId', '==', user.uid), limit(50)),
          (snap) => {
            setMyShares(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<ShareItem, 'id'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, sharesPath),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, sharesPath),
            where('recipientIds', 'array-contains', user.uid),
            limit(50),
          ),
          (snap) => {
            setTargetedShares(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<ShareItem, 'id'>),
              })),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, sharesPath),
        ),
      );
    };

    void setup();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [authReady, user?.uid, activeClassId]);

  // Fetch user's personal progress docs for class tasks
  useEffect(() => {
    if (!user || !activeClassId || classTasks.length === 0) {
      setProgressMap({});
      return;
    }
    let cancelled = false;
    const loadProgress = async () => {
      const next: Record<string, TaskStatus> = {};
      await Promise.all(
        classTasks.slice(0, 40).map(async (tk) => {
          try {
            const snap = await getDoc(
              doc(db, 'classes', activeClassId, 'tasks', tk.id, 'progress', user.uid),
            );
            if (snap.exists()) {
              next[tk.id] = snap.data().status as TaskStatus;
            }
          } catch {
            // ignore missing doc
          }
        }),
      );
      if (!cancelled) setProgressMap(next);
    };
    void loadProgress();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, activeClassId, classTasks]);

  // Listen to active task's personal progress in real time when viewing TaskDetailView
  useEffect(() => {
    if (!user || !activeClassId || !selectedTaskId || route !== 'task-detail') return;
    const progRef = doc(db, 'classes', activeClassId, 'tasks', selectedTaskId, 'progress', user.uid);
    const unsub = onSnapshot(progRef, (snap) => {
      if (snap.exists()) {
        const st = snap.data().status as TaskStatus;
        setProgressMap((prev) => ({ ...prev, [selectedTaskId]: st }));
      }
    });
    return unsub;
  }, [user?.uid, activeClassId, selectedTaskId, route]);

  const tasks = useMemo(() => {
    const map = new Map<string, TaskItem>();
    for (const tk of classTasks) map.set(tk.id, tk);
    for (const tk of myPrivateTasks) map.set(tk.id, tk);
    return Array.from(map.values());
  }, [classTasks, myPrivateTasks]);

  const shares = useMemo(() => {
    const map = new Map<string, ShareItem>();
    for (const s of classShares) map.set(s.id, s);
    for (const s of myShares) map.set(s.id, s);
    for (const s of targetedShares) map.set(s.id, s);
    return Array.from(map.values()).sort((a, b) => {
      const ta = a.createdAt?.toMillis() ?? 0;
      const tb = b.createdAt?.toMillis() ?? 0;
      return tb - ta;
    });
  }, [classShares, myShares, targetedShares]);

  const myMember = useMemo(
    () => members.find((m) => m.uid === user?.uid),
    [members, user?.uid],
  );
  const isAdmin = myMember?.role === 'admin';
  const unreadCount = useMemo(
    () => (userProfile?.emailNotify ? notifications.filter((n) => !n.read).length : 0),
    [notifications, userProfile?.emailNotify],
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-light-surface dark:bg-dark-surface flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-light-primary dark:border-dark-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user || !userProfile || !userProfile.classId || !classRoom) {
    return (
      <AuthGate
        user={user}
        lang={lang}
        onToggleLang={() => handleSetLang(lang === 'en' ? 'th' : 'en')}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onClassJoined={() => setRoute('home')}
      />
    );
  }

  const handleOpenTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    setRoute('task-detail');
  };

  const handleOpenNewTask = () => {
    setEditingTask(undefined);
    setRoute('task-form');
  };

  const handleEditTask = (task: TaskItem) => {
    setEditingTask(task);
    setRoute('task-form');
  };

  const handleShareFromTask = (task: TaskItem) => {
    setSharePrelinkedTask(task);
    setRoute('shared');
  };

  const handleNotificationRef = (refPath: string) => {
    if (refPath.startsWith('task:')) {
      setSelectedTaskId(refPath.slice(5));
      setRoute('task-detail');
    } else if (refPath.startsWith('share:')) {
      setRoute('shared');
    } else if (refPath.startsWith('dm:')) {
      setDmPeerUid(refPath.slice(3));
      setRoute('chat');
    } else {
      setRoute('home');
    }
  };

  // Focused full-screen flows matching Stitch Task_Detail and Add___Edit_Task
  if (route === 'task-detail') {
    const task = tasks.find((tk) => tk.id === selectedTaskId);
    return (
      <TaskDetailView
        classId={classRoom.id}
        uid={user.uid}
        displayName={userProfile.displayName}
        isAdmin={isAdmin}
        task={task}
        subjects={subjects}
        members={members}
        progressMap={progressMap}
        lang={lang}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onBack={() => setRoute('tasks')}
        onEdit={handleEditTask}
        onShareWork={handleShareFromTask}
      />
    );
  }

  if (route === 'task-form') {
    return (
      <TaskFormView
        classId={classRoom.id}
        uid={user.uid}
        displayName={userProfile.displayName}
        isAdmin={isAdmin}
        subjects={subjects}
        existingTask={editingTask}
        lang={lang}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onCancel={() => setRoute(editingTask ? 'task-detail' : 'tasks')}
        onSaved={(id) => {
          setSelectedTaskId(id);
          setRoute('task-detail');
        }}
      />
    );
  }

  return (
    <AppShell
      route={route}
      onNavigate={(next) => {
        if (next === 'tasks') setTaskListMode('list');
        setRoute(next);
      }}
      userProfile={userProfile}
      classRoom={classRoom}
      myMember={myMember}
      unreadNotifications={unreadCount}
      lang={lang}
      onToggleLang={() => handleSetLang(lang === 'en' ? 'th' : 'en')}
      isDark={isDark}
      onToggleTheme={() => setIsDark((d) => !d)}
    >
      {route === 'home' && (
        <HomeDashboard
          displayName={userProfile.displayName}
          tasks={tasks}
          subjects={subjects}
          members={members}
          progressMap={progressMap}
          lang={lang}
          onAddTask={handleOpenNewTask}
          onOpenTask={handleOpenTask}
          onOpenCalendar={() => {
            setTaskListMode('calendar');
            setRoute('tasks');
          }}
          onOpenAllTasks={() => {
            setTaskListMode('list');
            setRoute('tasks');
          }}
        />
      )}

      {route === 'tasks' && (
        <TaskListView
          tasks={tasks}
          subjects={subjects}
          progressMap={progressMap}
          lang={lang}
          initialViewMode={taskListMode}
          onAddTask={handleOpenNewTask}
          onOpenTask={handleOpenTask}
        />
      )}

      {route === 'shared' && (
        <SharedHubView
          classId={classRoom.id}
          uid={user.uid}
          displayName={userProfile.displayName}
          isAdmin={isAdmin}
          shares={shares}
          tasks={tasks}
          members={members}
          lang={lang}
          prelinkedTask={sharePrelinkedTask}
          onClearPrelinkedTask={() => setSharePrelinkedTask(null)}
          onOpenTask={handleOpenTask}
        />
      )}

      {route === 'chat' && (
        <ChatView
          classId={classRoom.id}
          className={classRoom.name}
          uid={user.uid}
          displayName={userProfile.displayName}
          photoURL={userProfile.photoURL}
          isAdmin={isAdmin}
          members={members}
          lang={lang}
          initialDmPeerUid={dmPeerUid}
        />
      )}

      {route === 'notifications' && (
        <NotificationsView
          uid={user.uid}
          notifications={notifications}
          notificationsEnabled={userProfile.emailNotify}
          lang={lang}
          onNavigateRef={handleNotificationRef}
        />
      )}

      {route === 'settings' && (
        <SettingsView
          userProfile={userProfile}
          classRoom={classRoom}
          myMember={myMember}
          lang={lang}
          onSetLang={handleSetLang}
          isDark={isDark}
          onSetDark={setIsDark}
          onClassChanged={() => setRoute('home')}
        />
      )}

      {route === 'admin' && isAdmin && (
        <AdminView
          uid={user.uid}
          classRoom={classRoom}
          members={members}
          subjects={subjects}
          tasks={tasks}
          shares={shares}
          lang={lang}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClassDeskApp />
    </ErrorBoundary>
  );
}
