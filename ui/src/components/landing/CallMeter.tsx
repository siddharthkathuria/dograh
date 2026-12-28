"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { USE_CASES } from "@/constants/useCases";
import { cn } from "@/lib/utils";

const SAMPLES = USE_CASES.flatMap((useCase) => (useCase.sample ? [useCase.sample] : []));
// The sample plays faster than a real call; the meter shows the call's own time.
const SPEED = 4;
const TICK_MS = 1000 / SPEED;

// Segments a to g of a seven-segment digit, as on the meter in a phone booth.
const SEGMENTS = ["M4 2h12l-3 3H7z", "M18 4v13l-3-2V7z", "M18 19v13l-3-3v-8z", "M4 34h12l-3-3H7z", "M2 19v13l3-3v-8z", "M2 4v13l3-2V7z", "M4 18l2-1.5h8l2 1.5-2 1.5H6z"];
const DIGITS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];

function Digit({ value }: { value: number }) {
  return (
    <svg viewBox="0 0 20 36" className="h-9 w-5 sm:h-11 sm:w-6">
      {SEGMENTS.map((path, index) => (
        <path key={path} d={path} className={DIGITS[value].includes("abcdefg"[index]) ? "fill-meter" : "fill-white/[.06]"} />
      ))}
    </svg>
  );
}

function Meter({ seconds }: { seconds: number }) {
  const [m1, m2, s1, s2] = `${String(Math.floor(seconds / 60)).padStart(2, "0")}${String(seconds % 60).padStart(2, "0")}`;
  return (
    <div className="flex items-center gap-1" aria-hidden>
      <Digit value={+m1} /><Digit value={+m2} />
      <span className="flex flex-col gap-2 px-0.5"><i className="size-1 rounded-full bg-meter" /><i className="size-1 rounded-full bg-meter" /></span>
      <Digit value={+s1} /><Digit value={+s2} />
    </div>
  );
}

/** A written sample call that plays line by line while a booth meter counts it. */
export function CallMeter() {
  const [active, setActive] = useState(0);
  const sample = SAMPLES[active];
  const end = sample.lines[sample.lines.length - 1].at + 5;
  // Rendered finished, so the whole call shows without scripts or with motion off.
  const [seconds, setSeconds] = useState(end);
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{ x: number; width: number } | null>(null);

  const play = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setSeconds(Infinity); return; }
    setSeconds(0);
    setPlaying(true);
  };

  useEffect(() => {
    const element = root.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      play();
    }, { threshold: 0.3 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (seconds >= end) { setPlaying(false); return; }
    const timer = setTimeout(() => setSeconds((value) => value + 1), TICK_MS);
    return () => clearTimeout(timer);
  }, [playing, seconds, end]);

  useEffect(() => {
    const measure = () => {
      const tab = tabs.current[active];
      if (tab) setIndicator({ x: tab.offsetLeft, width: tab.offsetWidth });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  const select = (index: number, focus = false) => {
    setActive(index);
    play();
    if (focus) tabs.current[index]?.focus();
    tabs.current[index]?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  };

  const shown = Math.min(seconds, end);
  const done = shown >= end;

  return (
    <div ref={root} className="w-full min-w-0 rounded-3xl bg-ink p-4 text-zinc-50 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">Sample call</p>
          <p className="mt-1 flex items-center gap-2 text-sm text-zinc-400">
            <span aria-hidden className={cn("size-2 rounded-full", done ? "bg-zinc-500" : "bg-emerald-400")} />
            {done ? "Call ended" : "On the line"}
          </p>
        </div>
        <Meter seconds={shown} />
      </div>

      <div role="tablist" aria-label="Sample calls" className="relative mt-5 flex overflow-x-auto rounded-full bg-white/[.07] p-1 [scrollbar-width:none]">
        {indicator && <span aria-hidden className="absolute inset-y-1 left-0 rounded-full bg-booth transition-[transform,width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none" style={{ transform: `translateX(${indicator.x}px)`, width: indicator.width }} />}
        {SAMPLES.map(({ tab }, index) => (
          <button
            key={tab} ref={(element) => { tabs.current[index] = element; }}
            type="button" role="tab" id={`sample-tab-${index}`} aria-controls="sample-call" aria-selected={index === active} tabIndex={index === active ? 0 : -1}
            onClick={() => select(index)}
            onKeyDown={(event) => {
              const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
              if (step) { event.preventDefault(); select((active + step + SAMPLES.length) % SAMPLES.length, true); }
            }}
            className={cn("relative min-h-11 flex-1 cursor-pointer whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white", index === active ? "text-ink" : "text-zinc-300 hover:text-white")}
          >{tab}</button>
        ))}
      </div>

      <div role="tabpanel" id="sample-call" aria-labelledby={`sample-tab-${active}`} className="mt-5">
        <ol key={active} className="flex min-h-[21rem] flex-col gap-3 sm:min-h-[19rem]">
          {sample.lines.map((line) => (
            <li key={line.at} className={cn("max-w-[88%] rounded-2xl px-4 py-2.5 text-[15px] leading-snug transition duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none", line.who === "agent" ? "self-start rounded-bl-md bg-white/10" : "self-end rounded-br-md bg-booth text-ink", shown >= line.at ? "opacity-100" : "translate-y-2 opacity-0")}>
              <span className="sr-only">{line.who === "agent" ? "Agent: " : "Caller: "}</span>{line.text}
            </li>
          ))}
        </ol>
        <div className="mt-4 flex min-h-11 items-center justify-between gap-3 border-t border-white/10 pt-4">
          <p className={cn("text-sm transition-opacity duration-500", done ? "opacity-100" : "opacity-0")}>
            <span className="text-zinc-400">Saved after the call: </span><span className="font-medium">{sample.result}</span>
          </p>
          <button type="button" onClick={play} aria-label="Play the sample call again" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-300 transition hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-white">
            <RotateCcw className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
