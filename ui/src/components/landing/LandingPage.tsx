import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/BrandLogo";
import { APP_NAME } from "@/constants/brand";
import { USE_CASES } from "@/constants/useCases";
import { cn } from "@/lib/utils";

import { CallMeter } from "./CallMeter";
import { Reveal } from "./Reveal";

const SECTIONS = [
  { href: "#how", label: "How it works" },
  { href: "#jobs", label: "What it can do" },
  { href: "#inside", label: "What’s included" },
];

const STEPS = [
  { title: "Describe it", text: "Write what the agent should say, ask and do, the way you’d brief a new receptionist. It asks you about anything you left out, then builds the call flow." },
  { title: "Try it", text: "Talk to it in your browser or have it ring your phone. Say what to change in plain words, and undo a change you don’t like." },
  { title: "Connect a number", text: "Link a number from your phone provider for incoming calls, or upload a contact list and let it call out." },
];

const INCLUDED: { title: string; items: string[] }[] = [
  { title: "On the call", items: ["Answers from your own documents", "Transfers to a person when it should", "Looks things up and takes action through your APIs", "Detects voicemail and leaves a message"] },
  { title: "After the call", items: ["Recording and full transcript", "The outcome and the details you asked it to collect", "Results sent to your systems by webhook", "Daily reports, and exports to CSV"] },
  { title: "For the team", items: ["Calling campaigns from a contact list", "A voice or chat button for your website", "A link to share an agent for feedback", "An API for your own software"] },
];

const CONNECTS = [
  { title: "Phone providers", items: ["Exotel", "Plivo", "Twilio", "Vobiz", "Telnyx", "Vonage", "Cloudonix", "WhatsApp calling", "your own SIP trunk"] },
  { title: "AI providers", items: ["OpenAI", "Google", "Groq", "Sarvam", "Deepgram", "ElevenLabs", "Azure", "OpenRouter", "models you host"] },
];

const wrap = "mx-auto w-full max-w-[1280px] px-[clamp(18px,4vw,56px)]";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink";

function ActionLink({ href, tone, className, children }: { href: string; tone: "solid" | "line"; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(
      "group inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold transition duration-200 active:scale-[.97] motion-reduce:active:scale-100", focus,
      tone === "solid" ? "bg-ink text-white hover:bg-ink/85" : "border-2 border-ink/80 text-ink hover:bg-ink hover:text-white",
      className,
    )}>{children}</Link>
  );
}

/** What a signed-out visitor sees at the root of the app. */
export function LandingPage({ signInHref, signUpHref }: {
  signInHref: string;
  /** Absent when this installation does not take new accounts. */
  signUpHref?: string;
}) {
  const start = signUpHref ?? signInHref;
  const startLabel = signUpHref ? "Create your agent" : "Sign in";
  return (
    <div className="page-enter bg-booth text-ink [color-scheme:light]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <header className={cn(wrap, "flex items-center justify-between gap-4 py-4")}>
        <Link href="/" className={cn("rounded-md", focus)}>
          <BrandLogo className="h-9 [&_rect]:fill-ink [&_svg_g]:fill-booth [&_svg_g]:stroke-booth" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 text-[15px] font-medium lg:flex">
          {SECTIONS.map((section) => <a key={section.href} href={section.href} className={cn("rounded-sm underline-offset-8 hover:underline", focus)}>{section.label}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          <Link href={signInHref} className={cn("inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-[15px] font-semibold hover:bg-ink/10", focus)}>Sign in</Link>
          {signUpHref && <ActionLink href={signUpHref} tone="solid" className="hidden min-h-11 whitespace-nowrap px-5 text-[15px] sm:inline-flex">Create account</ActionLink>}
        </div>
      </header>

      <main id="main">
        <section className={cn(wrap, "grid items-center gap-10 pb-24 pt-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:pb-32 lg:pt-14")}>
          <div>
            <h1 className="booth-type text-[clamp(44px,7vw,92px)]">Every call gets answered.</h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed sm:text-xl">
              Describe the phone agent your business needs. It answers, books, follows up and passes the call to you when a person is needed.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ActionLink href={start} tone="solid">{startLabel}<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></ActionLink>
              <ActionLink href="#how" tone="line">See how it works</ActionLink>
            </div>
          </div>
          <CallMeter />
        </section>

        {/* One sheet of paper sliding up over the yellow. */}
        <div className="rounded-t-[clamp(28px,5vw,64px)] bg-paper">
          <section id="how" className={cn(wrap, "scroll-mt-4 py-20 lg:py-28")}>
            <h2 className="booth-type max-w-3xl text-[clamp(32px,4.6vw,60px)]">Set up like a new hire, not like software.</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {STEPS.map((step, index) => (
                <li key={step.title}>
                  <Reveal delay={index * 90} className="border-t-2 border-ink pt-5">
                    <p className="font-mono text-sm">{index + 1}</p>
                    <h3 className="font-display mt-3 text-2xl font-bold tracking-tight">{step.title}</h3>
                    <p className="mt-3 text-[17px] leading-relaxed text-ink/75">{step.text}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </section>

          <section id="jobs" className={cn(wrap, "scroll-mt-4 pb-20 lg:pb-28")}>
            <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
              <div className="lg:sticky lg:top-10 lg:self-start">
                <h2 className="booth-type text-[clamp(32px,4.6vw,60px)]">Start from a job.</h2>
                <p className="mt-5 max-w-sm text-[17px] leading-relaxed text-ink/75">Each of these comes with a ready description. Use it as it is, or rewrite it for your business.</p>
              </div>
              <ul className="divide-y divide-ink/15 border-y border-ink/15">
                {USE_CASES.map((useCase) => (
                  <li key={useCase.id}>
                    <Reveal className="grid gap-1 py-5 sm:grid-cols-[13rem_1fr] sm:gap-6">
                      <h3 className="font-display text-xl font-bold tracking-tight">{useCase.title}</h3>
                      <p className="text-[17px] leading-relaxed text-ink/75">{useCase.summary}</p>
                    </Reveal>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <section id="inside" className="scroll-mt-4 bg-ink text-zinc-50">
          <div className={cn(wrap, "py-20 lg:py-28")}>
            <h2 className="booth-type max-w-3xl text-[clamp(32px,4.6vw,60px)]">The whole call, from ring to report.</h2>
            <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {INCLUDED.map((group, index) => (
                <Reveal key={group.title} delay={index * 90}>
                  <h3 className="font-display text-xl font-bold tracking-tight text-booth">{group.title}</h3>
                  <ul className="mt-4 space-y-3 text-[17px] leading-snug text-zinc-300">
                    {group.items.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </Reveal>
              ))}
            </div>
            <div className="mt-16 border-t border-white/15 pt-10">
              <h3 className="font-display text-2xl font-bold tracking-tight">Works with the accounts you already have</h3>
              <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-zinc-300">Bring your own phone number and AI keys. You pay those providers directly, and you can switch at any time.</p>
              <dl className="mt-8 grid gap-8 md:grid-cols-2">
                {CONNECTS.map((group) => (
                  <div key={group.title}>
                    <dt className="text-sm font-semibold text-zinc-400">{group.title}</dt>
                    <dd className="mt-3 text-lg leading-relaxed">{group.items.join(", ")}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section className={cn(wrap, "flex flex-col items-start gap-8 py-20 lg:flex-row lg:items-end lg:justify-between lg:py-28")}>
          <h2 className="booth-type max-w-3xl text-[clamp(38px,6vw,80px)]">Who’s answering your phone tonight?</h2>
          <ActionLink href={start} tone="solid" className="shrink-0">{startLabel}<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></ActionLink>
        </section>
      </main>

      <footer className="border-t border-ink/20">
        <div className={cn(wrap, "flex flex-col gap-3 py-6 text-sm sm:flex-row sm:items-center sm:justify-between")}>
          <p className="font-medium">{APP_NAME}</p>
          <p>Built on <a href="https://github.com/dograh-hq/dograh" target="_blank" rel="noopener noreferrer" className={cn("rounded-sm underline underline-offset-4", focus)}>Dograh</a>, open source under the BSD 2-Clause licence.</p>
        </div>
      </footer>
    </div>
  );
}
