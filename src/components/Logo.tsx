import Link from "next/link";

/** Logotipo original: carinha de cachorro com patinha + nome da marca. */
export function LogoMark({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="58" fill="#65B9ED" />
      <g transform="translate(60 64)">
        <ellipse cx="-30" cy="-6" rx="13" ry="26" fill="#319BD5" transform="rotate(22 -30 -6)" />
        <ellipse cx="30" cy="-6" rx="13" ry="26" fill="#319BD5" transform="rotate(-22 30 -6)" />
        <circle cx="0" cy="0" r="33" fill="#fff" />
        <circle cx="-12" cy="-5" r="4.5" fill="#384454" />
        <circle cx="12" cy="-5" r="4.5" fill="#384454" />
        <ellipse cx="0" cy="8" rx="7" ry="5" fill="#384454" />
        <path d="M-8 16 Q0 23 8 16" stroke="#384454" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M-3.5 19 Q0 29 3.5 19 Z" fill="#F49AC2" />
        <circle cx="-21" cy="9" r="4.5" fill="#F49AC2" opacity=".6" />
        <circle cx="21" cy="9" r="4.5" fill="#F49AC2" opacity=".6" />
      </g>
      <g transform="translate(92 26) scale(.7)" fill="#F49AC2">
        <ellipse cx="0" cy="8" rx="9" ry="7.5" />
        <ellipse cx="-9" cy="-4" rx="3.6" ry="4.6" />
        <ellipse cx="-3" cy="-9" rx="3.6" ry="4.6" />
        <ellipse cx="4" cy="-9" rx="3.6" ry="4.6" />
        <ellipse cx="10" cy="-4" rx="3.6" ry="4.6" />
      </g>
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="Cheiroso pra Cachorro — página inicial">
      <LogoMark className="h-11 w-11 transition-transform group-hover:animate-wiggle md:h-12 md:w-12" />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-xl font-bold text-brand-700 md:text-2xl">Cheiroso</span>
          <span className="whitespace-nowrap font-display text-sm font-semibold text-pink-700 md:text-base">
            <span className="text-ink-soft">pra</span> Cachorro
          </span>
        </span>
      )}
    </Link>
  );
}
