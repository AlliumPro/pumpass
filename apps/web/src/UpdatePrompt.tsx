import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './ui/Button.tsx';

/** Установленное приложение неделями не перезапускают: новую версию ищем при каждом возвращении. */
function watch(registration: ServiceWorkerRegistration | undefined) {
  if (!registration) return;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    // Без сети проверка не удаётся, и это нормально.
    registration.update().catch(() => {});
  });
}

export function UpdatePrompt() {
  const {
    needRefresh: [ready, setReady],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, registration) => watch(registration) });
  if (!ready) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center gap-2 rounded-card border-2 border-sun bg-card p-2 pl-3 shadow-float"
    >
      <p className="flex-1 font-bold">New version is ready</p>
      <button
        type="button"
        onClick={() => setReady(false)}
        className="min-h-12 px-2 font-bold text-muted underline"
      >
        Later
      </button>
      <Button onClick={() => void updateServiceWorker(true)}>Update</Button>
    </div>
  );
}
