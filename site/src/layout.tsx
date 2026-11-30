import type { ReactNode } from "react";
import governance from "../../.github/governance.json";
import { BrandMark } from "./BrandMark.tsx";
import ring from "./brand/aha-labs-ring.svg";
import { PENDING, supportText, useSite } from "./context.ts";
import { maker, tagline } from "./facts.ts";
import { art } from "./media.ts";
import { superagentArticle } from "./superagent.ts";
import { cn, DownloadAction, Picture } from "./ui.tsx";

const repositoryUrl = `https://github.com/${governance.repository.slug}`;

function Wordmark({ priority = false }: { priority?: boolean }) {
  return (
    <a
      href="/"
      className="flex shrink-0 items-center gap-2 rounded-lg sm:gap-2.5"
      aria-label="Mochi 首页"
    >
      <Picture
        picture={art.appIcon}
        alt=""
        sizes="(min-width: 640px) 28px, 24px"
        className="size-6 rounded-[7px] sm:size-7"
        priority={priority}
      />
      <span className="font-brand text-[18px] leading-none font-semibold tracking-[-0.01em] sm:text-[19px]">
        Mochi
      </span>
    </a>
  );
}

/** Product discovery and help; specialist resources remain in the footer. */
const navigation = [
  ["短片", "/#film"],
  ["功能", "/#roles"],
  ["使用指南", "/start/"],
  ["常见问题", "/faq/"],
] as const;

function SourceLink({ inMenu = false }: { inMenu?: boolean }) {
  return (
    <a
      href={repositoryUrl}
      className={cn(
        inMenu
          ? "flex h-11 items-center gap-2 rounded-xl px-3 text-[15px] transition-colors hover:bg-note"
          : "bar-link hidden size-10 items-center justify-center rounded-full md:inline-flex",
      )}
    >
      <BrandMark
        name="github"
        className={cn("size-[18px] shrink-0", !inMenu && "bar-mark")}
      />
      <span className={cn(!inMenu && "sr-only")}>GitHub</span>
    </a>
  );
}

/** What lies behind the header: paper, a dark surface, or the film itself. */
type Tone = "paper" | "night" | "film";

function Header({ tone }: { tone: Tone }) {
  return (
    <header data-header data-tone={tone} className="site-header">
      <div className="site-container flex min-h-16 items-center justify-between gap-2 max-sm:px-4 sm:gap-6 md:min-h-18">
        <Wordmark priority />
        <nav
          aria-label="主导航"
          className="relative flex items-center gap-1 sm:gap-2"
        >
          <div className="mr-2 hidden items-center md:flex lg:mr-5 lg:gap-2">
            {navigation.map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="bar-link inline-flex min-h-10 items-center rounded-full px-3 text-small lg:px-4"
              >
                {label}
              </a>
            ))}
          </div>
          <SourceLink />
          <DownloadAction compact />
          <details data-menu className="group md:hidden">
            <summary
              data-menu-toggle
              className="bar-link flex size-10 cursor-pointer list-none items-center justify-center rounded-full [&::-webkit-details-marker]:hidden"
            >
              <span className="sr-only">菜单</span>
              <svg
                viewBox="0 0 20 20"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M3.5 7h13M3.5 13h13" className="group-open:hidden" />
                <path
                  d="M5 5l10 10M15 5L5 15"
                  className="hidden group-open:block"
                />
              </svg>
            </summary>
            <ul className="absolute top-13 right-0 w-56 rounded-2xl bg-card p-2 text-ink shadow-card">
              {navigation.map(([label, href]) => (
                <li key={href}>
                  <a
                    href={href}
                    className="flex h-11 items-center rounded-xl px-3 text-[15px] transition-colors hover:bg-note"
                  >
                    {label}
                  </a>
                </li>
              ))}
              <li className="mt-1">
                <SourceLink inMenu />
              </li>
            </ul>
          </details>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  const { publication, release } = useSite();
  const groups: [string, [string, string | null][]][] = [
    [
      "产品",
      [
        ["能做什么", "/#roles"],
        ["实际用法", "/workflows/"],
        ["团队 AI 观点", superagentArticle.path],
        [release ? "下载 Mochi" : "申请内测", "/download/"],
        ["上手指南", "/start/"],
        ["常见问题", "/faq/"],
      ],
    ],
    [
      "安全与隐私",
      [
        ["给管理员的说明", "/admin/"],
        ["隐私说明", "/privacy/"],
      ],
    ],
    [
      "支持",
      [
        publication
          ? [supportText(publication.supportUrl), publication.supportUrl]
          : ["支持入口", null],
        ["GitHub", repositoryUrl],
      ],
    ],
  ];
  return (
    <footer data-tone="night" className="night site-footer">
      <div className="site-container site-grid gap-y-14 pt-20 pb-16 md:pt-28">
        <div className="col-span-4 md:col-span-5">
          <Wordmark />
          <p className="mt-5 max-w-[22em] text-small text-muted">{tagline}</p>
        </div>
        <nav
          aria-label="页脚"
          className="col-span-4 grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7"
        >
          {groups.map(([title, links]) => (
            <div key={title}>
              <p className="mb-4 text-caption text-muted">{title}</p>
              <ul className="space-y-2.5 text-small">
                {links.map(([label, href]) => (
                  <li key={label}>
                    {href ? (
                      <a
                        href={href}
                        className="transition-opacity hover:opacity-70"
                      >
                        {label}
                      </a>
                    ) : (
                      <span className="text-muted">
                        {label}（{PENDING}）
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="site-container flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-4 pb-10 text-caption text-muted">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href={maker.url}
            className="inline-flex items-center gap-2.5 text-wool transition-opacity hover:opacity-70"
          >
            {/* The brand's smiling ring; 40 px is its smallest size. */}
            <img
              src={ring}
              alt=""
              width={40}
              height={40}
              loading="lazy"
              decoding="async"
              className="maker-ring size-10 invert"
            />
            {maker.name} 出品
          </a>
          {publication && (
            <span>
              © {new Date().getFullYear()} {publication.publisherName}
            </span>
          )}
        </p>
        {!publication && <p>预览版本 · 不会被搜索引擎收录</p>}
      </div>
    </footer>
  );
}

export function Shell({
  children,
  className,
  tone = "paper",
}: {
  children: ReactNode;
  className?: string;
  /** What the header stands over when the page opens. */
  tone?: Tone;
}) {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-ink px-4 py-2 text-surface focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        跳到正文
      </a>
      <Header tone={tone} />
      <main
        id="main"
        tabIndex={-1}
        className={cn(tone === "film" && "under-header", className)}
      >
        {children}
      </main>
      <Footer />
    </>
  );
}
