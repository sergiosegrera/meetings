import { cn } from "@/lib/cn";

// A book is an object, so its colors are the same in light and dark, like the brand blue.
export const bookColors = {
  black: "#1c1c1c",
  brand: "#0008ed",
  blue: "#4078f2",
  purple: "#a626a4",
  cyan: "#0184bc",
  green: "#50a14f",
  yellow: "#d4a106",
  orange: "#ee6c00",
  red: "#e82c2c",
};

const binding =
  "linear-gradient(90deg, #fff0, #fff0 12%, #ffffff40 29.25%, #fff0 50.5%, #fff0 75.25%, #ffffff40 91%, #fff0), linear-gradient(90deg, #00000008, #0000001a 12%, #0000 30%, #00000005 50%, #0003 73.5%, #00000080 75.25%, #00000026 85.25%, #0000)";

// Paper grain, drawn here so nothing is fetched from another site.
const grain =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E\")";

const Triangle = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
    <path d="M8 2l6 12H2z" fill="currentColor" />
  </svg>
);

/** `default` puts the color on the top of a black cover. `simple` colors the whole cover. */
export function Book({
  title,
  color = "brand",
  variant = "default",
  width = 150,
  textured,
  icon = <Triangle />,
  illustration,
}: {
  title: string;
  color?: keyof typeof bookColors;
  variant?: "default" | "simple";
  width?: number;
  textured?: boolean;
  icon?: React.ReactNode;
  illustration?: React.ReactNode;
}) {
  const cover = variant === "default" ? bookColors.black : bookColors[color];
  const bind = <div className="w-[8.2%] min-w-[8.2%] opacity-20" style={{ background: binding }} />;
  return (
    <div className="inline-block w-fit perspective-[900px]">
      <div
        className="relative aspect-49/60 transition-transform duration-250 ease-out transform-3d hover:-translate-x-2 hover:scale-[1.066] hover:-rotate-y-20 motion-reduce:transition-none"
        style={{ containerType: "inline-size", width }}
      >
        <div className="relative h-full overflow-hidden rounded-[8px_4px_4px_8px] shadow-float transform-[translateZ(0)]" style={{ background: cover }}>
          <div className={cn("grid h-full", variant === "default" && "grid-rows-[1fr_auto]")}>
            {variant === "default" && (
              <div className="relative flex overflow-hidden" style={{ background: bookColors[color] }}>
                {illustration && <div className="absolute inset-0">{illustration}</div>}
                {bind}
              </div>
            )}
            <div className="flex overflow-hidden">
              {bind}
              <div className="flex w-full flex-col gap-2 p-[6.1%] text-on-brand" style={{ containerType: "inline-size" }}>
                <p className="text-[10.5cqw] leading-tight font-semibold tracking-tight text-balance">{title}</p>
                {variant === "simple" ? illustration : icon}
              </div>
            </div>
          </div>
          {textured && <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-25 mix-blend-overlay" style={{ backgroundImage: grain }} />}
        </div>
        <div
          aria-hidden="true"
          className="absolute top-[3px]"
          style={{
            height: "calc(100% - 6px)",
            width: "calc(29cqw - 2px)",
            transform: `translateX(calc(${width}px - 29cqw / 2 - 3px)) rotateY(90deg) translateX(calc(29cqw / 2))`,
            background: "linear-gradient(90deg, #eaeaea, transparent 70%), linear-gradient(#fff, #fafafa)",
          }}
        />
        <div aria-hidden="true" className="absolute inset-0 rounded-[8px_4px_4px_8px] shadow-float" style={{ transform: "translateZ(-29cqw)", background: cover }} />
      </div>
    </div>
  );
}
