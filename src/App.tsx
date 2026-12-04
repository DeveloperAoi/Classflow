/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { ClassFlowProvider, useClassFlow } from './context/ClassFlowContext';
import { AppLayout } from './components/layout/AppLayout';
import { ToastContainer } from './components/ui/ToastContainer';
import { TableSkeleton } from './components/ui/Skeleton';
import { PageId } from './types/classflow';

const DashboardPage = lazy(() =>
  import('./components/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ToolsHubPage = lazy(() =>
  import('./components/tools/ToolsHubPage').then((m) => ({ default: m.ToolsHubPage }))
);
const TimerToolPage = lazy(() =>
  import('./components/tools/TimerToolPage').then((m) => ({ default: m.TimerToolPage }))
);
const RandomPickerToolPage = lazy(() =>
  import('./components/tools/RandomPickerToolPage').then((m) => ({
    default: m.RandomPickerToolPage,
  }))
);
const GroupGeneratorToolPage = lazy(() =>
  import('./components/tools/GroupGeneratorToolPage').then((m) => ({
    default: m.GroupGeneratorToolPage,
  }))
);
const RandomWheelToolPage = lazy(() =>
  import('./components/tools/RandomWheelToolPage').then((m) => ({
    default: m.RandomWheelToolPage,
  }))
);
const DiceRollerToolPage = lazy(() =>
  import('./components/tools/DiceRollerToolPage').then((m) => ({
    default: m.DiceRollerToolPage,
  }))
);
const SoundLevelMeterToolPage = lazy(() =>
  import('./components/tools/SoundLevelMeterToolPage').then((m) => ({
    default: m.SoundLevelMeterToolPage,
  }))
);
const WhiteboardToolPage = lazy(() =>
  import('./components/tools/WhiteboardToolPage').then((m) => ({
    default: m.WhiteboardToolPage,
  }))
);
const PollToolPage = lazy(() =>
  import('./components/tools/PollToolPage').then((m) => ({ default: m.PollToolPage }))
);
const ClassesPage = lazy(() =>
  import('./components/management/ClassesPage').then((m) => ({ default: m.ClassesPage }))
);
const SeatingChartPage = lazy(() =>
  import('./components/management/SeatingChartPage').then((m) => ({
    default: m.SeatingChartPage,
  }))
);
const AttendancePage = lazy(() =>
  import('./components/management/AttendancePage').then((m) => ({ default: m.AttendancePage }))
);
const TimetablePage = lazy(() =>
  import('./components/management/TimetablePage').then((m) => ({ default: m.TimetablePage }))
);
const AssignmentsPage = lazy(() =>
  import('./components/management/AssignmentsPage').then((m) => ({
    default: m.AssignmentsPage,
  }))
);
const QuizBuilderPage = lazy(() =>
  import('./components/education/QuizBuilderPage').then((m) => ({
    default: m.QuizBuilderPage,
  }))
);
const MaterialsLibraryPage = lazy(() =>
  import('./components/education/MaterialsLibraryPage').then((m) => ({
    default: m.MaterialsLibraryPage,
  }))
);
const AIAssistantPage = lazy(() =>
  import('./components/education/AIAssistantPage').then((m) => ({
    default: m.AIAssistantPage,
  }))
);
const LessonPlannerPage = lazy(() =>
  import('./components/education/LessonPlannerPage').then((m) => ({
    default: m.LessonPlannerPage,
  }))
);
const PresentationModePage = lazy(() =>
  import('./components/presentation/PresentationModePage').then((m) => ({
    default: m.PresentationModePage,
  }))
);
const CalendarPage = lazy(() =>
  import('./components/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const SettingsPage = lazy(() =>
  import('./components/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const StudentParticipationPage = lazy(() =>
  import('./components/student/StudentParticipationPage').then((m) => ({
    default: m.StudentParticipationPage,
  }))
);

function renderActivePage(page: PageId) {
  switch (page) {
    case 'dashboard':
      return <DashboardPage />;
    case 'tools-hub':
      return <ToolsHubPage />;
    case 'tool-timer':
      return <TimerToolPage />;
    case 'tool-picker':
      return <RandomPickerToolPage />;
    case 'tool-groups':
      return <GroupGeneratorToolPage />;
    case 'tool-wheel':
      return <RandomWheelToolPage />;
    case 'tool-dice':
      return <DiceRollerToolPage />;
    case 'tool-sound':
      return <SoundLevelMeterToolPage />;
    case 'tool-whiteboard':
      return <WhiteboardToolPage />;
    case 'tool-poll':
      return <PollToolPage />;
    case 'classes':
      return <ClassesPage />;
    case 'seating':
      return <SeatingChartPage />;
    case 'attendance':
      return <AttendancePage />;
    case 'timetable':
      return <TimetablePage />;
    case 'assignments':
      return <AssignmentsPage />;
    case 'quizzes':
      return <QuizBuilderPage />;
    case 'materials':
      return <MaterialsLibraryPage />;
    case 'ai-assistant':
      return <AIAssistantPage />;
    case 'lesson-planner':
      return <LessonPlannerPage />;
    case 'presentation':
      return <PresentationModePage />;
    case 'calendar':
      return <CalendarPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}

const PageLoaderFallback = () => (
  <div className="rounded-2xl border border-[#E8ECF2] dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
    <TableSkeleton rows={6} />
  </div>
);

const ClassFlowRouter: React.FC = () => {
  const { activePage, studentJoinTarget } = useClassFlow();

  if (studentJoinTarget) {
    return (
      <Suspense fallback={<PageLoaderFallback />}>
        <StudentParticipationPage />
      </Suspense>
    );
  }

  return (
    <AppLayout>
      <Suspense fallback={<PageLoaderFallback />}>{renderActivePage(activePage)}</Suspense>
    </AppLayout>
  );
};

export default function App() {
  return (
    <ClassFlowProvider>
      <ClassFlowRouter />
      <ToastContainer />
    </ClassFlowProvider>
  );
}
