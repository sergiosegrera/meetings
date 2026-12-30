import { Markdown as MarkdownBase, type MarkdownComponentProps } from "@tanstack/markdown/react";
import { isValidElement } from "react";
import { cn } from "@/lib/cn";
import { CodeBlock } from "./code-block";

type Code = { className?: string; children?: string };

/** A fence becomes a code block, named by its language. A `diff` fence shows its added and removed lines. */
function Pre({ children }: MarkdownComponentProps<"pre">) {
  if (!isValidElement<Code>(children)) return <pre>{children}</pre>;
  const lang = children.props.className?.replace("language-", "") ?? "plaintext";
  return <CodeBlock className="max-w-none" file={lang === "plaintext" ? "text" : lang} lang={lang} diff={lang === "diff"} code={String(children.props.children).replace(/\n$/, "")} />;
}

const anchor = (Tag: React.ElementType) =>
  function Anchor(props: MarkdownComponentProps<"a">) {
    return <Tag {...props} className="text-accent-blue underline underline-offset-2" />;
  };

// The house type: Newsreader from 24px up, reading text 12 on 20, section headings 14.
const components = {
  h1: (props: MarkdownComponentProps<"h1">) => <h1 {...props} className="font-serif text-2xl leading-8" />,
  h2: (props: MarkdownComponentProps<"h2">) => <h2 {...props} className="pt-3 text-sm font-medium" />,
  h3: (props: MarkdownComponentProps<"h3">) => <h3 {...props} className="pt-1 text-xs font-medium" />,
  p: (props: MarkdownComponentProps<"p">) => <p {...props} className="leading-5" />,
  ul: (props: MarkdownComponentProps<"ul">) => <ul {...props} className="flex list-disc flex-col gap-1 pl-4 leading-5 marker:text-muted-foreground" />,
  ol: (props: MarkdownComponentProps<"ol">) => <ol {...props} className="numeric flex list-decimal flex-col gap-1 pl-4 leading-5 marker:text-muted-foreground" />,
  blockquote: (props: MarkdownComponentProps<"blockquote">) => <blockquote {...props} className="rounded-lg bg-muted px-3 py-2 text-muted-foreground" />,
  code: (props: MarkdownComponentProps<"code">) => <code {...props} className={cn("rounded-sm bg-muted px-1 py-0.5 font-mono", props.className)} />,
  a: anchor("a"),
  pre: Pre,
  hr: () => <div role="separator" className="mx-auto h-px w-12 bg-border" />,
  table: (props: MarkdownComponentProps<"table">) => (
    <div className="overflow-x-auto">
      <table {...props} className="w-full text-left [&_td]:h-8 [&_td]:px-2 [&_th]:h-8 [&_th]:bg-muted [&_th]:px-2 [&_th]:font-normal [&_th]:text-muted-foreground [&_th:first-child]:rounded-l-lg [&_th:last-child]:rounded-r-lg" />
    </div>
  ),
  img: (props: MarkdownComponentProps<"img">) => (
    // Its size isn't known ahead, so an image loader has nothing to work from.
    // eslint-disable-next-line nextjs/no-img-element, jsx-a11y/alt-text
    <img {...props} className="max-w-full rounded-lg" />
  ),
};

/** Text written in Markdown, set in the house type. Raw HTML in the source shows as text. */
export function Markdown({ children, className, linkAs, fill }: { children: string; className?: string; linkAs?: React.ElementType; fill?: boolean }) {
  return (
    <div className={cn("flex w-full max-w-140 flex-col gap-3 text-xs", fill && "max-w-none", className)}>
      <MarkdownBase components={linkAs ? { ...components, a: anchor(linkAs) } : components}>{children}</MarkdownBase>
    </div>
  );
}
