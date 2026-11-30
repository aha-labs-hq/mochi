import { afterEach, describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { requirePublishedRecord } from "../script/deploy_site.ts";
import { publishMerged } from "../script/github_merge.ts";
import {
  type BuiltSite,
  deployBuiltSite,
  deployedPages,
  publishMain,
  readBackSite,
  requireFilm,
  requireOffer,
  siteAddress,
  siteFiles,
} from "../script/publish_site.ts";
import { verificationEnvironment, verifyLocal } from "../script/verify.ts";
import { headersFor, parseHeaders } from "../site/build/headers.ts";
import {
  parsePublishedRelease,
  publishedRelease,
  readPublishedRelease,
} from "../site/build/published.ts";

const directories: string[] = [];
afterEach(async () => {
  for (const directory of directories.splice(0))
    await rm(directory, { recursive: true, force: true });
});

const sha256 = (bytes: string | Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
const COMMIT = "a".repeat(40);
const ORIGIN = "https://mochi-product.tld";
const DMG =
  "https://downloads.mochi-product.tld/Mochi-0.2.0-beta-arm64-0123456789abcdef/Mochi.dmg";
const HEADERS = `/*
  Content-Security-Policy: default-src 'self'
  Strict-Transport-Security: max-age=31536000
https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex
`;

const SITE = {
  _headers: HEADERS,
  _redirects: "/analytics / 301\n",
  "index.html": "<h1>new</h1>",
  "404.html": "<h1>missing</h1>",
  "download/index.html": `<a href="${DMG}">下载</a>`,
  "workflows/ask/index.html": "<h1>ask</h1>",
  "assets/app-AbC_1.js": "export {}",
  "og.png": "picture",
};

async function built(files: Record<string, string> = SITE): Promise<BuiltSite> {
  const directory = await mkdtemp(join(tmpdir(), "mochi-site-fixture-"));
  directories.push(directory);
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(directory, path)), { recursive: true });
    await writeFile(join(directory, path), text);
  }
  return { directory, commit: COMMIT, files: await siteFiles(directory) };
}

/** A Pages project in memory: its production site, its previews, its history. */
function pages(live: Record<string, string>) {
  const sites = new Map([[new URL(ORIGIN).host, live]]);
  const deployments: string[] = [];
  let serve: (
    host: string,
    path: string,
    response: Response,
    address: string,
  ) => Response | undefined = (_host, _path, response) => response;
  let next: Record<string, string> = SITE;
  const requests: Array<{
    url: string;
    init: RequestInit | undefined;
    /** How many deployments came before it. */
    after: number;
  }> = [];
  return {
    deployments,
    requests,
    /** What an upload really contains, if not the built files. */
    upload(files: Record<string, string>) {
      next = files;
    },
    /** Changes or fails one response. */
    intercept(handler: typeof serve) {
      serve = handler;
    },
    host(overrides: Partial<Parameters<typeof deployBuiltSite>[2]> = {}) {
      const lines: string[] = [];
      return {
        lines,
        origin: ORIGIN,
        tip: async () => COMMIT,
        current: async () => "before",
        pause: async () => {},
        log: (line: string) => lines.push(line),
        get: (async (target: string, init?: RequestInit) => {
          requests.push({ url: target, init, after: deployments.length });
          const url = new URL(target);
          const files = sites.get(url.host);
          if (!files) throw new Error(`unexpected host ${url.host}`);
          const path = url.pathname.endsWith("/")
            ? `${url.pathname.slice(1)}index.html`
            : url.pathname.slice(1);
          const headers = headersFor(parseHeaders(HEADERS), url);
          const response =
            files[path] === undefined
              ? new Response(files["404.html"], { status: 404, headers })
              : new Response(files[path], { headers });
          const answer = serve(url.host, url.pathname, response, url.href);
          if (!answer) throw new Error("connection reset");
          return answer;
        }) as unknown as typeof fetch,
        deploy: async (branch: string, commit: string) => {
          expect(commit).toBe(COMMIT);
          deployments.push(branch);
          const id = `00000000-0000-4000-8000-00000000000${deployments.length}`;
          const url = `https://0${deployments.length}.mochi-product.pages.dev`;
          sites.set(
            branch === "main" ? new URL(ORIGIN).host : new URL(url).host,
            next,
          );
          return {
            id,
            url,
            environment: branch === "main" ? "production" : "preview",
          };
        },
        ...overrides,
      };
    },
  };
}

const OLD = { ...SITE, "index.html": "<h1>old</h1>" };

describe("publishing the website from main", () => {
  test("checks a preview, then deploys production and reads every file back anonymously", async () => {
    const site = await built();
    const project = pages(OLD);
    const host = project.host();
    expect(await deployBuiltSite(site, DMG, host)).toBe("deployed");
    expect(project.deployments).toEqual(["site-check", "main"]);
    expect(host.lines.join()).toContain("The one before it is before");
    const readBack = project.requests
      .filter(({ url, after }) => after === 2 && url.startsWith(ORIGIN))
      .map(({ url }) => new URL(url));
    const readings = new Set(
      readBack.map(({ searchParams }) => searchParams.get("v")),
    );
    expect(readings.size).toBe(1);
    expect(readBack.map(({ pathname }) => pathname).sort()).toEqual([
      "/",
      "/assets/app-AbC_1.js",
      "/download/",
      `/no-such-page-${[...readings][0]}`,
      "/og.png",
      "/workflows/ask/",
    ]);
    for (const { init } of project.requests) {
      expect(init?.redirect).toBe("manual");
      expect(new Headers(init?.headers).get("authorization")).toBeNull();
    }
  });

  test("deploys nothing when the live site already is this one, or main has moved on", async () => {
    const site = await built();
    const same = pages(SITE);
    expect(await deployBuiltSite(site, DMG, same.host())).toBe("already-live");
    expect(same.deployments).toEqual([]);

    const behind = pages(OLD);
    expect(
      await deployBuiltSite(
        site,
        DMG,
        behind.host({ tip: async () => "b".repeat(40) }),
      ),
    ).toBe("superseded");
    expect(behind.deployments).toEqual([]);

    // Another merge lands while the preview is being read back.
    const raced = pages(OLD);
    const tips = [COMMIT, "b".repeat(40)];
    expect(
      await deployBuiltSite(
        site,
        DMG,
        raced.host({ tip: async () => tips.shift()! }),
      ),
    ).toBe("superseded");
    expect(raced.deployments).toEqual(["site-check"]);
  });

  test("never changes which installer the live site offers", async () => {
    const other = DMG.replace("0.2.0", "0.3.0");
    const site = await built();
    for (const download of [
      `<a href="${other}">下载</a>`,
      `<a href="${DMG}">下载</a><a href="${other}">下载</a>`,
      '<a href="/beta/">申请内测</a>',
    ]) {
      const project = pages({ ...OLD, "download/index.html": download });
      await expect(deployBuiltSite(site, DMG, project.host())).rejects.toThrow(
        "Nothing was deployed",
      );
      expect(project.deployments).toEqual([]);
    }
    // A build that lost, swapped or invented its installer never leaves either.
    for (const download of [
      "申请内测",
      `<a href="${other}">下载</a>`,
      `<a href="${DMG}">下载</a><a href="https://elsewhere.tld/Mochi.pkg">下载</a>`,
    ]) {
      const broken = await built({ ...SITE, "download/index.html": download });
      const project = pages(OLD);
      await expect(
        deployBuiltSite(broken, DMG, project.host()),
      ).rejects.toThrow("The built download page");
      expect(project.deployments).toEqual([]);
    }
    expect(() => requireOffer(`<a href="${DMG}">`, null, "The page")).toThrow();
    expect(() => requireOffer("申请内测", null, "The page")).not.toThrow();
  });

  test("a release deployed by hand during the check is not overwritten", async () => {
    const site = await built();
    const project = pages(OLD);
    let downloads = 0;
    project.intercept((host, path, response) => {
      if (host !== new URL(ORIGIN).host || path !== "/download/")
        return response;
      downloads += 1;
      // First the offer, then the byte comparison; the third is the recheck.
      return downloads < 3
        ? response
        : new Response(`<a href="${DMG.replace("0.2.0", "0.3.0")}">`);
    });
    await expect(deployBuiltSite(site, DMG, project.host())).rejects.toThrow(
      "Nothing was deployed",
    );
    expect(project.deployments).toEqual(["site-check"]);
  });

  test("a preview that does not read back leaves production alone", async () => {
    const site = await built();
    const isPreview = (host: string) => host.endsWith(".pages.dev");
    const faults: Array<
      (path: string, response: Response) => Response | undefined
    > = [
      (path, response) =>
        path === "/assets/app-AbC_1.js"
          ? new Response("tampered", { headers: response.headers })
          : response,
      (path, response) =>
        path === "/workflows/ask/"
          ? new Response("", { status: 500 })
          : response,
      (path, response) => (path === "/og.png" ? undefined : response),
      (path, response) =>
        path === "/"
          ? new Response("<h1>new</h1>", {
              headers: { "strict-transport-security": "max-age=31536000" },
            })
          : response,
      // A missing address that answers 200 would put errors into search.
      (path, response) =>
        path.startsWith("/no-such-page-")
          ? new Response("<h1>missing</h1>", { headers: response.headers })
          : response,
      // A preview must stay out of search.
      (_path, response) => {
        response.headers.delete("x-robots-tag");
        return response;
      },
    ];
    for (const fault of faults) {
      const project = pages(OLD);
      project.intercept((host, path, response) =>
        isPreview(host) ? fault(path, response) : response,
      );
      await expect(deployBuiltSite(site, DMG, project.host())).rejects.toThrow(
        "production is unchanged",
      );
      expect(project.deployments).toEqual(["site-check"]);
    }
    const missing = pages(OLD);
    const { "og.png": _, ...incomplete } = SITE;
    missing.upload(incomplete);
    await expect(deployBuiltSite(site, DMG, missing.host())).rejects.toThrow(
      "/og.png: HTTP 404",
    );
    // A check deployment that reached production stops everything.
    const project = pages(OLD);
    await expect(
      deployBuiltSite(
        site,
        DMG,
        project.host({
          deploy: async () => ({
            id: "x",
            url: ORIGIN,
            environment: "production",
          }),
        }),
      ),
    ).rejects.toThrow("stay out of production");
  });

  test("waits for the edge to settle, and names the way back when it does not", async () => {
    const site = await built();
    const live = new URL(ORIGIN).host;
    const late = pages(OLD);
    let asked = 0;
    late.intercept((host, path, response) =>
      host === live && path === "/" && ++asked < 4
        ? new Response("<h1>old</h1>", { headers: response.headers })
        : response,
    );
    expect(await deployBuiltSite(site, DMG, late.host())).toBe("deployed");

    const stuck = pages(OLD);
    stuck.intercept((host, path, response) =>
      host === live && path === "/"
        ? new Response("<h1>old</h1>", { headers: response.headers })
        : response,
    );
    await expect(deployBuiltSite(site, DMG, stuck.host())).rejects.toThrow(
      "is live but does not read back; return to before",
    );
  });

  test("a reading that came too early is not what every later one gets", async () => {
    // A picture keeps its name when another Mac encodes it to other bytes.
    const picture = "assets/city-56b916b520-1280.avif";
    const site = await built({ ...SITE, [picture]: "encoded here" });
    const project = pages({ ...OLD, [picture]: "encoded elsewhere" });
    project.upload({ ...SITE, [picture]: "encoded here" });
    // The edge keeps an asset for a year under the address that was asked, and
    // a new deployment reaches it only after the first reading.
    const kept = new Map<string, string>();
    let reached = false;
    project.intercept((host, path, response, address) => {
      if (host !== new URL(ORIGIN).host || path !== `/${picture}`)
        return response;
      if (!kept.has(address))
        kept.set(address, reached ? "encoded here" : "encoded elsewhere");
      return new Response(kept.get(address), { headers: response.headers });
    });
    const host = () =>
      project.host({
        pause: async () => {
          reached = project.deployments.includes("main");
        },
      });
    expect(await deployBuiltSite(site, DMG, host())).toBe("deployed");
    expect([...kept.values()]).toEqual([
      "encoded elsewhere",
      "encoded elsewhere",
      "encoded here",
    ]);
    // Nor does it make a site that is live look as if it were not.
    expect(await deployBuiltSite(site, DMG, host())).toBe("already-live");
    expect(project.deployments).toEqual(["site-check", "main"]);
  });

  test("Pages may add its own noindex to a preview, but production never carries one", async () => {
    const site = await built();
    const doubled = pages(OLD);
    doubled.intercept((host, _path, response) => {
      if (host.endsWith(".pages.dev"))
        response.headers.append("x-robots-tag", "noindex");
      return response;
    });
    expect(await deployBuiltSite(site, DMG, doubled.host())).toBe("deployed");
    const hidden = pages(OLD);
    hidden.intercept((host, _path, response) => {
      if (host === new URL(ORIGIN).host)
        response.headers.set("x-robots-tag", "noindex");
      return response;
    });
    await expect(deployBuiltSite(site, DMG, hidden.host())).rejects.toThrow(
      "x-robots-tag is noindex",
    );
  });

  test("deploys only the directory the build recorded", async () => {
    const tamper: Array<(directory: string) => Promise<unknown>> = [
      (directory) => writeFile(join(directory, "index.html"), "edited"),
      (directory) => writeFile(join(directory, "extra.js"), "added"),
      (directory) => rm(join(directory, "og.png")),
    ];
    for (const change of tamper) {
      const site = await built();
      await change(site.directory);
      const project = pages(OLD);
      await expect(deployBuiltSite(site, DMG, project.host())).rejects.toThrow(
        "changed after it was built",
      );
      expect(project.deployments).toEqual([]);
      expect(project.requests).toEqual([]);
    }
    for (const missing of ["404.html", "_headers", "download/index.html"]) {
      const { [missing as "_headers"]: _, ...files } = SITE;
      const project = pages(OLD);
      await expect(
        deployBuiltSite(await built(files), DMG, project.host()),
      ).rejects.toThrow(`has no ${missing}`);
      expect(project.deployments).toEqual([]);
    }
    const site = await built();
    await symlink("/etc/hosts", join(site.directory, "hosts"));
    await expect(siteFiles(site.directory)).rejects.toThrow(
      "plain website file",
    );
  });

  test("maps built files to the addresses Pages serves", () => {
    expect(siteAddress("index.html", "v")).toBe("/");
    expect(siteAddress("workflows/ask/index.html", "v")).toBe(
      "/workflows/ask/",
    );
    expect(siteAddress("404.html", "v")).toBe("/no-such-page-v");
    expect(siteAddress("assets/index.html-x.js", "v")).toBe(
      "/assets/index.html-x.js",
    );
    expect(siteAddress("_headers", "v")).toBeNull();
    expect(siteAddress("_redirects", "v")).toBeNull();
  });

  test("reads wrangler's machine output, and only for this project", () => {
    const line = (changes: Record<string, unknown> = {}) =>
      JSON.stringify({
        type: "pages-deploy-detailed",
        version: 1,
        pages_project: "mochi-ahalabs",
        deployment_id: "73696eda-cb1d-497d-8c3a-df3bcb0d8e60",
        url: "https://73696eda.mochi-ahalabs.pages.dev",
        environment: "production",
        ...changes,
      });
    const session = JSON.stringify({ type: "wrangler-session", version: 1 });
    expect(deployedPages(`${session}\n${line()}\n`, "mochi-ahalabs")).toEqual({
      id: "73696eda-cb1d-497d-8c3a-df3bcb0d8e60",
      url: "https://73696eda.mochi-ahalabs.pages.dev",
      environment: "production",
    });
    for (const output of [
      session,
      `${line()}\n${line()}`,
      line({ pages_project: "another-site" }),
      line({ url: "https://73696eda.another-site.pages.dev" }),
      line({ url: "https://elsewhere.tld" }),
      line({ deployment_id: "" }),
    ])
      expect(() => deployedPages(output, "mochi-ahalabs")).toThrow();
  });

  test("a page never ships pointing at a film that does not play", async () => {
    const answer = (status: number, type: string) =>
      (async () =>
        new Response("xx", {
          status,
          headers: { "content-type": type },
        })) as unknown as typeof fetch;
    await requireFilm(["https://media.tld/film.mp4"], answer(206, "video/mp4"));
    for (const get of [
      answer(200, "video/mp4"),
      answer(404, "text/html"),
      answer(206, "text/html"),
    ])
      await expect(
        requireFilm(["https://media.tld/film.mp4"], get),
      ).rejects.toThrow("does not play");
  });

  test("a failed request is a reading failure, not an unhandled error", async () => {
    const site = await built();
    const failures = await readBackSite({
      origin: ORIGIN,
      directory: site.directory,
      files: site.files,
      get: (async () => {
        throw new Error("offline");
      }) as unknown as typeof fetch,
    });
    expect(failures).toHaveLength(6);
    expect(failures[0]).toContain("offline");
  });
});

describe("what reaches main is published", () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", ["-C", cwd, ...args], {
      env: verificationEnvironment(process.env),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  const commit = (root: string, message: string) => {
    git(root, "add", ".");
    git(
      root,
      "-c",
      "user.name=Publish Test",
      "-c",
      "user.email=publish@users.noreply.github.com",
      "commit",
      "-q",
      "-m",
      message,
    );
    return git(root, "rev-parse", "HEAD");
  };

  /** A repository whose `main` carries a publisher that only reports itself. */
  async function repository(exit = 0) {
    const base = await mkdtemp(join(tmpdir(), "mochi-publish-test-"));
    directories.push(base);
    const origin = join(base, "origin.git");
    const root = join(base, "repo");
    const report = join(base, "report.json");
    git(base, "init", "-q", "--bare", "-b", "main", origin);
    git(base, "init", "-q", "-b", "main", root);
    for (const directory of ["script", ".github"])
      await mkdir(join(root, directory), { recursive: true });
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({ packageManager: `bun@${Bun.version}` }),
    );
    await writeFile(
      join(root, ".github/governance.json"),
      JSON.stringify({
        repository: { slug: "example/mochi", defaultBranch: "main" },
      }),
    );
    await writeFile(join(root, "script/verify_suite.sh"), "true\n");
    await writeFile(
      join(root, "script/publish_site.ts"),
      `import { readFileSync, writeFileSync } from "node:fs";
      const text = (path: string) => readFileSync(path, "utf8");
      const head = Bun.spawnSync(["git", "rev-parse", "HEAD"]).stdout.toString().trim();
      writeFileSync(${JSON.stringify(report)}, JSON.stringify({
        args: process.argv.slice(2), cwd: process.cwd(), head, page: text("page.txt"),
        history: Bun.spawnSync(["git", "rev-list", "--count", "HEAD"]).stdout.toString().trim(),
        secret: process.env.MOCHI_TEST_SECRET ?? null,
      }));
      process.exit(${exit});`,
    );
    await writeFile(join(root, "page.txt"), "first");
    git(
      root,
      "config",
      `url.${origin}.insteadOf`,
      "https://github.com/example/mochi.git",
    );
    commit(root, "first");
    await writeFile(join(root, "page.txt"), "merged");
    const head = commit(root, "merged");
    git(root, "push", "-q", origin, "main");
    return { root, head, report, origin };
  }
  const read = async (path: string) => JSON.parse(await readFile(path, "utf8"));
  const exists = (path: string) => Bun.file(path).exists();

  test("publishes exactly main, in a checkout of its own that does not outlive it", async () => {
    const { root, head, report } = await repository();
    await verifyLocal(root);
    // The maintainer is elsewhere, with unfinished work.
    git(root, "checkout", "-q", "-b", "codex/next");
    await writeFile(join(root, "page.txt"), "unfinished");
    process.env.MOCHI_TEST_SECRET = "never-inherited";
    try {
      expect(await publishMain(root)).toBe(head);
    } finally {
      delete process.env.MOCHI_TEST_SECRET;
    }
    const seen = await read(report);
    expect(seen).toMatchObject({
      args: ["--checkout"],
      head,
      page: "merged",
      history: "2",
      secret: null,
    });
    expect(seen.cwd).not.toContain(root);
    expect(await exists(join(seen.cwd, "page.txt"))).toBeFalse();
    expect(await readFile(join(root, "page.txt"), "utf8")).toBe("unfinished");
  });

  test("refuses a main that was never verified", async () => {
    const { root, report, origin } = await repository();
    await expect(publishMain(root)).rejects.toThrow("never verified");
    expect(await exists(report)).toBeFalse();
    // A receipt for another tree does not count.
    await verifyLocal(root);
    await writeFile(join(root, "page.txt"), "merged elsewhere");
    commit(root, "merged elsewhere");
    git(root, "push", "-q", origin, "main");
    await expect(publishMain(root)).rejects.toThrow("never verified");
    expect(await exists(report)).toBeFalse();
  });

  test("a failed publication is reported, removed and never mistaken for a failed merge", async () => {
    const { root, report } = await repository(1);
    await verifyLocal(root);
    await expect(publishMain(root)).rejects.toThrow("publish_site.ts");
    expect(await exists((await read(report)).cwd)).toBeFalse();

    const merged = { number: 14 };
    await publishMerged(merged, async () => "commit");
    const failure = await publishMerged(merged, async () => {
      throw new Error("the check deployment does not read back");
    }).catch((error: Error) => error.message);
    expect(failure).toStartWith(
      "PR #14 is merged, but publishing mochi.host did not finish",
    );
    expect(failure).toContain("does not read back");
    expect(failure).toContain("bun run site:publish");
  });
});

describe("the release the website offers", () => {
  const manifest = {
    schemaVersion: 4,
    sourceRevision: "c".repeat(40),
    productVersion: "0.2.0",
    architecture: "arm64",
    minimumMacOS: "14.0",
    limitations: ["Fixture only"],
    artifacts: [
      {
        role: "applicationDiskImage",
        filename: "Mochi.dmg",
        sha256: "d".repeat(64),
        sizeBytes: 4096,
      },
      {
        role: "privilegedPackage",
        filename: "Mochi.pkg",
        sha256: "e".repeat(64),
        sizeBytes: 2048,
      },
    ],
  };
  const record = JSON.stringify(manifest);
  const digest = sha256(record);
  const directory = `Mochi-0.2.0-beta-arm64-${digest.slice(0, 16)}`;
  const published = {
    channel: "public-beta" as const,
    directory,
    manifestSha256: digest,
  };
  const base = "https://downloads.mochi-product.tld/";
  const cache = "public, max-age=31536000, immutable";
  const objects = () =>
    new Map<string, { body: string; headers: Record<string, string> }>([
      [
        "Mochi-Release.json",
        {
          body: record,
          headers: {
            "content-type": "application/json",
            "content-disposition": 'inline; filename="Mochi-Release.json"',
          },
        },
      ],
      [
        "SHA256SUMS.txt",
        {
          body: `${digest}  Mochi-Release.json\n${"d".repeat(64)}  Mochi.dmg\n`,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "content-disposition": 'inline; filename="SHA256SUMS.txt"',
          },
        },
      ],
      [
        "RELEASE_NOTES.md",
        {
          body: "notes",
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "content-disposition": 'inline; filename="RELEASE_NOTES.md"',
          },
        },
      ],
      [
        "Mochi.dmg",
        {
          body: "",
          headers: {
            "content-type": "application/x-apple-diskimage",
            "content-disposition": 'attachment; filename="Mochi.dmg"',
            "content-length": "4096",
          },
        },
      ],
    ]);
  const server = (files: ReturnType<typeof objects>) =>
    (async (target: string, init?: RequestInit) => {
      expect(init?.redirect).toBe("manual");
      expect(init?.headers).toBeUndefined();
      if (target.endsWith("Mochi.dmg")) expect(init?.method).toBe("HEAD");
      const file = files.get(target.slice(`${base}${directory}/`.length));
      return file
        ? new Response(file.body, {
            headers: { "cache-control": cache, ...file.headers },
          })
        : new Response("", { status: 404 });
    }) as unknown as typeof fetch;

  test("comes from its own public record, pinned by digest", async () => {
    const { release } = await readPublishedRelease(
      published,
      base,
      server(objects()),
    );
    expect(release).toEqual({
      channel: "public-beta",
      productVersion: "0.2.0",
      architecture: "arm64",
      minimumMacOS: "14.0",
      limitations: ["Fixture only"],
      artifacts: [
        {
          role: "applicationDiskImage",
          filename: "Mochi.dmg",
          sha256: "d".repeat(64),
          sizeBytes: 4096,
          url: `${base}${directory}/Mochi.dmg`,
        },
      ],
      notesUrl: `${base}${directory}/RELEASE_NOTES.md`,
      checksumsUrl: `${base}${directory}/SHA256SUMS.txt`,
    });
  });

  test("refuses anything but the exact published files", async () => {
    const cases: Array<
      [string, (files: ReturnType<typeof objects>) => unknown]
    > = [
      ["HTTP 404", (files) => files.delete("Mochi.dmg")],
      ["HTTP 404", (files) => files.delete("RELEASE_NOTES.md")],
      ["HTTP 404", (files) => files.delete("Mochi-Release.json")],
      [
        "is not the one",
        (files) => {
          files.get("Mochi-Release.json")!.body = `${record} `;
        },
      ],
      [
        "does not list this Mochi.dmg",
        (files) => {
          files.get("SHA256SUMS.txt")!.body =
            `${digest}  Mochi-Release.json\n${"f".repeat(64)}  Mochi.dmg\n`;
        },
      ],
      [
        "does not list this Mochi-Release.json",
        (files) => {
          files.get("SHA256SUMS.txt")!.body = `${"d".repeat(64)}  Mochi.dmg\n`;
        },
      ],
      [
        "is 4095 bytes",
        (files) => {
          files.get("Mochi.dmg")!.headers["content-length"] = "4095";
        },
      ],
      [
        "content-disposition",
        (files) => {
          files.get("Mochi.dmg")!.headers["content-disposition"] = "inline";
        },
      ],
      [
        "cache-control",
        (files) => {
          files.get("Mochi.dmg")!.headers["cache-control"] = "no-store";
        },
      ],
    ];
    for (const [problem, change] of cases) {
      const files = objects();
      change(files);
      await expect(
        readPublishedRelease(published, base, server(files)),
      ).rejects.toThrow(problem);
    }
    // The same record under the other channel is a different publication.
    await expect(
      readPublishedRelease(
        { ...published, channel: "release" },
        base,
        server(objects()),
      ),
    ).rejects.toThrow("must name Mochi-0.2.0-arm64-");
  });

  test("is one finite committed record, or none", async () => {
    const value = { schemaVersion: 1, release: published };
    expect(parsePublishedRelease(value)).toEqual(published);
    expect(
      parsePublishedRelease({ schemaVersion: 1, release: null }),
    ).toBeNull();
    for (const broken of [
      null,
      [],
      published,
      { ...value, schemaVersion: 2 },
      { ...value, accepted: true },
      { schemaVersion: 1 },
      { ...value, release: { ...published, channel: "beta" } },
      { ...value, release: { ...published, manifestSha256: "0".repeat(64) } },
      { ...value, release: { ...published, manifestSha256: digest.slice(1) } },
      { ...value, release: { ...published, directory: "../Mochi" } },
      {
        ...value,
        release: { ...published, directory: `${directory}/../other` },
      },
      { ...value, release: { ...published, url: "https://elsewhere.tld/" } },
    ])
      expect(() => parsePublishedRelease(broken)).toThrow(
        "site/published.json",
      );
    const committed = await publishedRelease();
    if (committed) expect(committed.directory).toStartWith("Mochi-");
  });

  test("a deployment by hand must match the record every later push publishes", () => {
    expect(() =>
      requirePublishedRecord(published, { ...published }),
    ).not.toThrow();
    expect(() => requirePublishedRecord(null, null)).not.toThrow();
    for (const [record, deployed] of [
      [published, null],
      [null, published],
      [published, { ...published, channel: "release" as const }],
      [
        published,
        { ...published, directory: directory.replace("0.2.0", "0.3.0") },
      ],
    ] as const)
      expect(() => requirePublishedRecord(record, deployed)).toThrow(
        "Nothing was deployed",
      );
  });
});
