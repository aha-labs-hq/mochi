/**
 * Publishes mochi.host from `main`.
 *
 *   bun run site:publish
 *
 * `github:merge` runs it after every merge, so what reaches `main` is live a
 * few minutes later; by hand it repeats a publication that failed. It takes
 * the commit `main` points at on GitHub, requires that commit's passing
 * verification receipt, and builds it in its own checkout with the login the
 * release Mac already has for `site:deploy:*`.
 *
 * It publishes the website, never an installer. The download page keeps
 * offering the release named in `site/published.json`, and publishing refuses
 * while the live page offers anything else: only `site:deploy:*`, with its
 * acceptance gate, changes which installer is offered.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { arch, tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { headersFor, parseHeaders } from "../site/build/headers.ts";
import {
  publishedRelease,
  readPublishedRelease,
} from "../site/build/published.ts";
import { film } from "../site/src/film.ts";
import { submitIndexNow } from "./deploy_site.ts";
import { loadGovernanceManifest } from "./github_governance.ts";
import { releaseDistribution } from "./release_distribution.ts";
import { parsePublicationDetails } from "./stage_release_publication.ts";
import { findPassedVerification, verificationEnvironment } from "./verify.ts";

const root = resolve(import.meta.dir, "..");
/** Cloudflare Pages refuses a larger file. */
const MAXIMUM_FILE_BYTES = 25 * 1024 * 1024;
/** A Pages preview branch: the same bytes, read back before production. */
const CHECK_BRANCH = "site-check";

export interface SiteFile {
  path: string;
  sizeBytes: number;
  sha256: string;
}

/** One built site: the commit it came from and every file, by exact bytes. */
export interface BuiltSite {
  directory: string;
  commit: string;
  files: SiteFile[];
}

/** Every file of a built site, in one order, by its exact bytes. */
export async function siteFiles(directory: string): Promise<SiteFile[]> {
  const files: SiteFile[] = [];
  for (const entry of await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isDirectory()) continue;
    const path = join(entry.parentPath, entry.name);
    const name = relative(directory, path);
    if (!entry.isFile() || !/^[\w.-]+(?:\/[\w.-]+)*$/.test(name))
      throw new Error(`${name} is not a plain website file`);
    const bytes = await readFile(path);
    if (bytes.byteLength > MAXIMUM_FILE_BYTES)
      throw new Error(`${name} is larger than Pages accepts`);
    files.push({
      path: name,
      sizeBytes: bytes.byteLength,
      sha256: sha256(bytes),
    });
  }
  return files.sort((left, right) => (left.path < right.path ? -1 : 1));
}

/** The built directory must still be exactly what the build recorded. */
async function requireBuiltSite(site: BuiltSite): Promise<void> {
  for (const path of [
    "index.html",
    "404.html",
    "download/index.html",
    "_headers",
  ])
    if (!site.files.some((file) => file.path === path))
      throw new Error(`The built website has no ${path}`);
  if (
    JSON.stringify(await siteFiles(site.directory)) !==
    JSON.stringify(site.files)
  )
    throw new Error("The built website changed after it was built");
}

/** The one installer a download page must offer: this one, or none at all. */
export function requireOffer(
  html: string,
  diskImageUrl: string | null,
  page: string,
): void {
  const offered = new Set(
    [...html.matchAll(/href="([^"]+\.(?:dmg|pkg))"/g)].map(([, url]) => url!),
  );
  const expected = diskImageUrl ? [diskImageUrl] : [];
  if (JSON.stringify([...offered]) === JSON.stringify(expected)) return;
  throw new Error(
    `${page} offers ${[...offered].join(", ") || "no installer"}, but site/published.json names ${diskImageUrl ?? "none"}. Publishing the website never changes the installer: deploy that release with site:deploy:*, or correct the record. Nothing was deployed.`,
  );
}

/** Where Pages serves one built file, or null for a file it only reads. */
export function siteAddress(path: string, reading: string): string | null {
  if (path === "_headers" || path === "_redirects") return null;
  // The error page is what a missing address returns.
  if (path === "404.html") return `/no-such-page-${reading}`;
  return `/${path.replace(/(^|\/)index\.html$/, "$1")}`;
}

/**
 * Reads a deployed site back as an anonymous visitor would, past the edge
 * cache, and lists everything that is not the built byte or header.
 *
 * Every reading asks addresses nobody has asked before. The edge keeps an
 * asset for a year under the address it was asked for, so one reading that
 * came before the deployment arrived would answer every later one.
 */
export async function readBackSite(input: {
  origin: string;
  directory: string;
  files: readonly SiteFile[];
  get?: typeof fetch;
}): Promise<string[]> {
  const get = input.get ?? fetch;
  const reading = crypto.randomUUID();
  const rules = parseHeaders(
    await readFile(join(input.directory, "_headers"), "utf8"),
  );
  const failures: string[] = [];
  const queue = [...input.files];
  const reader = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const address = siteAddress(file.path, reading);
      if (!address) continue;
      const url = new URL(`${address}?v=${reading}`, input.origin);
      const response = await get(url.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(60_000),
      }).catch((error: Error) => error);
      if (response instanceof Error) {
        failures.push(`${address}: ${response.message}`);
        continue;
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      const status = file.path === "404.html" ? 404 : 200;
      if (response.status !== status)
        failures.push(`${address}: HTTP ${response.status}`);
      else if (sha256(bytes) !== file.sha256)
        failures.push(`${address}: not the built bytes`);
      else
        for (const name of [
          "content-security-policy",
          "strict-transport-security",
          "x-robots-tag",
        ]) {
          const [expected, actual] = [
            headersFor(rules, url).get(name),
            response.headers.get(name),
          ];
          // Pages adds its own noindex to previews, beside ours.
          const same =
            name === "x-robots-tag" && expected
              ? actual?.split(/,\s*/).includes(expected)
              : actual === expected;
          if (!same)
            failures.push(`${address}: ${name} is ${actual?.slice(0, 80)}`);
        }
    }
  };
  await Promise.all(Array.from({ length: 12 }, reader));
  return failures.sort();
}

/** A new deployment reaches every edge within moments, not at once. */
export async function settled(
  check: () => Promise<string[]>,
  attempts = 12,
  pause = () => Bun.sleep(10_000),
): Promise<string[]> {
  for (let attempt = 1; ; attempt += 1) {
    const failures = await check();
    if (!failures.length || attempt === attempts) return failures;
    await pause();
  }
}

/** Every deployment wrangler reported in its machine-readable output file. */
export function deployedPages(
  output: string,
  project: string,
): { id: string; url: string; environment: string } {
  const deployments = output
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, string>)
    .filter(({ type }) => type === "pages-deploy-detailed");
  const [deployment] = deployments;
  if (
    deployments.length !== 1 ||
    deployment!.pages_project !== project ||
    !/^[0-9a-f-]{36}$/.test(deployment!.deployment_id ?? "") ||
    !new RegExp(`^https://[0-9a-f]+\\.${project}\\.pages\\.dev$`).test(
      deployment!.url ?? "",
    )
  )
    throw new Error("Wrangler did not report one deployment of this project");
  return {
    id: deployment!.deployment_id!,
    url: deployment!.url!,
    environment: deployment!.environment!,
  };
}

/** Where one deployment goes; the tests rehearse it against one in memory. */
export interface SiteHost {
  origin: string;
  get: typeof fetch;
  /** The commit `main` points at now. */
  tip: () => Promise<string>;
  /** The newest production deployment, to return to. */
  current: () => Promise<string>;
  deploy: (
    branch: string,
    commit: string,
  ) => Promise<{ id: string; url: string; environment: string }>;
  pause?: () => Promise<void>;
  log: (line: string) => void;
}

/**
 * One built site: nothing if `main` has moved on or the site is already live;
 * otherwise a preview that must read back, then production.
 */
export async function deployBuiltSite(
  site: BuiltSite,
  diskImageUrl: string | null,
  host: SiteHost,
): Promise<"superseded" | "already-live" | "deployed"> {
  const { directory, commit, files } = site;
  await requireBuiltSite(site);
  const readBack = (origin: string) =>
    readBackSite({ origin, directory, files, get: host.get });

  requireOffer(
    await readFile(join(directory, "download/index.html"), "utf8"),
    diskImageUrl,
    "The built download page",
  );
  if ((await host.tip()) !== commit) {
    host.log(
      "main has moved on; its own merge publishes it. Nothing deployed.",
    );
    return "superseded";
  }
  await requireLiveOffer(host.origin, diskImageUrl, host.get);
  if (!(await readBack(host.origin)).length) {
    host.log("mochi.host already serves exactly this site. Nothing deployed.");
    return "already-live";
  }

  const preview = await host.deploy(CHECK_BRANCH, commit);
  if (preview.environment !== "preview")
    throw new Error("The check deployment did not stay out of production");
  const unready = await settled(() => readBack(preview.url), 12, host.pause);
  if (unready.length)
    throw new Error(
      `The check deployment does not read back; production is unchanged:\n${unready.slice(0, 20).join("\n")}`,
    );

  // The check took minutes: ask both questions again, just before it counts.
  if ((await host.tip()) !== commit) {
    host.log("main moved on during the check. Nothing deployed.");
    return "superseded";
  }
  await requireLiveOffer(host.origin, diskImageUrl, host.get);
  const previous = await host.current();
  const production = await host.deploy("main", commit);
  const failures = await settled(() => readBack(host.origin), 12, host.pause);
  if (production.environment !== "production" || failures.length)
    throw new Error(
      `Deployment ${production.id} is live but does not read back; return to ${previous}:\n${failures.slice(0, 20).join("\n")}`,
    );
  host.log(
    `Published ${commit.slice(0, 12)}: deployment ${production.id}, ${files.length} files read back. The one before it is ${previous}.`,
  );
  return "deployed";
}

async function requireLiveOffer(
  origin: string,
  diskImageUrl: string | null,
  get: typeof fetch,
): Promise<void> {
  const url = new URL(`/download/?v=${Date.now()}`, origin).toString();
  const response = await get(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(60_000),
  });
  if (response.status !== 200)
    throw new Error(`The live download page: HTTP ${response.status}`);
  requireOffer(await response.text(), diskImageUrl, "The live download page");
}

/** The film is served elsewhere; a page must not ship pointing at nothing. */
export async function requireFilm(
  urls: readonly string[],
  get: typeof fetch = fetch,
): Promise<void> {
  for (const url of urls) {
    const response = await get(url, {
      headers: { Range: "bytes=0-1" },
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
    await response.body?.cancel();
    if (
      response.status !== 206 ||
      response.headers.get("content-type") !== "video/mp4"
    )
      throw new Error(`The film does not play from ${url}`);
  }
}

function git(directory: string, ...args: string[]): string {
  return execFileSync("git", ["-C", directory, ...args], {
    env: verificationEnvironment(process.env),
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** The public address of `main`: read anonymously, with nobody's credential. */
function remote(slug: string): string {
  return `https://github.com/${slug}.git`;
}

async function run(command: string[], cwd: string): Promise<void> {
  const child = Bun.spawn(command, {
    cwd,
    env: verificationEnvironment(process.env),
    stdin: "ignore",
    stdout: "inherit",
    stderr: "inherit",
  });
  if ((await child.exited) !== 0)
    throw new Error(`${command.slice(1).join(" ")} failed; see above`);
}

/**
 * Publishes the commit `main` points at on GitHub, from a checkout of exactly
 * that commit: whatever else is on this Mac, uncommitted or on another
 * branch, is never published. The commit's own publisher does the work.
 */
export async function publishMain(source = root): Promise<string> {
  const { repository } = loadGovernanceManifest(
    join(source, ".github/governance.json"),
  );
  const main = `refs/remotes/origin/${repository.defaultBranch}`;
  git(
    source,
    "fetch",
    "--no-tags",
    "--quiet",
    remote(repository.slug),
    `+refs/heads/${repository.defaultBranch}:${main}`,
  );
  const commit = git(source, "rev-parse", main);
  await findPassedVerification({
    sourceRoot: source,
    sourceRevision: commit,
    architecture: arch() === "arm64" ? "arm64" : "x86_64",
  });
  const work = await mkdtemp(join(tmpdir(), "mochi-site-publish-"));
  const checkout = join(work, "checkout");
  try {
    // As `verify` clones: the whole object store, also of a partial clone.
    git(
      work,
      "clone",
      "--quiet",
      "--no-hardlinks",
      "--no-checkout",
      "--",
      source,
      checkout,
    );
    git(
      checkout,
      "-c",
      "core.hooksPath=/dev/null",
      "checkout",
      "--quiet",
      "--detach",
      commit,
    );
    const bun = process.execPath;
    await run([bun, "install", "--frozen-lockfile"], checkout);
    await run([bun, "run", "script/publish_site.ts", "--checkout"], checkout);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  return commit;
}

/** The part that runs inside that checkout: build, prove, deploy, read back. */
async function publishCheckout(): Promise<void> {
  if (git(root, "status", "--porcelain", "--untracked-files=all"))
    throw new Error("The website is published from a clean commit");
  const { downloadPageUrl } = parsePublicationDetails(
    JSON.parse(await readFile(join(root, "site/publication.json"), "utf8")),
  );
  const origin = new URL(downloadPageUrl).origin;
  const { cloudflareAccountId, downloads } = await releaseDistribution();
  const { repository } = loadGovernanceManifest();
  const project = JSON.parse(
    await readFile(join(root, "site/wrangler.jsonc"), "utf8"),
  ).name as string;

  const published = await publishedRelease();
  let diskImageUrl: string | null = null;
  if (published) {
    const { manifest, release } = await readPublishedRelease(
      published,
      downloads.baseUrl,
    );
    diskImageUrl = release.artifacts[0]!.url;
    // The site may be newer than the installer, but must still contain it.
    git(root, "merge-base", "--is-ancestor", manifest.sourceRevision, "HEAD");
  }
  await requireLiveOffer(origin, diskImageUrl, fetch);
  await requireFilm([film.wide.url, film.tall.url]);
  await run(
    [
      process.execPath,
      "run",
      "site/build/site.ts",
      "--published",
      "--indexable",
    ],
    root,
  );
  const directory = join(root, "site/dist");
  const site: BuiltSite = {
    directory,
    commit: git(root, "rev-parse", "HEAD"),
    files: await siteFiles(directory),
  };

  const work = await mkdtemp(join(tmpdir(), "mochi-site-wrangler-"));
  const wrangler = async (args: string[], output = join(work, "unused")) => {
    const child = Bun.spawn(
      [join(root, "node_modules/.bin/wrangler"), "pages", ...args],
      {
        cwd: join(root, "site"),
        env: {
          ...verificationEnvironment(process.env),
          XDG_CONFIG_HOME: join(process.env.HOME!, ".config/aha-labs"),
          CLOUDFLARE_ACCOUNT_ID: cloudflareAccountId,
          WRANGLER_SEND_METRICS: "false",
          WRANGLER_OUTPUT_FILE_PATH: output,
        },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "inherit",
      },
    );
    const text = await new Response(child.stdout).text();
    if ((await child.exited) !== 0) {
      console.error(text);
      throw new Error(`wrangler pages ${args[0]} failed`);
    }
    return text;
  };
  try {
    const result = await deployBuiltSite(site, diskImageUrl, {
      origin,
      get: fetch,
      tip: async () =>
        git(
          root,
          "ls-remote",
          remote(repository.slug),
          `refs/heads/${repository.defaultBranch}`,
        ).split("\t")[0]!,
      current: async () => {
        const deployments = JSON.parse(
          await wrangler([
            "deployment",
            "list",
            "--project-name",
            project,
            "--environment",
            "production",
            "--json",
          ]),
        ) as Array<{ Id: string }>;
        return deployments[0]?.Id ?? "(none)";
      },
      deploy: async (branch, commit) => {
        const output = join(work, `${branch}.ndjson`);
        await wrangler(
          [
            "deploy",
            directory,
            "--project-name",
            project,
            "--branch",
            branch,
            "--commit-hash",
            commit,
            "--commit-message",
            `Website ${commit.slice(0, 12)}`,
            "--commit-dirty=false",
          ],
          output,
        );
        return deployedPages(await readFile(output, "utf8"), project);
      },
      log: (line) => console.log(line),
    });
    if (result === "deployed") {
      // The site is published whatever IndexNow says, so it only warns here.
      const problem = await submitIndexNow(join(directory, "sitemap.xml"))
        .then(({ accepted, message }) => (accepted ? null : message))
        .catch((error: Error) => error.message);
      if (problem) console.error(problem);
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.length && args.join() !== "--checkout")
    throw new Error("Usage: bun run site:publish");
  try {
    await (args.length ? publishCheckout() : publishMain());
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
