export function Recliner({ className = "h-40 w-auto" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 280 210"
      role="img"
      aria-label="A recliner with a cup of coffee and a camera"
    >
      <ellipse cx="146" cy="188" rx="92" ry="10" fill="#4A3425" opacity="0.12" />
      <path d="M46 146h78l8 22H58z" fill="#C45A30" />
      <path d="M46 146h78v8H46z" fill="#A84B28" />
      <path d="M78 112c28-12 78-8 118 8l-8 42H86z" fill="#D2693A" />
      <path d="M124 40c28-12 78 2 90 28l6 62c-28-14-62-16-92-6l-8-48c0-16 2-28 4-36z" fill="#D2693A" />
      <path d="M140 52c22-8 58 0 68 18l-6 36c-20-8-42-8-58 4z" fill="#E0895C" />
      <path d="M70 104c-16 6-22 22-18 42l42 8 8-36z" fill="#C45E34" />
      <path d="M196 108c22 4 32 20 28 42l-40 8-6-38z" fill="#C45E34" />
      <rect x="62" y="168" width="156" height="16" rx="6" fill="#4A3425" />
      <circle cx="84" cy="188" r="8" fill="#3A281C" />
      <circle cx="198" cy="188" r="8" fill="#3A281C" />
      <rect x="58" y="78" width="26" height="18" rx="5" fill="#FFFBF3" stroke="#4A3425" strokeWidth="2" />
      <path d="M84 84c6 2 8 8 0 10" fill="none" stroke="#4A3425" strokeWidth="2" />
      <path d="M66 74c2-8 6-8 6 0M76 72c2-8 6-8 6 0" fill="none" stroke="#E8B04A" strokeWidth="2" strokeLinecap="round" />
      <rect x="188" y="86" width="40" height="26" rx="5" fill="#1F4E5F" />
      <circle cx="208" cy="99" r="8" fill="#FDF6E7" />
      <circle cx="208" cy="99" r="4" fill="#1F4E5F" />
      <rect x="198" y="80" width="14" height="8" rx="2" fill="#4A3425" />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <Recliner className={compact ? "h-11 w-auto" : "h-14 w-auto"} />
      <span className="leading-tight">
        <span className="block font-heading text-base text-teal sm:text-xl">The Lazy Man&apos;s Guide</span>
        <span className="block text-sm font-extrabold text-brown-soft">by Photo Dad</span>
      </span>
    </span>
  );
}
