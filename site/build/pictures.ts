import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import sharp, { type Sharp } from "sharp";
import type { Plugin } from "vite";

/** One raster prepared for the page: the same widths in AVIF and WebP. */
export interface Picture {
  width: number;
  height: number;
  avif: string;
  webp: string;
  src: string;
  /** Its average colour, shown until the picture arrives. */
  color: string;
}

type Format = "avif" | "webp" | "png";

const encoders: Record<Format, (image: Sharp) => Sharp> = {
  avif: (image) => image.avif({ quality: 58, effort: 5 }),
  webp: (image) => image.webp({ quality: 82, alphaQuality: 90, effort: 5 }),
  png: (image) => image.png({ compressionLevel: 9, palette: false }),
};

interface Variant {
  /** Part of the output's name, so two variants never share a file. */
  name: string;
  crop?: { left: number; top: number; width: number; height: number };
  blur?: number;
}

function readVariant(params: URLSearchParams, id: string): Variant {
  const crop = params.get("crop")?.split(",").map(Number);
  const blur = params.has("blur") ? Number(params.get("blur")) : undefined;
  if (crop && (crop.length !== 4 || !crop.every(Number.isSafeInteger)))
    throw new Error(`Invalid picture crop in ${id}`);
  if (blur !== undefined && !(blur > 0))
    throw new Error(`Invalid picture blur in ${id}`);
  return {
    name: `${crop ? `-c${crop.join("_")}` : ""}${blur ? `-b${blur}` : ""}`,
    ...(crop && {
      crop: {
        left: crop[0]!,
        top: crop[1]!,
        width: crop[2]!,
        height: crop[3]!,
      },
    }),
    ...(blur && { blur }),
  };
}

async function averageColor(image: Sharp) {
  const { data } = await image
    .flatten({ background: "#f7f5f0" })
    .resize(1, 1, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return `#${[...data.subarray(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * `image.png?w=320,640&picture` imports a {@link Picture};
 * `image.png?w=180&png` imports the URL of one resized PNG (icons).
 * `crop=x,y,width,height` (source pixels) takes part of the picture first;
 * `blur=sigma` softens it, so that the page never has to.
 * File names derive from the source bytes, so the client and server builds
 * agree on every URL. Both builds emit: most pictures belong to server-only
 * sections, and `build/site.ts` gathers the server build's assets.
 */
export function pictures(): Plugin {
  const encoded = new Map<string, Promise<Buffer>>();
  const open = (file: string, { crop, blur }: Variant) => {
    let image = sharp(file);
    if (crop) image = image.extract(crop);
    return blur ? image.blur(blur) : image;
  };
  const encode = (
    file: string,
    variant: Variant,
    width: number,
    format: Format,
  ) => {
    const key = `${file}:${variant.name}:${width}:${format}`;
    const cached = encoded.get(key);
    if (cached) return cached;
    const pending = encoders[format](
      open(file, variant).resize({ width, withoutEnlargement: true }),
    ).toBuffer();
    encoded.set(key, pending);
    return pending;
  };

  const emitted = new Set<string>();

  return {
    name: "mochi-pictures",
    enforce: "pre",
    buildStart() {
      emitted.clear();
    },
    async resolveId(source, importer) {
      const [path, query] = source.split("?");
      if (!query || !/&(picture|png)$/.test(query)) return null;
      const resolved = await this.resolve(path!, importer, { skipSelf: true });
      return resolved ? `${resolved.id}?${query}` : null;
    },
    async load(id) {
      const [file, query] = id.split("?");
      if (!file || !query || !/&(picture|png)$/.test(query)) return null;
      const params = new URLSearchParams(query);
      const source = await readFile(file);
      const digest = createHash("sha256")
        .update(source)
        .digest("hex")
        .slice(0, 10);
      const stem = basename(file, extname(file))
        .replace(/[^A-Za-z0-9-]/g, "-")
        .toLowerCase();
      const variant = readVariant(params, id);
      const emit = async (width: number, format: Format) => {
        const fileName = `assets/${stem}-${digest}${variant.name}-${width}.${format}`;
        if (!emitted.has(fileName)) {
          emitted.add(fileName);
          this.emitFile({
            type: "asset",
            fileName,
            source: await encode(file, variant, width, format),
          });
        }
        return `/${fileName}`;
      };

      const widths = (params.get("w") ?? "").split(",").map(Number);
      if (params.has("png")) {
        const width = widths[0]!;
        if (!Number.isSafeInteger(width) || width <= 0)
          throw new Error(`Invalid PNG width in ${id}`);
        return `export default ${JSON.stringify(await emit(width, "png"))};`;
      }

      const whole = await sharp(source).metadata();
      if (!whole.width || !whole.height)
        throw new Error(`Unreadable picture ${file}`);
      const metadata = variant.crop ?? {
        width: whole.width,
        height: whole.height,
      };
      if (!widths.every((w) => Number.isSafeInteger(w) && w > 0))
        throw new Error(`Invalid picture widths in ${id}`);
      const unique = [
        ...new Set(widths.map((width) => Math.min(width, metadata.width))),
      ].sort((a, b) => a - b);
      const srcset = async (format: Format) =>
        (
          await Promise.all(
            unique.map(
              async (width) => `${await emit(width, format)} ${width}w`,
            ),
          )
        ).join(", ");
      const largest = unique.at(-1)!;
      const picture: Picture = {
        width: largest,
        height: Math.round((metadata.height * largest) / metadata.width),
        avif: await srcset("avif"),
        webp: await srcset("webp"),
        src: await emit(largest, "webp"),
        color: await averageColor(open(file, variant)),
      };
      return `export default ${JSON.stringify(picture)};`;
    },
  };
}
