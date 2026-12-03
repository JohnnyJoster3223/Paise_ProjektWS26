import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AvailabilityProvider } from '@/application/context/AvailabilityProvider';
import { DailyScheduleProvider } from '@/application/context/DailyScheduleProvider';
import { TasksProvider } from '@/application/context/TasksProvider';
import { AppLayout } from '@/components/layout/AppLayout';
import { SmartTaskManagerDb } from '@/repositories/dexie/db';
import { DexieAvailabilityWindowRepository } from '@/repositories/dexie/DexieAvailabilityWindowRepository';
import { DexieDailyScheduleRepository } from '@/repositories/dexie/DexieDailyScheduleRepository';
import { DexieTaskRepository } from '@/repositories/dexie/DexieTaskRepository';
import './index.css';

// Composition root: the only place that picks the concrete repositories.
const db = new SmartTaskManagerDb();
const taskRepository = new DexieTaskRepository(db);
const windowRepository = new DexieAvailabilityWindowRepository(db);
const scheduleRepository = new DexieDailyScheduleRepository(db);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TasksProvider taskRepository={taskRepository}>
      <AvailabilityProvider windowRepository={windowRepository}>
        <DailyScheduleProvider scheduleRepository={scheduleRepository}>
          <AppLayout />
        </DailyScheduleProvider>
      </AvailabilityProvider>
    </TasksProvider>
  </StrictMode>,
);
