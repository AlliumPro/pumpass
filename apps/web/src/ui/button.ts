const base =
  'inline-flex items-center justify-center rounded-control px-6 text-center disabled:opacity-50';

const variants = {
  primary: 'min-h-15 bg-accent font-display text-2xl font-black text-on-accent uppercase',
  secondary: 'min-h-12 border-2 border-line font-bold text-ink',
};

export type ButtonVariant = keyof typeof variants;

/** Классы кнопки отдельно от компонента, чтобы так же оформлять ссылки. */
export function buttonClass(variant: ButtonVariant = 'primary'): string {
  return `${base} ${variants[variant]}`;
}
