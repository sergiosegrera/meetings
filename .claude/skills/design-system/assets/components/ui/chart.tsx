"use client";

import type { ChartAssemblyInput, ThemeSpec } from "flint-chart";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/** The series colors, in the order they are handed out. Grey comes last, for an eighth series. */
const accents = ["accent-blue", "accent-purple", "accent-green", "accent-orange", "accent-cyan", "accent-red", "accent-yellow", "muted-foreground"];

/** A lone series is purple unless told otherwise. */
export type ChartColor = "accent-blue" | "accent-purple" | "accent-green" | "accent-orange" | "accent-cyan" | "accent-red" | "accent-yellow" | "brand" | "foreground";

const sizes = { sm: { card: "w-52", height: 72 }, md: { card: "w-80", height: 144 }, lg: { card: "w-162", height: 240 } };
export type ChartSize = keyof typeof sizes;

/** The design tokens as a Flint theme: no gridlines, axis lines or ticks, and accents for the data. */
function chartTheme(color: (token: string) => string, font: string, single: ChartColor): ThemeSpec {
  const label = { family: font, size: 12, color: color("muted-foreground") };
  const axis = { line: "omit", ticks: "omit" } as const;
  return {
    id: "a5o",
    ink: {
      surface: { source: "house", canvas: color("muted"), plot: color("muted") },
      text: { primary: color("foreground"), secondary: color("muted-foreground"), muted: color("muted-foreground") },
      series: { single: color(single), categorical: accents.map(color), status: { positive: color("accent-green"), negative: color("accent-red"), neutral: color("muted-foreground") } },
      accent: color(single),
    },
    type: { minSize: 10, axisLabel: label, axisTitle: label, keyLabel: label, valueLabel: label },
    structure: {
      axis: { categorical: axis, measure: axis },
      grid: { measure: "omit", category: "omit", zero: "omit" },
      frame: "omit",
      baseline: "omit",
    },
    marks: { cornerRadius: 4, strokeWeight: 1.5, interpolation: "linear", point: { presence: "omit" } },
  };
}

/** Vega can't read CSS variables, so the tokens are resolved to colors, again when the theme changes. */
function useChartTheme(single: ChartColor) {
  const [theme, setTheme] = useState<{ spec: ThemeSpec; background: string }>();
  useEffect(() => {
    const read = () => {
      const probe = document.body.appendChild(document.createElement("span"));
      const color = (token: string) => {
        probe.style.color = `var(--${token})`;
        const [r = 0, g = 0, b = 0] = getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number) ?? [];
        return `#${[r, g, b].map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;
      };
      setTheme({ spec: chartTheme(color, getComputedStyle(document.body).fontFamily, single), background: color("muted") });
      probe.remove();
    };
    read();
    const attribute = new MutationObserver(read);
    attribute.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    system.addEventListener("change", read);
    return () => {
      attribute.disconnect();
      system.removeEventListener("change", read);
    };
  }, [single]);
  return theme;
}

// Set after compiling, because Flint puts gridlines back whatever the theme says.
const flatAxis = { grid: false, domain: false, ticks: false };

/**
 * Any Flint chart, in the house theme, drawn to fill its container's width exactly, so the plot
 * and its labels line up with the text around it. Put it on a `bg-muted` fill.
 */
export function Chart({ spec, label, height = 144, color = "accent-purple" }: { spec: ChartAssemblyInput; label: string; height?: number; color?: ChartColor }) {
  const theme = useChartTheme(color);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // A spec written inline is a new object on every render, so its content is what redraws.
  const input = JSON.stringify(spec);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry?.contentRect.width ?? 0)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!theme || !width) return;
    let stale = false;
    let finalize: (() => void) | undefined;
    // Vega is large, so it only loads where a chart is drawn.
    Promise.all([import("flint-chart/vegalite"), import("vega-lite"), import("vega"), import("vega-tooltip")]).then(async ([flint, lite, vega, tooltip]) => {
      if (stale) return;
      const parsed: ChartAssemblyInput = JSON.parse(input);
      const chart = flint.assembleVegaLite({
        ...parsed,
        chart_spec: { ...parsed.chart_spec, baseSize: { width, height } },
        theme_spec: theme.spec,
        options: { addTooltips: true, ...parsed.options },
      });
      // Flint scales text up with the chart. Every size reads at the same 12px.
      const text = { labelFontSize: 12, titleFontSize: 12 };
      const flat = {
        ...chart,
        width,
        height,
        padding: 0,
        // The labels and legend count towards the size, so nothing hangs outside it.
        autosize: { type: "fit", contains: "padding" },
        background: "transparent",
        config: {
          ...chart.config,
          view: { ...chart.config?.view, stroke: null },
          axisX: { ...chart.config?.axisX, ...flatAxis, ...text, labelAngle: 0, labelOverlap: true, labelLimit: 120 },
          axisY: { ...chart.config?.axisY, ...flatAxis, ...text },
          legend: { ...chart.config?.legend, ...text },
        },
      };
      // One row above the plot. A donut keeps its radius, so its key goes beside it.
      const color = flat.encoding?.color;
      if (color && color.legend !== null) {
        const side = flat.encoding.theta ? { orient: "right", direction: "vertical" } : { orient: "top", direction: "horizontal", columns: Math.max(2, Math.floor(width / 72)) };
        color.legend = { ...side, title: null, offset: 12, padding: 0, symbolType: color.legend?.symbolType, format: color.legend?.format, labelFontSize: 12 };
      }
      // Flint widens a donut with many slices past a short chart, which would cut it off.
      const arc = flat.mark;
      if (typeof arc === "object" && arc.outerRadius > height / 2) {
        flat.mark = { ...arc, outerRadius: height / 2, innerRadius: ((arc.innerRadius ?? 0) * height) / 2 / arc.outerRadius };
      }
      // A waterfall picks its colors by position in the series, so they are set by meaning here.
      const status = theme.spec.ink?.series?.status;
      // Its connector lines are left out: each bar already starts where the one before ends.
      if (flat.layer && parsed.chart_spec.chartType === "Waterfall Chart") flat.layer = flat.layer.filter((layer: { mark?: { type?: string } }) => layer.mark?.type !== "rule");
      for (const layer of flat.layer ?? []) {
        if (layer.encoding?.color?.field === "__wf_color") {
          layer.encoding.color = { ...layer.encoding.color, scale: { domain: ["total", "increase", "decrease"], range: [status?.neutral, status?.positive, status?.negative] }, legend: null };
          // Rounded like the other bars.
          layer.mark = { type: "bar", cornerRadius: 4 };
        }
      }
      // Flint 1.2 puts first place at the bottom of a bump chart.
      const rank = flat.encoding?.y;
      if (parsed.chart_spec.chartType === "Bump Chart" && rank?.scale) rank.scale = { ...rank.scale, reverse: false };
      // Points are ringed in the fill behind them, not in white.
      const mark = flat.mark;
      if (typeof mark === "object" && typeof mark.point === "object") flat.mark = { ...mark, point: { ...mark.point, size: 48, stroke: theme.background, strokeWidth: 1.5 } };
      const view = new vega.View(vega.parse(lite.compile(flat).spec), {
        renderer: "svg",
        container: box.current!,
        // Styled by the theme's CSS, not by the library.
        tooltip: new tooltip.Handler({ disableDefaultStyle: true }).call,
        hover: true,
      });
      finalize = () => view.finalize();
      await view.runAsync();
    });
    return () => {
      stale = true;
      finalize?.();
    };
  }, [theme, width, height, input]);

  // The height is held while the chart loads, so nothing below it moves.
  // Inline size is contained, so a drawn chart never widens what holds it and can shrink again.
  return <div ref={box} role="img" aria-label={label} className="w-full overflow-hidden [contain:inline-size]" style={{ height }} />;
}

export function ChartCard({ title, total, size = "md", children }: { title: string; total?: string; size?: ChartSize; children: React.ReactNode }) {
  return (
    <figure className={cn("max-w-full rounded-xl bg-muted p-3", sizes[size].card)}>
      <figcaption className="mb-3">
        <span className="block text-xs text-muted-foreground">{title}</span>
        {total && <span className="numeric text-xl font-semibold">{total}</span>}
      </figcaption>
      {children}
    </figure>
  );
}

type CardProps = { title: string; total: string; size?: ChartSize };

export function BarChart({ title, total, data, size = "md", color }: CardProps & { data: { label: string; value: number }[]; color?: ChartColor }) {
  return (
    <ChartCard title={title} total={total} size={size}>
      <Chart
        height={sizes[size].height}
        color={color}
        label={`${title}: ${data.map((row) => `${row.label} ${row.value}`).join(", ")}`}
        spec={{
          data: { values: data },
          semantic_types: { label: "Category", value: "Quantity" },
          chart_spec: { chartType: "Bar Chart", encodings: { x: { field: "label", title: null }, y: { field: "value", title: null } } },
        }}
      />
    </ChartCard>
  );
}

/** `x` is a name for each step, such as a day, in the order to draw them. `color` is for a single series. */
export function LineChart({ title, total, data, size = "md", color }: CardProps & { data: { x: string; y: number; series: string }[]; color?: ChartColor }) {
  const several = new Set(data.map((row) => row.series)).size > 1;
  return (
    <ChartCard title={title} total={total} size={size}>
      <Chart
        height={sizes[size].height}
        color={color}
        label={title}
        spec={{
          data: { values: data },
          semantic_types: { x: "Category", y: "Quantity", series: "Category" },
          chart_spec: { chartType: "Line Chart", encodings: { x: { field: "x", title: null }, y: { field: "y", title: null }, ...(several && { color: { field: "series" } }) } },
        }}
      />
    </ChartCard>
  );
}

/** How a total was reached: each step rises or falls from the one before. A first and a last step that add up are drawn as totals. */
export function WaterfallChart({ title, total, data, size = "md" }: CardProps & { data: { label: string; value: number }[] }) {
  return (
    <ChartCard title={title} total={total} size={size}>
      <Chart
        height={sizes[size].height}
        label={`${title}: ${data.map((row) => `${row.label} ${row.value}`).join(", ")}`}
        spec={{
          data: { values: data },
          semantic_types: { label: "Category", value: "Quantity" },
          chart_spec: { chartType: "Waterfall Chart", encodings: { x: { field: "label", title: null }, y: { field: "value", title: null } } },
        }}
      />
    </ChartCard>
  );
}

/** Who leads over time: one line for each series, through its rank at each step, with first place on top. */
export function BumpChart({ title, total, data, size = "md" }: Omit<CardProps, "total"> & { total?: string; data: { x: string; series: string; rank: number }[] }) {
  return (
    <ChartCard title={title} total={total} size={size}>
      <Chart
        height={sizes[size].height}
        label={`${title}: ${data.map((row) => `${row.x} ${row.series} ${row.rank}`).join(", ")}`}
        spec={{
          data: { values: data },
          semantic_types: { x: "Category", rank: "Rank", series: "Category" },
          chart_spec: { chartType: "Bump Chart", encodings: { x: { field: "x", title: null }, y: { field: "rank", title: null }, color: { field: "series" } } },
        }}
      />
    </ChartCard>
  );
}
