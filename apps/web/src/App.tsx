import type { AuthCheck } from '@pumpass/shared';
import { useEffect, useState } from 'react';
import { getAuthCheck, getHealth, resetAuthCheck } from './api.ts';

const loginMessages: Record<string, string> = {
  ok: 'Telegram подтвердил вход',
  cancelled: 'Вход отменён',
  failed: 'Telegram не подтвердил вход',
  'bad-state': 'Ответ не совпал с запросом, попробуйте ещё раз',
  'no-flow': 'Вход начат в другом окне: cookie потерялась по дороге',
  'not-configured': 'Вход ещё не настроен на сервере',
};

export function App() {
  const [apiOk, setApiOk] = useState<boolean | null>(null);
  const [check, setCheck] = useState<AuthCheck | null>(null);

  const result = new URLSearchParams(window.location.search).get('login');
  const standalone = window.matchMedia('(display-mode: standalone)').matches;

  useEffect(() => {
    getHealth().then(
      () => setApiOk(true),
      () => setApiOk(false),
    );
    getAuthCheck().then(setCheck, () => setCheck(null));
  }, []);

  const reset = async () => {
    await resetAuthCheck();
    window.location.assign('/');
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-10">
      <header>
        <h1 className="text-4xl font-black">PumpAss</h1>
        <p className="opacity-70">Пробная сборка: проверяем деплой и вход</p>
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="opacity-70">Сервер</dt>
        <dd>{apiOk === null ? 'проверяем…' : apiOk ? 'отвечает' : 'не отвечает'}</dd>
        <dt className="opacity-70">Режим</dt>
        <dd>{standalone ? 'установленное приложение' : 'вкладка браузера'}</dd>
      </dl>

      {result && <p role="status">{loginMessages[result] ?? result}</p>}

      {check?.profile ? (
        <section className="flex items-center gap-4">
          {check.profile.picture && (
            <img src={check.profile.picture} alt="" className="size-16 rounded-full" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{check.profile.name}</p>
            <p className="opacity-70">ID {check.profile.id}</p>
          </div>
          <button type="button" onClick={reset} className="min-h-12 underline">
            Сбросить
          </button>
        </section>
      ) : check?.configured ? (
        <a
          href="/api/auth-check/telegram"
          className="flex min-h-14 items-center justify-center rounded-full bg-[#ffb38a] font-bold text-[#171412]"
        >
          Проверить вход через Telegram
        </a>
      ) : (
        check && <p>Вход через Telegram ещё не настроен.</p>
      )}
    </main>
  );
}
