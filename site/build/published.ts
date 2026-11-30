/**
 * The installer mochi.host offers now, rebuilt from what is already public.
 *
 * `site/published.json` names it; only a pull request changes that file, and
 * only `site:deploy:*` puts a new installer on the live page. Everything the
 * page says comes from the candidate's own public record, whose digest the
 * file pins, so a website change needs none of the release's private inputs.
 * It proves what was published, not that it was accepted: that gate stays
 * with `validateReleasePublication`.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  type CandidateManifest,
  parseReleaseCandidate,
} from "../../script/release_acceptance.ts";
import {
  type PublicationChannel,
  publicationDirectoryName,
  publicationObjectHeaders,
} from "../../script/stage_release_publication.ts";
import type { SiteRelease } from "../src/context.ts";
import { artifactBase, siteRelease } from "./release.ts";

export interface PublishedRelease {
  channel: PublicationChannel;
  directory: string;
  manifestSha256: string;
}

const PUBLISHED_PATH = resolve(import.meta.dir, "../published.json");

/** The release mochi.host offers, or null while it offers the beta application. */
export async function publishedRelease(
  path = PUBLISHED_PATH,
): Promise<PublishedRelease | null> {
  return parsePublishedRelease(JSON.parse(await readFile(path, "utf8")));
}

export function parsePublishedRelease(value: unknown): PublishedRelease | null {
  const root = exact(value, ["schemaVersion", "release"]);
  if (root.schemaVersion !== 1) throw invalid("must use schema 1");
  if (root.release === null) return null;
  const { channel, directory, manifestSha256 } = exact(root.release, [
    "channel",
    "directory",
    "manifestSha256",
  ]);
  if (channel !== "release" && channel !== "public-beta")
    throw invalid("names an unknown channel");
  if (
    typeof manifestSha256 !== "string" ||
    !/^[0-9a-f]{64}$/.test(manifestSha256)
  )
    throw invalid("needs the SHA-256 of Mochi-Release.json");
  if (
    typeof directory !== "string" ||
    !/^Mochi-[0-9A-Za-z.]+(?:-[0-9A-Za-z_]+)+$/.test(directory) ||
    !directory.endsWith(`-${manifestSha256.slice(0, 16)}`)
  )
    throw invalid("names a directory that is not this record's");
  return { channel, directory, manifestSha256 };
}

/** The record the website must carry before this candidate is deployed. */
export function publishedRecord(
  manifest: CandidateManifest,
  manifestSha256: string,
  channel: PublicationChannel,
): PublishedRelease {
  return {
    channel,
    directory: publicationDirectoryName(manifest, manifestSha256, channel),
    manifestSha256,
  };
}

/**
 * Reads the release back as an anonymous visitor: no credentials, cookies or
 * redirects. The disk image is asked for by size and headers only; its bytes
 * were read back when it was published, and published objects never change.
 */
export async function readPublishedRelease(
  published: PublishedRelease,
  baseUrl: string,
  get: typeof fetch = fetch,
): Promise<{ manifest: CandidateManifest; release: SiteRelease }> {
  const base = artifactBase(baseUrl);
  const request = async (filename: string, method: "GET" | "HEAD") => {
    const response = await get(
      new URL(`${published.directory}/${filename}`, base).toString(),
      { method, redirect: "manual", signal: AbortSignal.timeout(60_000) },
    );
    if (response.status !== 200)
      throw new Error(`Published ${filename}: HTTP ${response.status}`);
    const expected = publicationObjectHeaders(filename);
    for (const [header, value] of [
      ["content-type", expected.contentType],
      ["content-disposition", expected.contentDisposition],
      ["cache-control", expected.cacheControl],
    ] as const)
      if (response.headers.get(header) !== value)
        throw new Error(
          `Published ${filename}: ${header} is ${response.headers.get(header)}`,
        );
    return response;
  };

  const source = Buffer.from(
    await (await request("Mochi-Release.json", "GET")).arrayBuffer(),
  );
  if (
    createHash("sha256").update(source).digest("hex") !==
    published.manifestSha256
  )
    throw new Error(
      "Published Mochi-Release.json is not the one site/published.json names",
    );
  const manifest = parseReleaseCandidate(source);
  const expected = publishedRecord(
    manifest,
    published.manifestSha256,
    published.channel,
  );
  if (expected.directory !== published.directory)
    throw new Error(
      `site/published.json must name ${expected.directory} for this record`,
    );

  const release = siteRelease(
    manifest,
    published.channel,
    published.directory,
    base,
  );
  const checksums = (
    await (await request("SHA256SUMS.txt", "GET")).text()
  ).split("\n");
  for (const { filename, sha256 } of [
    ...release.artifacts,
    { filename: "Mochi-Release.json", sha256: published.manifestSha256 },
  ])
    if (!checksums.includes(`${sha256}  ${filename}`))
      throw new Error(
        `Published SHA256SUMS.txt does not list this ${filename}`,
      );
  await request("RELEASE_NOTES.md", "HEAD");
  for (const { filename, sizeBytes } of release.artifacts) {
    const length = (await request(filename, "HEAD")).headers.get(
      "content-length",
    );
    if (Number(length) !== sizeBytes)
      throw new Error(
        `Published ${filename} is ${length} bytes, not ${sizeBytes}`,
      );
  }
  return { manifest, release };
}

function exact(value: unknown, keys: readonly string[]) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).sort().join() !== [...keys].sort().join()
  )
    throw invalid("has an invalid shape");
  return value as Record<string, unknown>;
}

function invalid(reason: string) {
  return new Error(`site/published.json ${reason}`);
}
