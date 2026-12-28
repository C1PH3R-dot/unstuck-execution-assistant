import {useState} from 'react';
import {AppLayout, ProductTour} from './components';
import {getRouteDefinition} from './data';
import {useDocumentTitle, useRouter, useTasks} from './hooks';
import {hasSeenProductTour} from './services/productTour';
import {
  DashboardPage,
  DeliverablesPage,
  DesignSystemPage,
  MyTasksPage,
  NotFoundPage,
  ProgressPage,
  RescueModePage,
  TaskWorkspacePage,
} from './pages';

function extractDynamicId(path: string, prefix: string): string | undefined {
  if (!path.startsWith(prefix)) {
    return undefined;
  }
  const value = path.slice(prefix.length).trim();
  if (!value || value.includes('/')) {
    return undefined;
  }
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default function App() {
  const {currentPath, navigate} = useRouter();
  const [tourActive, setTourActive] = useState(false);
  const [hasSeenTour, setHasSeenTour] = useState(hasSeenProductTour);
  const {
    tasks,
    deliverables,
    rescueSessions,
    activityLog,
    metrics,
    nextBestAction,
    recoveredFromCorruption,
    dismissRecoveryNotice,
    createTask,
    updateTask,
    setTaskStatus,
    toggleActionStep,
    addActionStep,
    deleteTask,
    createDeliverableFromTask,
    updateDeliverable,
    completeRescueSprint,
  } = useTasks();

  const workspaceTaskId = extractDynamicId(currentPath, '/workspace/');
  const rescueTaskId = extractDynamicId(currentPath, '/rescue/');
  const selectedDeliverableId = extractDynamicId(currentPath, '/deliverables/');

  const staticRoute = getRouteDefinition(currentPath);

  const pageTitle = workspaceTaskId
    ? `${tasks.find((t) => t.id === workspaceTaskId)?.title ?? 'Task Workspace'} · UNSTUCK`
    : rescueTaskId
      ? '10-Minute Rescue Mode · UNSTUCK'
      : selectedDeliverableId
        ? `${deliverables.find((d) => d.id === selectedDeliverableId)?.title ?? 'Deliverable'} · UNSTUCK`
        : staticRoute
          ? staticRoute.title
          : 'Page Not Found · UNSTUCK';

  useDocumentTitle(pageTitle);

  const renderPage = () => {
    if (currentPath === '/') {
      return (
        <DashboardPage
          tasks={tasks}
          nextBestAction={nextBestAction}
          rescueCount={metrics.rescueCount}
          recoveredFromCorruption={recoveredFromCorruption}
          onDismissRecovery={dismissRecoveryNotice}
          onCreateTask={createTask}
          onNavigate={navigate}
          onStartTour={() => setTourActive(true)}
          hasSeenTour={hasSeenTour}
        />
      );
    }

    if (currentPath === '/tasks') {
      return <MyTasksPage tasks={tasks} onNavigate={navigate} />;
    }

    if (workspaceTaskId) {
      const task = tasks.find((item) => item.id === workspaceTaskId);
      const relatedDeliverables = deliverables.filter(
        (item) => item.responsibilityId === workspaceTaskId
      );
      return (
        <TaskWorkspacePage
          task={task}
          relatedDeliverables={relatedDeliverables}
          onNavigate={navigate}
          onUpdateTask={updateTask}
          onSetStatus={setTaskStatus}
          onToggleStep={toggleActionStep}
          onAddStep={addActionStep}
          onDeleteTask={deleteTask}
          onCreateDeliverable={createDeliverableFromTask}
        />
      );
    }

    if (currentPath === '/rescue' || rescueTaskId) {
      return (
        <RescueModePage
          tasks={tasks}
          initialTaskId={rescueTaskId}
          onCompleteSprint={completeRescueSprint}
          onNavigate={navigate}
        />
      );
    }

    if (currentPath === '/deliverables' || selectedDeliverableId) {
      return (
        <DeliverablesPage
          tasks={tasks}
          deliverables={deliverables}
          selectedDeliverableId={selectedDeliverableId}
          onCreateDeliverable={createDeliverableFromTask}
          onUpdateDeliverable={updateDeliverable}
          onNavigate={navigate}
        />
      );
    }

    if (currentPath === '/progress') {
      return (
        <ProgressPage
          tasks={tasks}
          activityLog={activityLog}
          rescueSessions={rescueSessions}
          metrics={metrics}
          onNavigate={navigate}
        />
      );
    }

    if (currentPath === '/design-system') {
      return <DesignSystemPage onNavigate={navigate} />;
    }

    return <NotFoundPage attemptedPath={currentPath} onNavigate={navigate} />;
  };

  return <>
    <AppLayout
      currentPath={currentPath}
      onNavigate={navigate}
      activeTaskCount={metrics.activeCount}
    >
      {renderPage()}
    </AppLayout>
    <ProductTour
      active={tourActive}
      currentPath={currentPath}
      onClose={() => { setTourActive(false); setHasSeenTour(true); }}
    />
  </>;
}
