import type { Me } from '@pumpass/shared';

export function Avatar({ me, className }: { me: Me; className: string }) {
  if (me.image) {
    return (
      <img
        src={me.image}
        alt=""
        referrerPolicy="no-referrer"
        className={`rounded-full ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`grad-accent grid place-items-center rounded-full font-display font-black text-on-accent ${className}`}
    >
      {[...me.name][0]?.toUpperCase()}
    </span>
  );
}
