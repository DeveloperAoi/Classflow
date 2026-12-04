import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  ActivityItem,
  AppSettings,
  Assignment,
  AttendanceRecord,
  CalendarEvent,
  ClassRoom,
  LessonPlan,
  MaterialFolder,
  PageId,
  PeriodTimeSlot,
  PollDraft,
  PresentationDeck,
  Quiz,
  SavedGroupSet,
  SeatingChart,
  Student,
  TeachingMaterial,
  TimetableEntry,
  UserProfile,
} from '../types/classflow';
import { clearAllMaterialBlobs } from '../utils/idb';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

export interface StudentJoinTarget {
  type: 'poll' | 'quiz' | 'assignment';
  code: string;
}

interface StoredState {
  profile: UserProfile;
  settings: AppSettings;
  favorites: PageId[];
  recentActivities: ActivityItem[];
  classes: ClassRoom[];
  students: Student[];
  seatingCharts: SeatingChart[];
  attendanceRecords: AttendanceRecord[];
  periodSlots: PeriodTimeSlot[];
  timetableEntries: TimetableEntry[];
  assignments: Assignment[];
  quizzes: Quiz[];
  materials: TeachingMaterial[];
  materialFolders: MaterialFolder[];
  lessonPlans: LessonPlan[];
  calendarEvents: CalendarEvent[];
  savedGroupSets: SavedGroupSet[];
  pollDrafts: PollDraft[];
}

const STORAGE_KEY = 'classflow_workspace_v1';
const SETTINGS_KEY = 'classflow_settings_v1';

const DEFAULT_PERIODS: PeriodTimeSlot[] = [
  { period: 1, label: '1限', startTime: '08:50', endTime: '09:40' },
  { period: 2, label: '2限', startTime: '09:50', endTime: '10:40' },
  { period: 3, label: '3限', startTime: '10:50', endTime: '11:40' },
  { period: 4, label: '4限', startTime: '11:50', endTime: '12:40' },
  { period: 5, label: '5限', startTime: '13:25', endTime: '14:15' },
  { period: 6, label: '6限', startTime: '14:25', endTime: '15:15' },
];

const DEFAULT_STATE: StoredState = {
  profile: {
    displayName: '先生',
    schoolName: '',
    subjectSpecialty: '',
    role: 'teacher',
    isLocalAccountCreated: false,
  },
  settings: {
    theme: 'light',
    language: 'ja',
    notificationsEnabled: true,
    soundEffectsEnabled: true,
    sidebarCollapsed: false,
  },
  favorites: ['tool-timer', 'tool-picker', 'tool-poll'],
  recentActivities: [],
  classes: [],
  students: [],
  seatingCharts: [],
  attendanceRecords: [],
  periodSlots: DEFAULT_PERIODS,
  timetableEntries: [],
  assignments: [],
  quizzes: [],
  materials: [],
  materialFolders: [],
  lessonPlans: [],
  calendarEvents: [],
  savedGroupSets: [],
  pollDrafts: [],
};

function loadInitialState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile || {}) },
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
      periodSlots: parsed.periodSlots && parsed.periodSlots.length > 0 ? parsed.periodSlots : DEFAULT_PERIODS,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function generateShortCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function generateSecret(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

interface ClassFlowContextValue extends StoredState {
  activePage: PageId;
  setActivePage: (page: PageId, logTitle?: string, logCategory?: string) => void;
  studentJoinTarget: StudentJoinTarget | null;
  setStudentJoinTarget: (target: StudentJoinTarget | null) => void;
  presentationDeck: PresentationDeck | null;
  setPresentationDeck: (deck: PresentationDeck | null) => void;
  toasts: ToastItem[];
  addToast: (message: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleFavorite: (pageId: PageId) => void;
  logActivity: (title: string, category: string, pageId: PageId) => void;
  // Mutators
  setClasses: React.Dispatch<React.SetStateAction<ClassRoom[]>>;
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  setSeatingCharts: React.Dispatch<React.SetStateAction<SeatingChart[]>>;
  setAttendanceRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
  setPeriodSlots: React.Dispatch<React.SetStateAction<PeriodTimeSlot[]>>;
  setTimetableEntries: React.Dispatch<React.SetStateAction<TimetableEntry[]>>;
  setAssignments: React.Dispatch<React.SetStateAction<Assignment[]>>;
  setQuizzes: React.Dispatch<React.SetStateAction<Quiz[]>>;
  setMaterials: React.Dispatch<React.SetStateAction<TeachingMaterial[]>>;
  setMaterialFolders: React.Dispatch<React.SetStateAction<MaterialFolder[]>>;
  setLessonPlans: React.Dispatch<React.SetStateAction<LessonPlan[]>>;
  setCalendarEvents: React.Dispatch<React.SetStateAction<CalendarEvent[]>>;
  setSavedGroupSets: React.Dispatch<React.SetStateAction<SavedGroupSet[]>>;
  setPollDrafts: React.Dispatch<React.SetStateAction<PollDraft[]>>;
  exportBackupJson: () => void;
  importBackupJson: (jsonText: string) => boolean;
  resetWorkspaceData: () => Promise<void>;
}

const ClassFlowContext = createContext<ClassFlowContextValue | null>(null);

function parseJoinFromUrl(): StudentJoinTarget | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const join = params.get('join');
  if (!join) return null;
  const [type, code] = join.split(':');
  if ((type === 'poll' || type === 'quiz' || type === 'assignment') && code) {
    return { type, code: code.toUpperCase() };
  }
  return null;
}

export const ClassFlowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<StoredState>(loadInitialState);
  const [activePage, setActivePageRaw] = useState<PageId>('dashboard');
  const [studentJoinTarget, setStudentJoinTargetRaw] = useState<StudentJoinTarget | null>(parseJoinFromUrl);
  const [presentationDeck, setPresentationDeck] = useState<PresentationDeck | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: state.settings.theme }));
    } catch {
      // Ignore quota exceeded silently; user gets toast on large saves
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => removeToast(id), 3600);
    },
    [removeToast]
  );

  const logActivity = useCallback((title: string, category: string, pageId: PageId) => {
    setState((prev) => {
      const item: ActivityItem = {
        id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title,
        category,
        pageId,
        timestamp: new Date().toISOString(),
      };
      const filtered = prev.recentActivities.filter((a) => !(a.title === title && a.pageId === pageId));
      return {
        ...prev,
        recentActivities: [item, ...filtered].slice(0, 12),
      };
    });
  }, []);

  const setActivePage = useCallback(
    (page: PageId, logTitle?: string, logCategory?: string) => {
      setActivePageRaw(page);
      if (logTitle && logCategory) {
        logActivity(logTitle, logCategory, page);
      }
    },
    [logActivity]
  );

  const setStudentJoinTarget = useCallback((target: StudentJoinTarget | null) => {
    setStudentJoinTargetRaw(target);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (target) {
        url.searchParams.set('join', `${target.type}:${target.code}`);
      } else {
        url.searchParams.delete('join');
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const toggleFavorite = useCallback((pageId: PageId) => {
    setState((prev) => {
      const exists = prev.favorites.includes(pageId);
      const favorites = exists
        ? prev.favorites.filter((id) => id !== pageId)
        : [...prev.favorites, pageId];
      return { ...prev, favorites };
    });
  }, []);

  const makeSetter = <K extends keyof StoredState>(key: K): React.Dispatch<React.SetStateAction<StoredState[K]>> => {
    return (action) => {
      setState((prev) => {
        const nextVal = typeof action === 'function' ? (action as (curr: StoredState[K]) => StoredState[K])(prev[key]) : action;
        return { ...prev, [key]: nextVal };
      });
    };
  };

  const exportBackupJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'ClassFlow',
      version: 1,
      data: state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `classflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast('バックアップファイルをダウンロードしました。', 'success');
  }, [state, addToast]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText);
        const imported = (parsed?.data ? parsed.data : parsed) as Partial<StoredState>;
        if (!imported || typeof imported !== 'object') {
          addToast('無効なバックアップ形式です。', 'error');
          return false;
        }
        setState((prev) => ({
          ...prev,
          ...imported,
          profile: { ...DEFAULT_STATE.profile, ...(imported.profile || {}) },
          settings: { ...DEFAULT_STATE.settings, ...(imported.settings || {}) },
          periodSlots:
            imported.periodSlots && imported.periodSlots.length > 0
              ? imported.periodSlots
              : prev.periodSlots,
        }));
        addToast('バックアップデータを復元しました。', 'success');
        return true;
      } catch {
        addToast('JSONファイルの読み込みに失敗しました。', 'error');
        return false;
      }
    },
    [addToast]
  );

  const resetWorkspaceData = useCallback(async () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SETTINGS_KEY);
    try {
      await clearAllMaterialBlobs();
    } catch {
      // ignore idb error
    }
    setState(DEFAULT_STATE);
    addToast('すべてのローカルデータを初期化しました。', 'info');
  }, [addToast]);

  return (
    <ClassFlowContext.Provider
      value={{
        ...state,
        activePage,
        setActivePage,
        studentJoinTarget,
        setStudentJoinTarget,
        presentationDeck,
        setPresentationDeck,
        toasts,
        addToast,
        removeToast,
        updateProfile,
        updateSettings,
        toggleFavorite,
        logActivity,
        setClasses: makeSetter('classes'),
        setStudents: makeSetter('students'),
        setSeatingCharts: makeSetter('seatingCharts'),
        setAttendanceRecords: makeSetter('attendanceRecords'),
        setPeriodSlots: makeSetter('periodSlots'),
        setTimetableEntries: makeSetter('timetableEntries'),
        setAssignments: makeSetter('assignments'),
        setQuizzes: makeSetter('quizzes'),
        setMaterials: makeSetter('materials'),
        setMaterialFolders: makeSetter('materialFolders'),
        setLessonPlans: makeSetter('lessonPlans'),
        setCalendarEvents: makeSetter('calendarEvents'),
        setSavedGroupSets: makeSetter('savedGroupSets'),
        setPollDrafts: makeSetter('pollDrafts'),
        exportBackupJson,
        importBackupJson,
        resetWorkspaceData,
      }}
    >
      {children}
    </ClassFlowContext.Provider>
  );
};

export function useClassFlow() {
  const ctx = useContext(ClassFlowContext);
  if (!ctx) throw new Error('useClassFlow must be used inside ClassFlowProvider');
  return ctx;
}
