import s from "./ui.module.css";

/** Two offset shells: the one being shed and the one underneath. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="2.5" width="13" height="13" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2.4 2.2" opacity="0.55" />
      <rect x="8.5" y="8.5" width="13" height="13" rx="3.5" fill="var(--free)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className={s.wordmark}>
      <Mark />
      Molt
    </span>
  );
}
