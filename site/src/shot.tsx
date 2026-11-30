import type { Picture as PictureData } from "../build/pictures.ts";
import type { Shot as ShotName } from "./film.ts";
import { shotMedia } from "./scenes.ts";
import { cn } from "./ui.tsx";

/** One still in two framings: the film's 16:9 cut, and its 9:16 cut on tall screens. */
export function Framed({
  wide,
  tall,
  alt,
  className,
  priority = false,
}: {
  wide: PictureData;
  tall: PictureData;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const portrait = "(max-aspect-ratio: 4/5)";
  return (
    <picture>
      <source
        media={portrait}
        type="image/avif"
        srcSet={tall.avif}
        sizes="max(100vw, 56.25vh)"
      />
      <source
        media={portrait}
        type="image/webp"
        srcSet={tall.webp}
        sizes="max(100vw, 56.25vh)"
      />
      <source type="image/avif" srcSet={wide.avif} sizes="max(100vw, 178vh)" />
      <source type="image/webp" srcSet={wide.webp} sizes="max(100vw, 178vh)" />
      <img
        src={wide.src}
        width={wide.width}
        height={wide.height}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={className}
        style={{ backgroundColor: wide.color }}
      />
    </picture>
  );
}

/**
 * A silent shot of the launch film over its last frame. With script and
 * motion, its first frame waits on top until the shot plays; `shots.ts`
 * fetches and plays it.
 */
export function Shot({ name, alt }: { name: ShotName; alt: string }) {
  const { first, last, video } = shotMedia[name];
  const cover = "absolute inset-0 size-full object-cover";
  return (
    <div data-shot={name} className="shot">
      <Framed {...last} alt={alt} className={cover} />
      <div className="shot-first">
        <Framed {...first} alt="" className={cover} />
      </div>
      <video
        muted
        playsInline
        preload="none"
        disablePictureInPicture
        aria-hidden
        tabIndex={-1}
        data-wide={video.wide}
        data-tall={video.tall}
        className={cn(cover, "pointer-events-none")}
      />
    </div>
  );
}
