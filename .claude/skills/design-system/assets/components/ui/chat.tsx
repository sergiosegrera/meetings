"use client";

import { ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { blurOnEscape, cn } from "@/lib/cn";
import { Button } from "./button";

export function MessageBubble({ from = "them", reaction, children }: { from?: "me" | "them"; reaction?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex", from === "me" && "justify-end")}>
      <div className={cn("relative max-w-80 rounded-xl px-3 py-2", from === "me" ? "bg-card" : "bg-muted", reaction && "mb-4")}>
        {children}
        {reaction && <span className="absolute -bottom-4 left-2 rounded-full bg-popover px-2 text-xs leading-6 shadow-float">{reaction}</span>}
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div role="status" aria-label="Typing" className="inline-flex h-9 items-center gap-1 rounded-xl bg-muted px-3">
      {[0, 150, 300].map((delay) => (
        <span key={delay} className="size-1.5 animate-pulse rounded-full bg-muted-foreground" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </div>
  );
}

export function Composer({ onSend, placeholder = "Ask anything...", fill }: { onSend?: (text: string) => void; placeholder?: string; fill?: boolean }) {
  const [text, setText] = useState("");
  return (
    <form
      className={cn("flex w-full max-w-120 items-center gap-2 rounded-xl bg-muted p-2", fill && "max-w-none")}
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSend?.(text.trim());
        setText("");
      }}
    >
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Attach">
        <Plus className="size-4" />
      </Button>
      <input aria-label="Message" onKeyDown={blurOnEscape} placeholder={placeholder} value={text} onChange={(event) => setText(event.target.value)} className="h-7 flex-1 bg-transparent outline-none pointer-coarse:h-9 placeholder:text-muted-foreground" />
      <Button type="submit" size="icon-sm" aria-label="Send">
        <ArrowUp className="size-4" />
      </Button>
    </form>
  );
}
