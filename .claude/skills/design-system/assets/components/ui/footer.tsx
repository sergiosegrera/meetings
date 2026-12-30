import { LinkArrow } from "./link-arrow";

export type FooterLink = { title: string; href: string };
export type FooterColumn = {
  title: string;
  links: FooterLink[];
  /** A second set under the first, set apart by space. */
  more?: FooterLink[];
};

/** Columns of links for the end of a page. Two across on a phone, as many as fit on wider screens. */
export function Footer({ columns, label = "Footer", linkAs }: { columns: FooterColumn[]; label?: string; linkAs?: React.ElementType }) {
  return (
    <footer className="w-full">
      <nav aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-4 gap-y-8">
        {columns.map((column) => (
          <div key={column.title}>
            <h2 className="pb-2 text-muted-foreground">{column.title}</h2>
            <div className="flex flex-col gap-8">
              {[column.links, column.more].map((links, index) =>
                links ? (
                  <ul key={index}>
                    {links.map((item) => (
                      <li key={item.title}>
                        <LinkArrow as={linkAs} href={item.href} className="block py-1.5 pointer-coarse:py-3">{item.title}</LinkArrow>
                      </li>
                    ))}
                  </ul>
                ) : null,
              )}
            </div>
          </div>
        ))}
      </nav>
    </footer>
  );
}
