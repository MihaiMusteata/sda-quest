// Inline SVG icons copied from the prototype (no icon font, no emoji).
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const S = (props: P & { d: string; vb?: string }) => {
  const { d, vb = '0 0 24 24', ...rest } = props;
  return (
    <svg viewBox={vb} aria-hidden="true" focusable="false" {...rest}>
      <path d={d} />
    </svg>
  );
};

export const StarIcon = (p: P) => (
  <S d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" {...p} />
);
export const FlameIcon = (p: P) => (
  <S
    d="M12 2c1 3.5 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.2 1-3.8 2.3-5 .2 1.6 1 2.7 2.2 3.2C10.7 8.4 11 5 12 2z"
    {...p}
  />
);
export const SunIcon = (p: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...p}>
    <circle cx="12" cy="12" r="4.5" />
    <path d="M11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.2 5.6l1.4-1.4 2.8 2.8-1.4 1.4zM15.6 17l1.4-1.4 2.8 2.8-1.4 1.4zM4.2 18.4l2.8-2.8 1.4 1.4-2.8 2.8zM15.6 7l2.8-2.8 1.4 1.4L17 8.4z" />
  </svg>
);
export const MoonIcon = (p: P) => (
  <S d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" {...p} />
);
export const MapIcon = (p: P) => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
    focusable="false"
    {...p}
  >
    <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
  </svg>
);
export const PlayIcon = (p: P) => <S vb="0 0 16 16" d="M4.5 2.5v11l9-5.5z" {...p} />;
export const PauseIcon = (p: P) => <S vb="0 0 16 16" d="M4 3h3v10H4zM9 3h3v10H9z" {...p} />;
export const PrevIcon = (p: P) => <S vb="0 0 16 16" d="M11.5 2.5v11l-9-5.5z" {...p} />;
export const FirstIcon = (p: P) => <S vb="0 0 16 16" d="M3 3h2v10H3zM13 3v10L6 8z" {...p} />;
export const LastIcon = (p: P) => <S vb="0 0 16 16" d="M11 3h2v10h-2zM3 3v10l7-5z" {...p} />;
export const FileIcon = (p: P) => <S vb="0 0 16 16" d="M3 1h7l3 3v11H3z" {...p} />;
export const UserIcon = (p: P) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
    focusable="false"
    {...p}
  >
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
);
export const LockIcon = (p: P) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
    focusable="false"
    {...p}
  >
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
