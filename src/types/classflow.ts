export type PageId =
  | 'dashboard'
  | 'tools-hub'
  | 'tool-timer'
  | 'tool-picker'
  | 'tool-groups'
  | 'tool-wheel'
  | 'tool-dice'
  | 'tool-sound'
  | 'tool-whiteboard'
  | 'tool-poll'
  | 'classes'
  | 'seating'
  | 'attendance'
  | 'timetable'
  | 'assignments'
  | 'quizzes'
  | 'materials'
  | 'ai-assistant'
  | 'lesson-planner'
  | 'presentation'
  | 'calendar'
  | 'settings';

export type Language = 'ja' | 'en';
export type ThemeMode = 'light' | 'dark';
export type UserRole = 'teacher' | 'student';

export interface UserProfile {
  displayName: string;
  schoolName: string;
  subjectSpecialty: string;
  role: UserRole;
  isLocalAccountCreated: boolean;
  joinedClassCode?: string;
  studentName?: string;
}

export interface AppSettings {
  theme: ThemeMode;
  language: Language;
  notificationsEnabled: boolean;
  soundEffectsEnabled: boolean;
  sidebarCollapsed: boolean;
}

export interface ActivityItem {
  id: string;
  title: string;
  category: string;
  pageId: PageId;
  timestamp: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  grade: string;
  department: string;
  homeroom: string;
  subject: string;
  memo: string;
  joinCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  classId: string;
  attendanceNumber: number;
  name: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SeatSlot {
  id: string;
  row: number;
  col: number;
  studentId: string | null;
  locked: boolean;
}

export interface SeatingChart {
  id: string;
  classId: string;
  rows: number;
  cols: number;
  blackboardPosition: 'top' | 'bottom';
  seats: SeatSlot[];
  updatedAt: string;
}

export type AttendanceStatus = '出席' | '欠席' | '遅刻' | '早退' | '公欠';

export interface AttendanceRecord {
  id: string;
  classId: string;
  date: string; // YYYY-MM-DD
  studentId: string;
  status: AttendanceStatus;
  memo?: string;
  updatedAt: string;
}

export interface PeriodTimeSlot {
  period: number;
  label: string;
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
}

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface TimetableEntry {
  id: string;
  day: WeekdayKey;
  period: number;
  subject: string;
  teacher: string;
  room: string;
  className: string;
  color: string;
}

export interface Assignment {
  id: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DDTHH:MM or YYYY-MM-DD
  classId: string;
  className: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  shareCode: string;
  teacherSecret: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentSubmission {
  id: string;
  studentName: string;
  attendanceNumber: string;
  textContent: string;
  fileName?: string;
  fileMimeType?: string;
  fileSize?: number;
  fileDataUrl?: string;
  submittedAt: string;
}

export type QuestionType = '4択' | '2択' | '○×' | '記述' | '穴埋め' | '複数選択';

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswers: string[];
  explanation: string;
  points: number;
  imageDataUrl?: string;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  timeLimitMinutes: number;
  questions: QuizQuestion[];
  shareCode: string;
  teacherSecret: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MaterialCategory =
  | '国語'
  | '数学'
  | '英語'
  | '理科'
  | '社会'
  | '情報'
  | '工業'
  | '商業'
  | '保健体育'
  | '芸術'
  | 'その他';

export interface MaterialFolder {
  id: string;
  name: string;
  createdAt: string;
}

export interface TeachingMaterial {
  id: string;
  fileName: string;
  fileType: 'PDF' | 'DOCX' | 'PPTX' | 'XLSX' | 'PNG' | 'JPG' | 'TXT';
  mimeType: string;
  sizeBytes: number;
  category: MaterialCategory;
  folderId: string | null;
  tags: string[];
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LessonPlan {
  id: string;
  title: string;
  subject: string;
  grade: string;
  className: string;
  date: string;
  durationMinutes: number;
  objectives: string;
  content: string;
  materialsUsed: string;
  evaluationMethod: string;
  reflection: string;
  createdAt: string;
  updatedAt: string;
}

export type CalendarEventCategory = '授業' | 'テスト' | '課題期限' | '学校行事';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  category: CalendarEventCategory;
  description?: string;
  color: string;
  createdAt: string;
}

export interface SavedGroupSet {
  id: string;
  title: string;
  createdAt: string;
  groups: { id: string; name: string; members: { id: string; name: string; attribute?: string }[] }[];
}

export interface PresentationSlide {
  id: string;
  title: string;
  body: string;
  diagramIdea?: string;
  keyPoints: string[];
  summary?: string;
  imageDataUrl?: string;
  imageOnlyMode?: boolean;
}

export interface PresentationDeck {
  title: string;
  slides: PresentationSlide[];
}

export interface PollDraft {
  id: string;
  question: string;
  allowMultiple: boolean;
  options: { id: string; label: string }[];
  code: string;
  teacherSecret: string;
  isLive: boolean;
  createdAt: string;
}
