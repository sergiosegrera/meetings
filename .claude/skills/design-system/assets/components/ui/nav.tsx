"use client";

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger, NavigationMenuViewport } from "@ui-sdk/react/navigation-menu";
import { Pagination, PaginationEllipsis, PaginationItem, PaginationLink, PaginationList, PaginationNext, PaginationPrevious } from "@ui-sdk/react/pagination";
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/react/tree";
import { ChevronDown, ChevronLeft, ChevronRight, Ellipsis, FileText, Folder, LayoutDashboard, MessageCircle, ReceiptText, Wallet } from "lucide-react";
import { Fragment, useState } from "react";
import { cn, controlSizes, type ControlSize } from "@/lib/cn";

export function TabBar({ tabs, label, size = "md" }: { tabs: { value: string; content: React.ReactNode }[]; label: string; size?: ControlSize }) {
  return (
    <Tabs defaultValue={tabs[0]?.value}>
      <TabsList aria-label={label} className="group relative flex gap-1">
        <TabsIndicator className="absolute top-(--active-tab-top) left-(--active-tab-left) h-(--active-tab-height) w-(--active-tab-width) rounded-lg bg-card transition-all duration-200 ease-out not-data-visible:hidden data-[activation-direction=none]:transition-none motion-reduce:transition-none" />
        {tabs.map((tab) => (
          <TabsTab key={tab.value} value={tab.value} className={cn(controlSizes[size], "touch-target relative rounded-lg px-3 text-muted-foreground hover:text-foreground data-selected:bg-card data-selected:text-foreground group-has-data-visible:data-selected:bg-transparent")}>
            {tab.value}
          </TabsTab>
        ))}
      </TabsList>
      {tabs.map((tab) => (
        <TabsPanel key={tab.value} value={tab.value} className="p-3 text-muted-foreground">
          {tab.content}
        </TabsPanel>
      ))}
    </Tabs>
  );
}

export function Pager({ pages }: { pages: number }) {
  const [page, setPage] = useState(2);
  const step = "touch-target relative numeric grid size-8 place-items-center rounded-lg text-muted-foreground not-data-current:not-aria-disabled:hover:bg-hover data-current:bg-card data-current:text-foreground aria-disabled:opacity-40";
  return (
    <Pagination aria-label="Pages" pageCount={pages} page={page} onPageChange={setPage}>
      <PaginationList className="flex gap-1">
        {({ items }) => (
          <>
          <PaginationItem>
            <PaginationPrevious aria-label="Previous page" className={step}>
              <ChevronLeft className="size-4" />
            </PaginationPrevious>
          </PaginationItem>
          {items.map((item) => (
            <PaginationItem key={item}>
              {typeof item === "number" ? <PaginationLink page={item} className={step} /> : <PaginationEllipsis className={step} />}
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationNext aria-label="Next page" className={step}>
              <ChevronRight className="size-4" />
            </PaginationNext>
          </PaginationItem>
          </>
        )}
      </PaginationList>
    </Pagination>
  );
}

export function Breadcrumbs({ path, linkAs: Link = "a" }: { path: (string | { title: string; href: string })[]; linkAs?: React.ElementType }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-1">
        {path.map((step) => (typeof step === "string" ? { title: step, href: "#" } : step)).map((crumb, index) => (
          <Fragment key={crumb.title}>
            {index > 0 && <ChevronRight aria-hidden className="size-3.5 text-muted-foreground" />}
            <li>
              <Link href={crumb.href} aria-current={index === path.length - 1 ? "page" : undefined} className="touch-target relative rounded-lg px-2 py-1 text-muted-foreground hover:bg-card aria-[current]:font-medium aria-[current]:text-foreground">
                {crumb.title}
              </Link>
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}

// One panel resizes between menus while their contents slide past each other.
const slide = cn(
  "absolute top-0 left-0 w-70 p-1 transition-all duration-200 ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none",
  "data-[motion=from-end]:data-starting-style:translate-x-12 data-[motion=to-end]:data-ending-style:translate-x-12",
  "data-[motion=from-start]:data-starting-style:-translate-x-12 data-[motion=to-start]:data-ending-style:-translate-x-12",
);

export function TopNav({ items, linkAs: Link = "a" }: { items: { label: string; links: { title: string; detail: string; href?: string }[] }[]; linkAs?: React.ElementType }) {
  return (
    <NavigationMenu aria-label="Main">
      <NavigationMenuList className="flex gap-1">
        {items.map((item) => (
          <NavigationMenuItem key={item.label} value={item.label}>
            <NavigationMenuTrigger className="touch-target group relative flex h-8 items-center gap-1 rounded-lg px-3 font-medium text-muted-foreground data-open:bg-card data-open:text-foreground">
              {item.label}
              <ChevronDown aria-hidden className="size-3.5 transition-transform group-data-open:rotate-180 motion-reduce:transition-none" />
            </NavigationMenuTrigger>
            <NavigationMenuContent className={slide}>
              {item.links.map((link) => (
                <NavigationMenuLink key={link.title} href={link.href ?? "#"} render={<Link />} className="block rounded-lg px-3 py-2 hover:bg-border focus:bg-border">
                  <span className="block font-medium">{link.title}</span>
                  <span className="block text-xs text-muted-foreground">{link.detail}</span>
                </NavigationMenuLink>
              ))}
            </NavigationMenuContent>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
      <NavigationMenuViewport className="h-(--viewport-height) w-(--viewport-width) origin-(--transform-origin) overflow-hidden rounded-xl bg-popover shadow-float transition-all duration-200 ease-out data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0 motion-reduce:transition-none" />
    </NavigationMenu>
  );
}

export type Node = { name: string; children?: Node[] };

export function FileTree({ nodes, label }: { nodes: Node[]; label: string }) {
  const render = (items: Node[], prefix: string) =>
    items.map((node) => {
      const path = `${prefix}/${node.name}`;
      const Icon = node.children ? Folder : FileText;
      return (
        <TreeItem key={path} value={path}>
          <TreeItemLabel className="group flex h-8 items-center gap-2 rounded-lg px-2 text-muted-foreground pointer-coarse:h-11 hover:bg-muted data-selected:bg-card data-selected:text-foreground">
            {node.children ? (
              <TreeItemIndicator>
                <ChevronRight className="size-3.5 transition-transform group-data-expanded:rotate-90 motion-reduce:transition-none" />
              </TreeItemIndicator>
            ) : (
              <span className="size-3.5" />
            )}
            <Icon aria-hidden className="size-4" />
            {node.name}
          </TreeItemLabel>
          {node.children && <TreeGroup className="pl-4">{render(node.children, path)}</TreeGroup>}
        </TreeItem>
      );
    });
  return (
    <Tree aria-label={label} defaultExpanded={nodes.map((node) => `/${node.name}`)} className="w-64">
      {render(nodes, "")}
    </Tree>
  );
}

// Sidebar rows sit close and fold inside a clipping panel, so the focus ring is drawn inside them.
export function SidebarItem({ icon: Icon, label, active, onClick, href, as }: {
  icon?: typeof Folder;
  label: string;
  active?: boolean;
  onClick?: () => void;
  /** Makes the item a link. */
  href?: string;
  /** A router's link to render instead of `a`, such as Link from next/link. */
  as?: React.ElementType;
}) {
  const Tag: React.ElementType = href ? (as ?? "a") : "button";
  return (
    <Tag type={href ? undefined : "button"} href={href} onClick={onClick} aria-current={active ? "page" : undefined} data-sound-hover className={cn("flex h-8 pointer-coarse:h-11 w-52 shrink-0 items-center gap-2 rounded-lg px-2 font-medium focus-visible:-outline-offset-2", active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-hover hover:text-foreground")}>
      {Icon && <Icon aria-hidden className="size-4" />}
      {label}
    </Tag>
  );
}

/** A title over a group of sidebar items. With `collapsible`, the title folds the group away. */
export function SidebarSection({ title, collapsible, defaultOpen = true, children }: { title: string; collapsible?: boolean; defaultOpen?: boolean; children: React.ReactNode }) {
  const heading = "flex h-8 w-full items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground/70 focus-visible:-outline-offset-2";
  const items = "flex flex-col gap-0.5";
  if (!collapsible) {
    return (
      <div role="group" aria-label={title}>
        <p aria-hidden className={heading}>{title}</p>
        <div className={items}>{children}</div>
      </div>
    );
  }
  return (
    <Collapsible defaultOpen={defaultOpen}>
      <CollapsibleTrigger className={cn(heading, "group pointer-coarse:h-11 hover:text-foreground")}>
        {title}
        <ChevronRight aria-hidden className="size-3 transition-transform group-data-open:rotate-90 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden transition-all duration-200 ease-out data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none">
        <div className={items}>{children}</div>
      </CollapsiblePanel>
    </Collapsible>
  );
}

const bottom = [
  ["Chat", MessageCircle],
  ["Dashboard", LayoutDashboard],
  ["Transactions", ReceiptText],
  ["Accounts", Wallet],
  ["More", Ellipsis],
] as const;

export function BottomNav() {
  const [active, setActive] = useState("Chat");
  return (
    <nav aria-label="Primary" className="inline-flex gap-1 rounded-xl bg-popover p-1 shadow-float">
      {bottom.map(([label, Icon]) => (
        <button key={label} type="button" aria-label={label} aria-current={active === label ? "page" : undefined} onClick={() => setActive(label)} className="grid size-12 place-items-center rounded-lg text-muted-foreground hover:text-foreground aria-[current]:bg-border aria-[current]:text-foreground">
          <Icon className="size-5" />
        </button>
      ))}
    </nav>
  );
}
