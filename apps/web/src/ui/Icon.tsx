// Свои контуры вместо библиотеки значков: их немного, и они рисуются одной толщиной.
const paths = {
  home: 'M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z',
  stats: 'M5 20v-7M12 20V4M19 20v-10',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20c1-4 4-5.5 7.5-5.5s6.500 1.5 7.500 5.5',
  plus: 'M12 5v14M5 12h14',
  play: 'M8 5.5v13l11-6.5z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.500V5M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700',
  moon: 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500',
  auto: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 3v18M12 7l6 6M12 12l5 5',
  back: 'M14.500 5 7.500 12l7 7',
  next: 'M9.500 5l7 7-7 7',
  camera:
    'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400',
  ruler: 'M3 15 15 3l6 6L9 21zM7.500 10.500l2 2M10.500 7.500l2 2M13.500 4.500l2 2M4.500 13.500l2 2',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12h8M8 8.500h8M8 15.500h5',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9.500h.010',
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.010M4.500 12h.010M4.500 18h.010',
  pencil: 'M4 20l1-4.500L16 4.500 19.500 8 8.500 19zM14 6.500 17.500 10',
  trophy:
    'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500a3.500 3.500 0 0 0 3.800 4M16 6h3.500a3.500 3.500 0 0 1-3.800 4M12 14v4M8 20h8',
  flame:
    'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2.500 1.500-4 2.500-5 .5 2 1.500 2.500 2 2.500C10 9 10.500 5.500 12 3',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  exit: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  check: 'M5 13l4 4L19 7',
  swap: 'M4 8h14l-3.500-3.500M20 16H6l3.500 3.500',
  move: 'M8 9l4-4 4 4M8 15l4 4 4-4',
  skip: 'M6 5.500v13l9-6.500zM18 5v14',
  trash: 'M5 7h14M10 4h4M7 7l1 13h8l1-13',
  close: 'M6 6l12 12M18 6 6 18',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, className = 'size-6' }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill={name === 'play' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
