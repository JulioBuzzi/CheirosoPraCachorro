export function Paw({ className = "h-5 w-5", fill = "currentColor" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="-14 -15 28 31" className={className} aria-hidden="true" fill={fill}>
      <ellipse cx="0" cy="8" rx="9" ry="7.5" />
      <ellipse cx="-9" cy="-4" rx="3.6" ry="4.6" />
      <ellipse cx="-3" cy="-9" rx="3.6" ry="4.6" />
      <ellipse cx="4" cy="-9" rx="3.6" ry="4.6" />
      <ellipse cx="10" cy="-4" rx="3.6" ry="4.6" />
    </svg>
  );
}
