import { Language } from '../types/classflow';

const DICT = {
  ja: {
    dashboard: 'ダッシュボード',
    tools: '授業ツール',
    classes: 'クラス管理',
    seating: '座席表',
    attendance: '出席管理',
    timetable: '時間割',
    assignments: '課題管理',
    quizzes: 'テスト・クイズ',
    materials: '教材ライブラリ',
    aiAssistant: 'AIアシスタント',
    lessonPlanner: '授業計画',
    presentation: 'プレゼンモード',
    calendar: 'カレンダー',
    settings: '設定',
    localModeNote: 'ローカル保存 ＋ サーバー共有モード',
    teacherRole: '先生モード',
    studentRole: '生徒参加モード',
  },
  en: {
    dashboard: 'Dashboard',
    tools: 'Classroom Tools',
    classes: 'Classes & Students',
    seating: 'Seating Chart',
    attendance: 'Attendance',
    timetable: 'Timetable',
    assignments: 'Assignments',
    quizzes: 'Quizzes & Tests',
    materials: 'Material Library',
    aiAssistant: 'AI Assistant',
    lessonPlanner: 'Lesson Planner',
    presentation: 'Presentation Mode',
    calendar: 'Calendar',
    settings: 'Settings',
    localModeNote: 'Local Storage + Server Room Sync',
    teacherRole: 'Teacher Mode',
    studentRole: 'Student Join Mode',
  },
} as const;

export type DictKey = keyof typeof DICT.ja;

export function t(lang: Language, key: DictKey): string {
  return DICT[lang]?.[key] ?? DICT.ja[key];
}

export function getTimeGreeting(lang: Language): { headline: string; subline: string } {
  const hour = new Date().getHours();
  if (lang === 'en') {
    if (hour < 11) return { headline: 'Good morning!', subline: 'Let us make today’s classes smoother and smarter.' };
    if (hour < 17) return { headline: 'Good afternoon!', subline: 'Keep your lessons flowing with smart classroom tools.' };
    return { headline: 'Good evening!', subline: 'Prepare tomorrow’s lessons and review today’s progress.' };
  }
  if (hour < 11) {
    return { headline: 'おはようございます！', subline: '今日も授業をスマートに進めましょう。' };
  }
  if (hour < 17) {
    return { headline: 'こんにちは！', subline: '午後の授業もスマートに進行しましょう。' };
  }
  return { headline: 'お疲れさまです！', subline: '明日の授業準備や振り返りを効率よく進めましょう。' };
}
