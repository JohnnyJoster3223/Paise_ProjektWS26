import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { systemClock } from '@/application/clock';
import { PlanProvider } from '@/application/context/PlanProvider';
import { createPlan } from '@/application/plan';
import { AppLayout } from '@/components/layout/AppLayout';
import { SmartTaskManagerDb } from '@/repositories/dexie/db';
import { DexiePlanStorage } from '@/repositories/dexie/DexiePlanStorage';
import './index.css';

// Composition root: the only place that picks the concrete storage and the clock.
const plan = createPlan({
  storage: new DexiePlanStorage(new SmartTaskManagerDb()),
  clock: systemClock,
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PlanProvider plan={plan} clock={systemClock}>
      <AppLayout />
    </PlanProvider>
  </StrictMode>,
);
