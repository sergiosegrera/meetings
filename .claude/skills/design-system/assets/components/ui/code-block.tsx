"use client";

import { createHighlighter, type HighlightToken } from "@tanstack/highlight/core";
import { css } from "@tanstack/highlight/languages/css";
import { json } from "@tanstack/highlight/languages/json";
import { shell } from "@tanstack/highlight/languages/shell";
import { ts } from "@tanstack/highlight/languages/ts";
import { tsx } from "@tanstack/highlight/languages/tsx";
import { Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { ScrollArea } from "./scroll-area";

// Add a language here to highlight it. Anything else shows as plain text.
const highlighter = createHighlighter({ languages: [css, json, shell, ts, tsx] });

// The house theme: each kind of word in one of the accents.
const tones: Partial<Record<NonNullable<HighlightToken["className"]>, string>> = {
  keyword: "text-accent-purple",
  string: "text-accent-green",
  function: "text-accent-blue",
  number: "text-accent-orange",
  literal: "text-accent-orange",
  attr: "text-accent-orange",
  type: "text-accent-cyan",
  property: "text-accent-cyan",
  tag: "text-accent-red",
  comment: "text-muted-foreground",
  meta: "text-muted-foreground",
};

const marks: Record<string, string> = { "+": "bg-tint-green", "-": "bg-tint-red" };

/** Splits the highlighted words back into lines. */
function lines(code: string, lang: string) {
  const out: HighlightToken[][] = [[]];
  for (const token of highlighter.highlight(code, { lang }).tokens) {
    token.value.split("\n").forEach((value, index) => {
      if (index) out.push([]);
      if (value) out.at(-1)!.push({ ...token, value });
    });
  }
  return out;
}

const words = (line: HighlightToken[]) => line.map((token, index) => <span key={index} className={token.className && tones[token.className]}>{token.value}</span>);

/**
 * The language comes from the file name, or `lang`.
 * With `diff`, every line of `code` starts with "+", "-" or a space, and Copy gives the new version.
 * `lineNumbers` numbers the lines. A diff counts the new version, so removed lines have none.
 */
export function CodeBlock({ file, code, lang, diff, lineNumbers, className, fill }: { file: string; code: string; lang?: string; diff?: boolean; lineNumbers?: boolean; className?: string; fill?: boolean }) {
  const [copied, setCopied] = useState(false);
  const language = lang ?? (file === "Terminal" ? "shell" : file.slice(file.lastIndexOf(".") + 1));
  const source = diff ? code.split("\n") : [];
  const plain = diff ? source.map((line) => line.slice(1)).join("\n") : code;
  const copy = diff ? source.filter((line) => !line.startsWith("-")).map((line) => line.slice(1)).join("\n") : code;
  let number = 0;
  return (
    <figure className={cn("w-full max-w-120 rounded-lg bg-muted p-3", fill && "max-w-none", className)}>
      <figcaption className="flex items-center justify-between text-xs text-muted-foreground">
        {file}
        <button type="button" onClick={() => navigator.clipboard.writeText(copy).then(() => setCopied(true))} className="touch-target relative -my-1 flex h-6 items-center gap-1">
          <Copy aria-hidden className="size-3" />
          {copied ? "Copied" : "Copy"}
        </button>
      </figcaption>
      <ScrollArea label={file} className="mt-2">
        <pre className="font-mono text-xs leading-5">
          {lines(plain, language).map((line, index) => {
            if (!diff && !lineNumbers) {
              return (
                <span key={index}>
                  {index > 0 && "\n"}
                  {words(line)}
                </span>
              );
            }
            const mark = source[index]?.[0] ?? " ";
            if (mark !== "-") number += 1;
            return (
              <span key={index} className={cn("flex min-h-5 gap-2 px-1", marks[mark])}>
                {/* Selecting the code leaves the numbers and marks behind. */}
                {lineNumbers && <span className="numeric w-5 shrink-0 text-right text-muted-foreground select-none">{mark === "-" ? "" : number}</span>}
                {diff && <span className="w-2 shrink-0 text-muted-foreground select-none">{mark}</span>}
                <span>{words(line)}</span>
              </span>
            );
          })}
        </pre>
      </ScrollArea>
    </figure>
  );
}
