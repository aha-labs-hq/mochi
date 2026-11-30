/**
 * Derives the website's silent shots from the published launch film.
 *
 *   bun run site:film              fetches the film from its public address
 *   bun run site:film -- <folder>  reads <folder>/wide.mp4 and tall.mp4 instead
 *
 * Both cuts are checked against their published SHA-256. Each shot becomes
 * one H.264 file and its first and last frame; `src/media/film/film.json`
 * records the sources and outputs, and the website tests fail when
 * `src/film.ts` changes without a new derivation. Requires ffmpeg.
 */
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { type Cut, film, shots } from "../src/film.ts";

const media = resolve(import.meta.dir, "../src/media/film");
const given = process.argv[2];
const sha256 = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

function ffmpeg(args: string[]) {
  const run = Bun.spawnSync(
    ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...args],
    { stdout: "inherit", stderr: "inherit" },
  );
  if (run.exitCode !== 0) throw new Error(`ffmpeg failed: ${args.at(-1)}`);
}

/* The film plays its takes at twelve exposures a second; so do these. */
const sizes: Record<Cut, string> = { wide: "1600:-2", tall: "810:-2" };
const H264 =
  "-an -c:v libx264 -profile:v high -preset veryslow -crf 25 -pix_fmt yuv420p -movflags +faststart".split(
    " ",
  );

await mkdir(media, { recursive: true });
const work = await mkdtemp(join(tmpdir(), "mochi-film-"));
const record: Record<string, unknown> = {};
try {
  for (const cut of ["wide", "tall"] as const) {
    const { url, sha256: expected } = film[cut];
    const bytes = given
      ? await readFile(join(resolve(given), `${cut}.mp4`))
      : new Uint8Array(await (await fetch(url)).arrayBuffer());
    if (sha256(bytes) !== expected)
      throw new Error(`${cut} film does not match its published digest`);
    const source = join(work, `${cut}.mp4`);
    await writeFile(source, bytes);
    for (const [name, ranges] of Object.entries(shots)) {
      const [from, to] = ranges[cut];
      const stem = cut === "wide" ? name : `${name}-tall`;
      const out = join(media, `${stem}.mp4`);
      ffmpeg([
        ...["-ss", String(from), "-to", String(to), "-i", source],
        ...["-vf", `fps=12,scale=${sizes[cut]}:flags=lanczos`],
        ...H264,
        out,
      ]);
      // The stills a page shows before and instead of the shot, at the film's own size.
      for (const [moment, seek] of [
        ["first", from],
        ["last", to - 1 / 30],
      ] as const) {
        const frame = join(work, `${stem}-${moment}.png`);
        ffmpeg(["-ss", String(seek), "-i", source, "-frames:v", "1", frame]);
        await sharp(frame)
          .webp({ quality: 92, effort: 6 })
          .toFile(join(media, `${stem}-${moment}.webp`));
      }
      record[stem] = {
        film: expected,
        from,
        to,
        mp4Sha256: sha256(await readFile(out)),
      };
    }
  }
} finally {
  await rm(work, { recursive: true, force: true });
}
await writeFile(
  join(media, "film.json"),
  `${JSON.stringify(record, null, 2)}\n`,
);
console.log(record);
