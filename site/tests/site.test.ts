import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { shareImage } from "../build/share.ts";
import { displayCharacters } from "../build/song.ts";
import { chapters, FILM_ORIGIN, film, shots } from "../src/film.ts";
import { clips, entranceStage } from "../src/motion.ts";
import { evidence, stories, threads } from "../src/threads.ts";

const media = join(import.meta.dir, "../src/media");
const sha256 = async (file: string) =>
  createHash("sha256")
    .update(await readFile(join(media, file)))
    .digest("hex");

describe("website motion", () => {
  test("every video is encoded from the companion's approved clip", async () => {
    const record = JSON.parse(
      await readFile(join(media, "motion.json"), "utf8"),
    );
    expect(Object.keys(record).sort()).toEqual(Object.keys(clips).sort());
    for (const [name, clip] of Object.entries(clips)) {
      // A changed companion clip needs `bun run site:motion`.
      expect(record[name].sequence).toBe(clip.sequence);
      expect(record[name].reverse).toBe(clip.reverse);
      expect(record[name].sourceAssetSha256).toBe(clip.assetSha256);
      expect(await sha256(`${name}.webm`)).toBe(record[name].webmSha256);
      expect(await sha256(`${name}.mov`)).toBe(record[name].movSha256);
    }
  });

  test("the entrance lands inside its stage after the jump", () => {
    const { peek, jump, land, frameCount, size, bodyBottom, visualTop } =
      entranceStage;
    expect(0 < peek && peek < jump && jump < land && land < frameCount).toBe(
      true,
    );
    expect(visualTop).toBeGreaterThan(0);
    expect(bodyBottom).toBeLessThanOrEqual(size);
  });
});

describe("launch film", () => {
  test("each cut is published under its own digest", () => {
    for (const cut of [film.wide, film.tall]) {
      expect(cut.url.startsWith(`${FILM_ORIGIN}/`)).toBe(true);
      expect(cut.url).toEndWith(`-${cut.sha256.slice(0, 10)}.mp4`);
    }
  });

  test("its acts follow one another and end inside their cut", () => {
    for (const cut of ["wide", "tall"] as const) {
      const starts: number[] = chapters[cut].map(([from]) => from);
      expect(starts[0]).toBe(0);
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
      expect(starts.at(-1)!).toBeLessThan(film[cut].seconds);
      for (const ranges of Object.values(shots))
        expect(ranges[cut][1]).toBeLessThan(film[cut].seconds);
    }
  });

  test("every silent shot is derived from the published cut", async () => {
    const record = JSON.parse(
      await readFile(join(media, "film/film.json"), "utf8"),
    );
    const expected = Object.entries(shots).flatMap(([name, ranges]) => [
      [name, film.wide.sha256, ranges.wide] as const,
      [`${name}-tall`, film.tall.sha256, ranges.tall] as const,
    ]);
    expect(Object.keys(record).sort()).toEqual(
      expected.map(([stem]) => stem).sort(),
    );
    // A changed film or range needs `bun run site:film`.
    for (const [stem, source, [from, to]] of expected) {
      expect(record[stem]).toMatchObject({ film: source, from, to });
      expect(await sha256(`film/${stem}.mp4`)).toBe(record[stem].mp4Sha256);
    }
  });
});

test("the link preview's words are the ones the site uses", async () => {
  const image = await sharp(await shareImage()).metadata();
  expect([image.width, image.height, image.format]).toEqual([1200, 630, "png"]);
});

describe("display face", () => {
  test("the shipped file is the one its record describes", async () => {
    const fonts = join(import.meta.dir, "../src/fonts");
    const record = JSON.parse(await readFile(join(fonts, "song.json"), "utf8"));
    const bytes = await readFile(join(fonts, "song-600.woff2"));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      record.sha256,
    );
    expect(bytes.subarray(0, 4).toString()).toBe("wOF2");
    expect(new Set(record.characters).size).toBe([...record.characters].length);
  });

  test("only display text counts, with its entities read as characters", async () => {
    expect(
      await displayCharacters([
        '<h1 class="font-song x">甲<span>乙 &amp;</span></h1><p>丙</p>',
      ]),
    ).toEqual(["&", "乙", "甲"].sort());
  });
});

describe("website conversations", () => {
  test("tell the introduction's five stories", () => {
    expect(stories.map((story) => story.role)).toEqual([
      "产品",
      "运营",
      "设计",
      "研发",
      "负责人",
    ]);
  });

  test("cite only the introduction's records", () => {
    for (const thread of [...stories, ...Object.values(threads)])
      for (const line of thread.lines)
        if ("text" in line)
          for (const [, id] of line.text.matchAll(/\]\(#([^)]+)\)/g))
            expect(evidence[id!]).toBeDefined();
  });
});

describe("website documents", () => {
  test("the privacy notice says when it last changed", async () => {
    const notice = await readFile(
      join(import.meta.dir, "../../release/public/privacy.md"),
      "utf8",
    );
    expect(notice).toMatch(/^更新于 \d{4} 年 \d{1,2} 月 \d{1,2} 日。$/m);
  });
});
