import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Screen } from './screen.ts';
import './styles.css';
import { watchTheme } from './theme.ts';
import { UpdatePrompt } from './UpdatePrompt.tsx';

watchTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UpdatePrompt />
    <Suspense>
      <Screen />
    </Suspense>
  </StrictMode>,
);
