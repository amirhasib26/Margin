/** A page with its margin ruled: the M sits to the right of the amber line. */
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="4" fill="#17243a" />
      <rect x="7.5" y="0" width="2" height="32" fill="#e5a94b" />
      <path d="M13 23V9l6 8 6-8v14" fill="none" stroke="#f7f5ef" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark />
      <span className="font-display text-[1.35rem] font-semibold tracking-[0.02em]">MARGIN</span>
    </span>
  );
}
