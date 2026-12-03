import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TasksProvider } from '@/application/context/TasksProvider';
import { AppLayout } from '@/components/layout/AppLayout';
import { SmartTaskManagerDb } from '@/repositories/dexie/db';
import { DexieTaskRepository } from '@/repositories/dexie/DexieTaskRepository';
import './index.css';

// Composition root: the only place that picks the concrete repositories.
const db = new SmartTaskManagerDb();
const taskRepository = new DexieTaskRepository(db);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TasksProvider taskRepository={taskRepository}>
      <AppLayout />
    </TasksProvider>
  </StrictMode>,
);
