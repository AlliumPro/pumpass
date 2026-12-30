import type { ComponentProps } from 'react';
import { buttonClass, type ButtonVariant } from './button.ts';

type Props = ComponentProps<'button'> & { variant?: ButtonVariant };

export function Button({ variant, className = '', type = 'button', ...props }: Props) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}
