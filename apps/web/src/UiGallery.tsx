import { useState } from 'react';
import { BarbellProgress } from './ui/BarbellProgress.tsx';
import { Button } from './ui/Button.tsx';
import { Card } from './ui/Card.tsx';
import { Logo } from './ui/Logo.tsx';
import { RestBar } from './ui/RestBar.tsx';
import { SetRow } from './ui/SetRow.tsx';
import { WorkoutTag } from './ui/WorkoutTag.tsx';

/** Витрина компонентов для разработки: http://localhost:5173/#ui. Цифры выдуманные. */
export default function UiGallery() {
  const [done, setDone] = useState([true, true, false]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <main className="flex flex-1 flex-col gap-2 px-3 py-4">
        <Logo />

        <div className="mt-4 flex flex-wrap gap-2">
          {(['push', 'pull', 'leg', 'upper', 'lower'] as const).map((kind) => (
            <WorkoutTag key={kind} kind={kind} />
          ))}
        </div>
        <h1 className="font-display text-6xl leading-none font-black uppercase">Pull day</h1>
        <BarbellProgress done={1} total={6} />

        <Card>
          <h2 className="font-display text-3xl font-bold uppercase">Wide-grip cable row</h2>
          <p className="mb-2 text-muted">было: 145×10 · 145×10 · 145×9 lbs</p>
          {done.map((isDone, index) => (
            <SetRow
              key={index}
              number={index + 1}
              weight={150}
              unit="lbs"
              reps={[10, 11, 9][index]!}
              done={isDone}
              record={index === 1}
              onToggle={() => setDone(done.map((value, i) => (i === index ? !value : value)))}
            />
          ))}
          <Button variant="secondary" className="mt-2 w-full">
            Добавить подход
          </Button>
        </Card>
      </main>

      <RestBar progress={0.52} />
      <footer className="flex items-center gap-3 px-3 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p className="flex-1">
          <span className="block text-sm text-muted">отдых</span>
          <span className="font-display text-4xl leading-none font-black">1:32</span>
        </p>
        <Button>Закончить</Button>
      </footer>
    </div>
  );
}
