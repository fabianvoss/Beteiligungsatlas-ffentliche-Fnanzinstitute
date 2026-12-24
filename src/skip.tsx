/** The sign for indirect holdings: an arrow from one to another past the one between. */
export function Skip({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 14.5C5 8.5 8.5 5 14 5M11 2l3.2 3L11 8" />
        <circle cx="19.2" cy="5" r="2.5" />
        <path d="M7.8 16.2l1.7-1.7M14.5 9.5l1.7-1.7" opacity=".5" />
        <circle cx="12" cy="12" r="1.6" opacity=".5" />
      </g>
      <circle cx="5" cy="19" r="2.9" fill="currentColor" />
    </svg>
  );
}
