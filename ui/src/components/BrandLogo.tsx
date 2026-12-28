import { APP_NAME } from "@/constants/brand";
import { cn } from "@/lib/utils";

/** The S is a handset: two cups joined by a cord. Also drawn in app/icon.svg. */
function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("aspect-square shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-booth" />
      <g className="fill-ink stroke-ink">
        <path
          d="M22 10.4C21 8 18.8 7 16 7c-3.7 0-6.2 1.9-6.2 4.6 0 5.9 12.4 2.9 12.4 8.8C22.2 23.1 19.7 25 16 25c-2.8 0-5-1-6-3.4"
          fill="none" strokeWidth="3" strokeLinecap="round"
        />
        <circle cx="22" cy="10.4" r="2.6" />
        <circle cx="10" cy="21.6" r="2.6" />
      </g>
    </svg>
  );
}

// Height is set by the caller through className (e.g. "h-7"). The name takes
// the surrounding text colour; pass `inverse` on a surface that is always dark
// and `mark` for the square symbol alone.
export function BrandLogo({
  className,
  inverse = false,
  mark = false,
}: {
  className?: string;
  inverse?: boolean;
  mark?: boolean;
}) {
  if (mark) {
    return (
      <span role="img" aria-label={APP_NAME} className={cn("inline-flex", className)}>
        <Mark className="h-full" />
      </span>
    );
  }
  return (
    <span className={cn("inline-flex w-fit select-none items-center gap-2.5", inverse && "text-zinc-50", className)}>
      <Mark className="h-full" />
      <span className="font-display whitespace-nowrap text-[15px] font-bold leading-none tracking-tight">{APP_NAME}</span>
    </span>
  );
}
