import type { ReactNode } from "react";
import { Glyph } from "../../controlApp/src/ui/Glyph.tsx";
import { cn } from "../../controlApp/src/ui/styles.ts";
import type { Picture as PictureData } from "../build/pictures.ts";
import { BrandMark } from "./BrandMark.tsx";
import { useSite } from "./context.ts";
import { betaApplicationUrl } from "./facts.ts";
import { clock, film } from "./film.ts";

export { cn, Glyph };

export function Picture({
  picture,
  alt,
  sizes,
  className,
  focus,
  settle = false,
  priority = false,
  lazy = !priority,
}: {
  picture: PictureData;
  alt: string;
  sizes: string;
  className?: string;
  /** What a cropped picture keeps in view, as an object-position. */
  focus?: string;
  /** A whole scene: it fades up from its own colour as it arrives. */
  settle?: boolean;
  /** Above the fold: fetch first. */
  priority?: boolean;
  /** Small images inside revealed content load with it, not on scroll. */
  lazy?: boolean;
}) {
  return (
    <picture>
      <source type="image/avif" srcSet={picture.avif} sizes={sizes} />
      <source type="image/webp" srcSet={picture.webp} sizes={sizes} />
      <img
        src={picture.src}
        width={picture.width}
        height={picture.height}
        alt={alt}
        loading={lazy ? "lazy" : "eager"}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
        className={className}
        data-settle={settle ? "" : undefined}
        style={
          focus || settle
            ? {
                objectPosition: focus,
                backgroundColor: settle ? picture.color : undefined,
              }
            : undefined
        }
      />
    </picture>
  );
}

/**
 * The primary action, shared by product entry and direct download links. Its
 * colours come from the surface it stands on: blue on paper, wool at night.
 */
export function Action({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      data-analytics-event={
        href === betaApplicationUrl ? "beta_form_open" : undefined
      }
      className={cn(
        "action inline-flex h-13 items-center gap-2.5 rounded-full px-5.5 text-[1rem] font-medium whitespace-nowrap sm:px-7",
        className,
      )}
    >
      {children}
    </a>
  );
}

/** All product entry points use the download page's actual release phase. */
export function DownloadAction({ compact = false }: { compact?: boolean }) {
  const { release } = useSite();
  return (
    <Action
      href="/download/"
      className={cn(compact && "h-10 gap-2 px-4 text-small")}
    >
      <BrandMark
        name="apple"
        className={cn(
          "action-mark shrink-0",
          compact ? "size-4" : "size-[18px]",
        )}
      />
      {release ? "下载 Mochi" : "申请内测"}
    </Action>
  );
}

/**
 * Opens the launch film; a link to the film itself until the theater takes
 * over. `screen` is the one laid on the film's own picture.
 */
export function FilmAction({ screen = false }: { screen?: boolean }) {
  return (
    <a
      href={film.wide.url}
      data-film
      className={cn(
        "film-action inline-flex items-center rounded-full font-medium whitespace-nowrap",
        screen
          ? "film-action-screen gap-4 p-2.5 pr-9 text-[1.1875rem]"
          : "h-13 gap-2.5 pr-5 pl-2 text-[1rem] sm:gap-3 sm:pr-6",
      )}
    >
      <span
        className={cn(
          "film-action-disc flex items-center justify-center rounded-full",
          screen ? "size-14" : "size-9",
        )}
      >
        <svg
          viewBox="0 0 16 16"
          className={screen ? "size-5" : "size-3.5"}
          aria-hidden
        >
          <path
            d="M4.6 2.5c0-.8.86-1.28 1.54-.87l8.02 4.97c.64.4.64 1.34 0 1.74l-8.02 4.97c-.68.42-1.54-.07-1.54-.87V2.5Z"
            fill="currentColor"
            transform="translate(-1 .2)"
          />
        </svg>
      </span>
      {screen ? "播放短片" : "看短片"}
      <span className="tabular-nums opacity-65">
        <span className="tall:hidden">{clock(film.wide.seconds)}</span>
        <span className="hidden tall:inline">{clock(film.tall.seconds)}</span>
      </span>
    </a>
  );
}

/** A quiet text route, for the second choice beside an Action. */
export function Route({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a href={href} className={cn("route inline-flex items-center", className)}>
      {children}
    </a>
  );
}

/**
 * Chinese has no spaces to break at, and Safari cannot find phrases itself.
 * `|` marks where a line may break; each phrase otherwise stays whole.
 */
export function Phrases({ text }: { text: string }) {
  return text.split("|").map((phrase) => (
    <span key={phrase} className="inline-block">
      {phrase}
    </span>
  ));
}

/** Running Chinese that breaks only after a clause, for titles nobody marked. */
export function Clauses({ text }: { text: string }) {
  return <Phrases text={text.replace(/[，：]/g, "$&|")} />;
}

export function Section({
  id,
  className,
  children,
  labelledBy,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
  labelledBy?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("site-section", className)}
    >
      <div className="site-container">{children}</div>
    </section>
  );
}

/** A section title in the film's Song face; `|` marks where its Chinese may break. */
export function Display({
  id,
  text,
  className,
}: {
  id: string;
  text: string;
  className?: string;
}) {
  return (
    <h2
      id={id}
      data-arrive=""
      className={cn("font-song section-title", className)}
    >
      <Phrases text={text} />
    </h2>
  );
}
