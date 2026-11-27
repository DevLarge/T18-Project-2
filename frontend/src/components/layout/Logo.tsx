/** Logo mark: a cork with a crown. Decorative, as the name is always shown next to it. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M7 11 9.5 4l4 4L16 3l2.5 5 4-4L25 11z" fill="var(--cork-300)" />
      <rect x="9" y="12" width="14" height="17" rx="3" fill="var(--cork-400)" />
      <g fill="var(--cork-500)">
        <circle cx="13" cy="17" r="1.2" />
        <circle cx="19" cy="19" r="1.1" />
        <circle cx="14.5" cy="24" r="1" />
        <circle cx="19.5" cy="25" r="0.9" />
      </g>
    </svg>
  );
}
