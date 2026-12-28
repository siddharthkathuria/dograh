// Two-column shell shared by the local sign-in and sign-up pages and the Stack
// Auth handler: the form on the left, a yellow brand panel on the right from lg up.

import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/BrandLogo";

const STEPS = ["Describe the agent", "Talk to it in your browser", "Put it on a phone number"];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen w-full bg-background lg:grid-cols-[55%_45%]">
      <main className="flex min-h-screen flex-col overflow-y-auto">
        <div className="flex min-h-full flex-1 items-center justify-center p-6 sm:p-10">
          <div className="page-enter w-full max-w-md space-y-6 rounded-2xl border border-border/60 bg-card p-6 shadow-lg sm:p-8">
            {/* The brand panel is hidden on small screens. */}
            <Link href="/" className="inline-block rounded-md lg:hidden">
              <BrandLogo className="h-8" />
            </Link>
            {children}
          </div>
        </div>
      </main>

      <aside className="hidden flex-col justify-between bg-booth p-10 text-ink lg:flex xl:p-14">
        <Link href="/" className="w-fit rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
          <BrandLogo className="h-9 [&_rect]:fill-ink [&_svg_g]:fill-booth [&_svg_g]:stroke-booth" />
        </Link>
        <h2 className="booth-type text-5xl xl:text-6xl">Someone always picks up.</h2>
        <ol className="max-w-sm divide-y divide-ink/20 border-y border-ink/20 text-base font-medium">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-baseline gap-4 py-3">
              <span className="font-mono text-sm">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
