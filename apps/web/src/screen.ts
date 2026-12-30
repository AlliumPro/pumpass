import { lazy } from 'react';
import { App } from './App.tsx';

// Витрина компонентов нужна только в разработке и в сборку не попадает.
export const Screen =
  import.meta.env.DEV && window.location.hash === '#ui'
    ? lazy(() => import('./UiGallery.tsx'))
    : App;
