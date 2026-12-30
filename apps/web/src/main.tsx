import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Screen } from './screen.ts';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense>
      <Screen />
    </Suspense>
  </StrictMode>,
);
