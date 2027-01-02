import type { ComponentProps } from 'react';
import { navigate } from '../router.ts';

type Props = Omit<ComponentProps<'a'>, 'href'> & {
  href: string;
  /** Не оставляет шага в истории: вкладки переключаются, а не копятся. */
  replace?: boolean;
};

/** Переход внутри приложения без перезагрузки; новая вкладка открывается как обычно. */
export function Link({ href, replace, onClick, ...props }: Props) {
  return (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        navigate(href, { replace });
      }}
      {...props}
    />
  );
}
