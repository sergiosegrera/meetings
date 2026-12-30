"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export type Consent = "accepted" | "declined";

/** The saved answer. `null` means not asked yet, and `undefined` that it isn't read yet, so nothing flashes. */
export function useConsent(storageKey = "consent") {
  const [consent, setConsent] = useState<Consent | null>();

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(storageKey);
    } catch {
      // Blocked storage: ask again each visit.
    }
    setConsent(saved === "accepted" || saved === "declined" ? saved : null);
  }, [storageKey]);

  const answer = (next: Consent | null) => {
    setConsent(next);
    try {
      if (next) localStorage.setItem(storageKey, next);
      else localStorage.removeItem(storageKey);
    } catch {
      // The answer still holds until the page is closed.
    }
  };

  return [consent, answer] as const;
}

/** Saying no is as easy as saying yes: two buttons, side by side. Place it with `className`. */
export function CookieConsent({ children, onAnswer, className }: { children: React.ReactNode; onAnswer: (answer: Consent) => void; className?: string }) {
  return (
    <section
      aria-label="Cookie consent"
      className={cn("rounded-xl bg-sheet p-3 text-foreground shadow-float transition-all duration-300 ease-out starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none", className)}
    >
      <p className="text-xs leading-5">{children}</p>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => onAnswer("declined")}>Decline</Button>
        <Button size="sm" onClick={() => onAnswer("accepted")}>Accept</Button>
      </div>
    </section>
  );
}
