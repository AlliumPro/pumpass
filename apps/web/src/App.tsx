import type { AuthCheck } from '@pumpass/shared';
import { useEffect, useState } from 'react';
import { getAuthCheck, getHealth, resetAuthCheck } from './api.ts';
import { Button } from './ui/Button.tsx';
import { buttonClass } from './ui/button.ts';
import { Card } from './ui/Card.tsx';
import { Logo } from './ui/Logo.tsx';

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
        <h1>
          <Logo />
        </h1>
        <p className="mt-2 text-muted">Пробная сборка: проверяем деплой и вход</p>
      </header>

      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-muted">Сервер</dt>
          <dd>{apiOk === null ? 'проверяем…' : apiOk ? 'отвечает' : 'не отвечает'}</dd>
          <dt className="text-muted">Режим</dt>
          <dd>{standalone ? 'установленное приложение' : 'вкладка браузера'}</dd>
        </dl>
      </Card>

      {result && <p role="status">{loginMessages[result] ?? result}</p>}

      {check?.profile ? (
        <Card className="flex items-center gap-4">
          {check.profile.picture && (
            <img src={check.profile.picture} alt="" className="size-16 rounded-full" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{check.profile.name}</p>
            <p className="text-muted">ID {check.profile.id}</p>
          </div>
          <Button variant="secondary" onClick={reset}>
            Сбросить
          </Button>
        </Card>
      ) : check?.configured ? (
        <a href="/api/auth-check/telegram" className={buttonClass()}>
          Проверить вход через Telegram
        </a>
      ) : (
        check && <p>Вход через Telegram ещё не настроен.</p>
      )}
    </main>
  );
}
