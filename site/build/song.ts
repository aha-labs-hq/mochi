/**
 * The display face. Headings and verse are set in a Song face, as the launch
 * film's verse is, and the site ships only the characters they use.
 *
 *   bun run site:song -- <folder of @fontsource/noto-serif-sc>
 *
 * Reads the pages of the last build, so build first: a build whose headings
 * use a character the face lacks writes its pages and then fails, naming it.
 * A recut only adds characters: the pages differ by release phase.
 * `src/fonts/song.json` records the package version, characters and digest.
 */
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const fonts = resolve(import.meta.dir, "../src/fonts");
const WEIGHT = "600";

/** Every character the pages set in the display face. */
export async function displayCharacters(pages: string[]): Promise<string[]> {
  const found = new Set<string>();
  for (const html of pages) {
    // The sink discards the rewritten page; only its text is wanted.
    const rewriter = new HTMLRewriter().on(".font-song, .font-song *", {
      text({ text }) {
        for (const character of decode(text))
          if (!/\s/u.test(character)) found.add(character);
      },
    });
    await rewriter.transform(new Response(html)).text();
  }
  return [...found].sort();
}

function decode(text: string) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Characters the shipped face does not have. */
export async function missingCharacters(pages: string[]): Promise<string[]> {
  const { characters } = JSON.parse(
    await readFile(join(fonts, "song.json"), "utf8"),
  ) as { characters: string };
  const shipped = new Set(characters);
  return (await displayCharacters(pages)).filter((c) => !shipped.has(c));
}

if (import.meta.main) {
  const source = process.argv[2];
  if (!source)
    throw new Error("Name the folder that holds @fontsource/noto-serif-sc");
  const dist = resolve(import.meta.dir, "../dist");
  const files = (await readdir(dist, { recursive: true })).filter((file) =>
    file.endsWith(".html"),
  );
  const set = await displayCharacters(
    await Promise.all(files.map((file) => readFile(join(dist, file), "utf8"))),
  );
  if (!set.length) throw new Error("Build the website first");
  // The last build showed one release phase; keep what the others need.
  const known = JSON.parse(
    await readFile(join(fonts, "song.json"), "utf8"),
  ) as { characters: string };
  const characters = [...new Set([...known.characters, ...set])].sort();
  const target = join(fonts, "song-600.woff2");
  const run = Bun.spawnSync(
    [
      "python3",
      join(import.meta.dir, "song.py"),
      resolve(source),
      WEIGHT,
      JSON.stringify(characters),
      target,
    ],
    { stdout: "inherit", stderr: "inherit" },
  );
  if (run.exitCode !== 0) throw new Error("The face could not be cut");
  const { version } = JSON.parse(
    await readFile(join(resolve(source), "package.json"), "utf8"),
  ) as { version: string };
  const bytes = await readFile(target);
  await writeFile(
    join(fonts, "song.json"),
    `${JSON.stringify(
      {
        package: "@fontsource/noto-serif-sc",
        version,
        weight: WEIGHT,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        characters: characters.join(""),
      },
      null,
      2,
    )}\n`,
  );
  console.log(`${characters.length} characters, ${bytes.length} bytes`);
}
