/**
 * The link preview: the film's last night, with Mochi awake on the edge of
 * the lit screen and its name on the dark glass beside it.
 *
 *   bun run site:share   sets the words again, after the tagline changes
 *
 * The words are set in Songti SC and PingFang SC, which only a Mac with those
 * faces can do. They are therefore set once and kept as a picture, so that
 * every machine builds the same preview; the build fails if they are stale.
 */
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { tagline } from "../src/facts.ts";

const media = resolve(import.meta.dir, "../src/media");
const [width, height, left] = [1200, 630, 660];
const lines = [
  { text: "Mochi 麻薯", y: 300, size: 76, face: "Songti SC", weight: 700 },
  { text: tagline, y: 364, size: 34, face: "PingFang SC", weight: 400 },
];
const words = lines.map(({ text }) => text);
const svg = (content: string) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`,
  );

export async function shareImage() {
  const set = JSON.parse(await readFile(join(media, "share.json"), "utf8"));
  if (!Bun.deepEquals(set, { words }))
    throw new Error(
      "The link preview's words are stale. Set them again: bun run site:share",
    );
  const shade = svg(`<defs><linearGradient id="shade" x1="1" x2="0">
      <stop offset="0" stop-color="#0b1629" stop-opacity="0.86"/>
      <stop offset="0.5" stop-color="#0b1629" stop-opacity="0.6"/>
      <stop offset="0.78" stop-color="#0b1629" stop-opacity="0"/>
    </linearGradient></defs>
    <rect width="${width}" height="${height}" fill="url(#shade)"/>`);
  return sharp(join(media, "film/night-last.webp"))
    .resize({ width, height, fit: "cover", position: "top" })
    .composite([{ input: shade }, { input: join(media, "share.png") }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

if (import.meta.main) {
  const picture = svg(
    lines
      .map(
        ({ text, y, size, face, weight }, line) =>
          `<text x="${left}" y="${y}" font-family="${face}" font-size="${size}" font-weight="${weight}" fill="#f6f1e7" fill-opacity="${line ? 0.9 : 1}">${text}</text>`,
      )
      .join(""),
  );
  await sharp(picture)
    .png({ compressionLevel: 9 })
    .toFile(join(media, "share.png"));
  await writeFile(
    join(media, "share.json"),
    `{\n  "words": [${words.map((text) => JSON.stringify(text)).join(", ")}]\n}\n`,
  );
}
