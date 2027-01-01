import { cn } from "cn";
import { Search, X } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { SortMenu } from "@/components/sort-menu";
import type { PublicFilter, Sort } from "@/lib/storefront";
import { LinkPending } from "./link-pending";
import { filterHref, SORT_LABEL } from "./params";
import { SearchInput } from "./search-input";

const TYPES = [
  [undefined, "All"],
  ["raw", "Raw"],
  ["graded", "Graded"],
  ["sealed", "Sealed"],
  ["other", "Other"],
] as const;

const LANGS = [
  ["en", "EN"],
  ["ja", "JP"],
  ["zh", "CN"],
] as const;

// Links and a GET form: filters work with no JS and every view is a URL.
// aria-current (not aria-pressed, which links may not carry) marks the chosen chips.
function Chip(props: { href: string; on: boolean; children: string }) {
  return (
    <Link
      href={props.href}
      scroll={false}
      aria-current={props.on ? "true" : undefined}
      className={cn(
        "store-chip relative grid h-11 shrink-0 place-items-center px-3.5 text-[0.90625rem]",
        props.on
          ? "bg-text font-semibold text-bg"
          : "font-medium text-muted-foreground shadow-[inset_0_0_0_1px_var(--border-strong)]",
      )}
    >
      {props.children}
      <LinkPending />
    </Link>
  );
}

function toggle<T>(list: T[] = [], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function Controls(props: { slug: string; f: PublicFilter }) {
  const { slug } = props;
  const selected =
    Number(Boolean(props.f.type)) +
    (props.f.langs?.length ?? 0) +
    Number(Boolean(props.f.q));
  // A new filter or search starts again at the first page.
  const f = {
    ...props.f,
    page: undefined,
    lotPage: undefined,
    item: undefined,
  };
  return (
    <div className="store-toolbar sticky top-0 z-10 -mx-4 border-b border-border bg-surface px-4 pt-3 pb-2.5 md:-mx-6 md:px-6 lg:mx-0 lg:flex lg:items-center lg:gap-4 lg:px-4">
      {/* A plain GET form until hydrated, then a client navigation. */}
      <Form
        action={`/${slug}`}
        role="search"
        className="flex h-12 items-center gap-2.5 bg-bg px-3.5 shadow-[inset_0_0_0_1px_var(--border-strong)] focus-within:shadow-[inset_0_0_0_2px_var(--focus)] lg:w-80 lg:shrink-0"
      >
        <Search
          aria-hidden
          className="size-[18px] shrink-0 text-muted-foreground"
        />
        {f.view && <input type="hidden" name="view" value={f.view} />}
        {f.lotSort && <input type="hidden" name="lotSort" value={f.lotSort} />}
        {f.type && <input type="hidden" name="type" value={f.type} />}
        {f.langs?.map((l) => (
          <input key={l} type="hidden" name="lang" value={l} />
        ))}
        {f.sort && <input type="hidden" name="sort" value={f.sort} />}
        <SearchInput defaultValue={f.q} />
        {f.q && (
          <Link
            href={filterHref(slug, { ...f, q: undefined })}
            aria-label="Clear search"
            className="grid size-11 place-items-center text-muted-foreground"
          >
            <X aria-hidden className="size-[18px]" />
          </Link>
        )}
      </Form>

      <nav
        aria-label="Filters"
        data-browse-nav
        className="mt-2.5 flex flex-wrap items-center gap-1.5 lg:mt-0"
      >
        {TYPES.map(([type, label]) => (
          <Chip
            key={label}
            href={filterHref(slug, {
              ...f,
              type: f.type === type ? undefined : type,
            })}
            on={f.type === type}
          >
            {label}
          </Chip>
        ))}
        <span
          aria-hidden
          className="hidden sm:block mx-1 h-6 w-px shrink-0 bg-border-strong"
        />
        {LANGS.map(([lang, label]) => (
          <Chip
            key={lang}
            href={filterHref(slug, { ...f, langs: toggle(f.langs, lang) })}
            on={Boolean(f.langs?.includes(lang))}
          >
            {label}
          </Chip>
        ))}
        {selected > 0 && (
          <Link
            href={filterHref(slug, {
              sort: f.sort,
              view: f.view,
              lotSort: f.lotSort,
            })}
            scroll={false}
            className="shop-action inline-flex min-h-11 items-center gap-1 rounded px-2 text-sm font-semibold text-brand-text"
          >
            <X aria-hidden size={16} />
            Clear {selected} {selected === 1 ? "filter" : "filters"}
          </Link>
        )}
      </nav>
    </div>
  );
}

export function StoreSort({ slug, f }: { slug: string; f: PublicFilter }) {
  const current = f.sort ?? "price-desc";
  return (
    <SortMenu
      options={(Object.keys(SORT_LABEL) as Sort[]).map((s) => ({
        label: SORT_LABEL[s],
        href: filterHref(slug, { ...f, sort: s, page: undefined }),
        on: s === current,
      }))}
    />
  );
}
