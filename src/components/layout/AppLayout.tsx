import { CalendarDays, ListTodo, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { PlanView } from '@/components/views/PlanView';
import { TasksView } from '@/components/views/TasksView';

type View = 'plan' | 'tasks';

const NAVIGATION: { view: View; label: string; icon: LucideIcon }[] = [
  { view: 'plan', label: 'Plan', icon: CalendarDays },
  { view: 'tasks', label: 'Tasks', icon: ListTodo },
];

/** Two views switched by plain state, no router (docs/implementation.md §2.5). */
export function AppLayout() {
  const [view, setView] = useState<View>('plan');

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b">
        <nav
          aria-label="Views"
          className={cn('mx-auto flex gap-2 p-4', view === 'plan' ? 'max-w-7xl' : 'max-w-3xl')}
        >
          {NAVIGATION.map(({ view: target, label, icon: Icon }) => (
            <Button
              key={target}
              variant={view === target ? 'default' : 'ghost'}
              aria-pressed={view === target}
              onClick={() => setView(target)}
            >
              <Icon aria-hidden="true" />
              {label}
            </Button>
          ))}
        </nav>
      </header>
      <main className={cn('mx-auto p-4', view === 'plan' ? 'max-w-7xl' : 'max-w-3xl')}>
        {view === 'plan' ? <PlanView /> : <TasksView />}
      </main>
    </div>
  );
}
