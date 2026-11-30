import type { CSSProperties, ReactNode } from "react";
import type { Picture as PictureData } from "../../build/pictures.ts";
import { useSite } from "../context.ts";
import { needs, releaseName, tagline } from "../facts.ts";
import { questions } from "../faq.ts";
import { type Cut, chapters, clock, film } from "../film.ts";
import { Island } from "../islands/index.tsx";
import { Shell } from "../layout.tsx";
import { art } from "../media.ts";
import { cast, entranceStage } from "../motion.ts";
import { cityParts, scenes } from "../scenes.ts";
import { Shot } from "../shot.tsx";
import {
  Display,
  DownloadAction,
  FilmAction,
  Phrases,
  Picture,
  Route,
  Section,
} from "../ui.tsx";

/**
 * The film's first night. The page opens on a city going to sleep, window by
 * window until one is left; scrolling flies through it to the desk where the
 * film's Mochi climbs up, and where the film is played. `opening.ts` is the
 * camera.
 */
function Opening() {
  const { release } = useSite();
  return (
    <section
      data-opening
      data-tone="film"
      aria-labelledby="hero-title"
      className="opening"
    >
      <div data-stage className="opening-stage">
        <div className="opening-city-frame">
          <div data-city className="opening-city">
            <Picture
              picture={scenes.city}
              alt="深夜的毛毡城市，只有一扇窗还亮着灯"
              sizes="max(114vw, 203vh)"
              className="block size-full"
              settle
              priority
            />
            {cityParts.sleeping.map(({ color, ...place }, index) => (
              <span
                key={place.left}
                aria-hidden
                className="opening-sleeping"
                style={
                  {
                    ...place,
                    "--wall": color,
                    "--turn": index,
                  } as CSSProperties
                }
              />
            ))}
            <div data-near className="opening-near" style={cityParts.near}>
              <Picture
                picture={scenes.cityNear}
                alt=""
                sizes="1014px"
                className="block size-full"
              />
            </div>
            <span
              data-window
              aria-hidden
              className="opening-window"
              style={cityParts.lit}
            />
          </div>
          <div data-copy className="opening-copy">
            <div className="site-container">
              <h1 id="hero-title" className="font-song hero-title">
                <span className="block">群里的每一句，</span>
                <span className="block">都该有人接住。</span>
              </h1>
              <p className="hero-description">
                <Phrases
                  text={`麻薯是${tagline}。|它从你们选定的 GitHub 项目里|找依据来回答，|把聊定的事接成有负责人的 Issue，|再按时跟进。`}
                />
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <DownloadAction />
                <FilmAction />
              </div>
              <p className="mt-6 text-caption text-muted">
                {release ? releaseName(release) : "内测中"}，在你的 Mac 上运行
              </p>
            </div>
          </div>
        </div>
        <div data-room className="opening-room">
          <div data-view className="opening-view">
            <Shot
              name="arrival"
              alt="Nora 的办公桌前，毛毡小猫麻薯从屏幕后面爬上来，趴在屏幕边沿看着 Nora"
            />
          </div>
          <span aria-hidden className="opening-lamp" />
          <div data-reveal aria-hidden className="opening-reveal">
            <span style={cityParts.lit} />
          </div>
          <div data-cue className="opening-cue">
            <h2 className="font-song verse-title">
              <Phrases text="深夜的一句话，|它听见了。" />
            </h2>
            <p className="sr-only">{film.synopsis}</p>
            <div className="mt-8">
              <FilmAction screen />
            </div>
          </div>
        </div>
        <span aria-hidden className="grain" />
      </div>
      <span id="film" aria-hidden className="opening-anchor" />
    </section>
  );
}

/** The answer, the way the film shows it: a card over the same blurred desk. */
function Answer() {
  return (
    <section
      id="answer"
      data-tone="night"
      data-under=""
      aria-labelledby="answer-title"
      className="night answer"
    >
      <div aria-hidden className="answer-scene">
        <Picture
          picture={scenes.answer}
          alt=""
          sizes="100vw"
          className="size-full object-cover"
        />
      </div>
      <span aria-hidden className="grain" />
      <div className="site-container answer-layout">
        <div>
          <Display id="answer-title" text="答案有出处，|点开就能看。" />
          <p className="mt-7 max-w-[24em] text-lead text-muted">
            它先去查代码、Issue 和
            PR，再把依据带回同一场讨论。查得到就说清楚，查不到就直说还不能确定。
          </p>
          <Route href="/workflows/project-answers/" className="mt-8">
            用一个真实问题试试
          </Route>
        </div>
        <Island.HeroStage stage={entranceStage} />
      </div>
    </section>
  );
}

/** The film's scattered day: each verse names a nuisance, each line what replaces it. */
function Day() {
  const days: {
    picture: PictureData;
    alt: string;
    verse: string;
    verb: string;
    words: string;
    focus: string;
  }[] = [
    {
      picture: scenes.desk,
      alt: "深夜，Evan 的工位空着，耳机搁在桌上",
      verse: "问一句，要先找对人。",
      verb: "问得到",
      words: "问进展、问原因、问“当时怎么定的”，答案都附出处。",
      focus: "66% 50%",
    },
    {
      picture: scenes.paper,
      alt: "Jules 被埋在一座纸条堆成的小山里",
      verse: "聊完了，没人接着做。",
      verb: "接得住",
      words: "聊定的事说一声，它就写进 Issue，带上负责人和原讨论的链接。",
      focus: "50% 50%",
    },
    {
      picture: scenes.meeting,
      alt: "会议上，同事们又对着 Riley 从头讲了一遍",
      verse: "问进展，又得从头讲一遍。",
      verb: "跟得上",
      words: "随时追问进展；也能约好时间，到点把结果发回群里。",
      focus: "62% 50%",
    },
  ];
  return (
    <Section id="meet" labelledBy="meet-title">
      <span id="taxes" />
      <span id="divide" />
      <div className="section-head">
        <Display id="meet-title" text="讨论在群里，|依据在项目里。" />
        <p className="text-lead text-muted">
          Mochi
          把两边连起来。你关心客户能不能用、需求为什么搁置、发布还差什么，麻薯去项目里查，再把答案带回群里。
        </p>
      </div>
      <ul className="day">
        {days.map((day) => (
          <li key={day.verb} data-arrive="" className="day-item">
            <figure className="day-still">
              <Picture
                picture={day.picture}
                alt={day.alt}
                sizes="(min-width: 1024px) 720px, (min-width: 640px) 60vw, 130vw"
                className="size-full object-cover"
                focus={day.focus}
                settle
              />
              <figcaption className="font-song verse">{day.verse}</figcaption>
            </figure>
            <div className="day-reply">
              <h3 className="mt-7 text-[1.375rem] leading-8 font-semibold">
                {day.verb}
              </h3>
              <p className="mt-2 max-w-[22em] text-muted">{day.words}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Roles() {
  return (
    <Section id="roles" labelledBy="roles-title" className="pt-0!">
      <div className="section-head">
        <Display id="roles-title" text="站在你的角度，|一起把事往前推。" />
        <p className="text-lead text-muted">
          选一个职能，从一段具体的讨论开始。
        </p>
      </div>
      <Island.RoleStories initial="lead" />
      <p className="mt-10">
        <Route href="/workflows/">更多实际用法</Route>
      </p>
    </Section>
  );
}

function Week() {
  return (
    <section id="week" aria-labelledby="week-title">
      <div data-tone="film" className="panorama panorama-morning">
        <Picture
          picture={scenes.morning}
          alt="第二天早晨，Jules 和 Theo 在窗边商量，Evan 戴着耳机在后面微笑"
          sizes="max(100vw, 150vh)"
          className="size-full object-cover"
          settle
        />
        <div className="panorama-words">
          <div className="site-container">
            <Display
              id="week-title"
              text="同一件事，|从聊定到上线。"
              className="max-w-[8.5em] text-wool"
            />
            <p className="mt-4 text-lead text-wool/90">
              <Phrases text="一次讨论留下的决定，|下一次追问还能接得上。" />
            </p>
          </div>
        </div>
      </div>
      <div className="site-container pt-6 pb-24 md:pb-32 lg:pt-28">
        <Island.StoryScroll />
      </div>
    </section>
  );
}

const promises: { icon: PictureData; title: string; words: ReactNode }[] = [
  {
    icon: art.icons.general,
    title: "在你的 Mac 上运行",
    words:
      "工作记录、连接和设置都存在你的电脑上。回答问题时，需要的内容会发给你选的模型。",
  },
  {
    icon: art.icons.model,
    title: "用你自己的模型",
    words: "ChatGPT 订阅或你选的模型 API，额度和计费都在你自己的账号里。",
  },
  {
    icon: art.icons.projects,
    title: "只看你选的",
    words:
      "GitHub 项目和共享邮箱由你明确选择。新加入的飞书群默认回应，你可以随时关闭。",
  },
  {
    icon: art.icons.issue,
    title: "代码和 PR 只读",
    words: (
      <>
        代码和 PR 的授权都是只读。有人明确交代时，才会创建或修改 Issue。
        <a
          href="/admin/#github"
          className="text-primary underline underline-offset-4"
        >
          查看完整权限
        </a>
        。
      </>
    ),
  },
  {
    icon: art.icons.groups,
    title: "记忆边界先讲清",
    words:
      "同一位伙伴参与的群共享记忆，开始之前就会告诉你；不同伙伴之间互不相通。",
  },
  {
    icon: art.icons.connectors,
    title: "随时收手",
    words: "暂停、断开、关掉某个群都可以；卸载时可以选择保留数据或全部删除。",
  },
];

function Trust() {
  return (
    <section id="trust" aria-labelledby="trust-title">
      <figure data-tone="film" className="panorama panorama-dusk">
        <Picture
          picture={scenes.dusk}
          alt="黄昏，同事们挥手下班，只有一台电脑还亮着"
          sizes="max(100vw, 150vh)"
          className="size-full object-cover"
          settle
        />
        <figcaption data-arrive="" className="font-song verse">
          聊定的事，有人接着做。
        </figcaption>
      </figure>
      <div className="site-container py-24 md:py-36">
        <div className="section-head">
          <Display id="trust-title" text="放心把它请进群。" />
          <p className="text-lead text-muted">
            它能做什么、不能做什么，在你请它进群之前就写清楚。
          </p>
        </div>
        <ul className="trust-grid">
          {promises.map((item) => (
            <li key={item.title}>
              <Picture
                picture={item.icon}
                alt=""
                sizes="96px"
                className="size-18 md:size-22"
              />
              <h3 className="mt-6 text-[1.1875rem] leading-8 font-semibold">
                {item.title}
              </h3>
              <p className="mt-1.5 max-w-[24em] text-muted">{item.words}</p>
            </li>
          ))}
        </ul>
        <p className="trust-ask mt-16 max-w-[46em] text-lead md:mt-20">
          需要飞书管理员或 GitHub 组织所有者批准？
          <Route href="/admin/" className="ml-1">
            把这一页发给他们
          </Route>
          ，权限、数据去向和撤销方式都写在里面。
        </p>
      </div>
    </section>
  );
}

function Companions() {
  return (
    <section
      id="companions"
      data-tone="night"
      aria-labelledby="companions-title"
      className="night companions"
    >
      <Picture
        picture={scenes.felt}
        alt=""
        sizes="100vw"
        className="companions-felt"
      />
      <div className="site-container companions-layout">
        <div className="companions-words">
          <Display id="companions-title" text="一台 Mac，|可以请好几位伙伴。" />
          <div>
            <p className="text-lead">
              给产品群请一位，给客服邮箱请一位。每位有自己的名字、形象、嘱咐和记忆，连接的项目和群也各管各的。
            </p>
            <p className="mt-4 text-small">
              形象只是外观，不改变它能做什么。摸摸看：麻薯和 Awawa
              会回应你，Kiwi 还在学。
            </p>
          </div>
        </div>
        <Island.Cast shelf={cast} />
      </div>
    </section>
  );
}

function Start() {
  const { release } = useSite();
  const steps = [
    [
      "安装",
      "把 Mochi 拖进“应用程序”，按提示准备后台组件，需要一次 Mac 管理员授权。",
    ],
    [
      "连接",
      "登录 ChatGPT，用飞书扫码，选好 GitHub 项目。全部在 Mochi 和官方授权页里完成，不用打开终端。",
    ],
    ["在群里 @麻薯", "问它一个你们项目里的真实问题。"],
  ] as const;
  return (
    <Section id="start" labelledBy="start-title">
      <Display id="start-title" text="从你们正在做的事开始。" />
      <ol className="steps">
        {steps.map(([title, words], index) => (
          <li key={title}>
            <span className="font-song steps-number" aria-hidden>
              {index + 1}
            </span>
            <h3 className="text-[1.375rem] leading-8 font-semibold">{title}</h3>
            <p className="mt-2 max-w-[22em] text-muted">{words}</p>
          </li>
        ))}
      </ol>
      <div className="start-needs">
        <h3 className="text-[1.0625rem] font-semibold">开始之前，准备好</h3>
        <ul>
          {needs(release).map((need) => (
            <li key={need}>{need}</li>
          ))}
        </ul>
      </div>
      <div className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-4">
        <DownloadAction />
        <Route href="/start/">查看完整上手指南</Route>
      </div>
    </Section>
  );
}

function Questions() {
  return (
    <Section id="faq" labelledBy="faq-title" className="pt-0!">
      <div className="faq-layout">
        <div>
          <Display id="faq-title" text="还有顾虑？" />
          <p className="mt-6 max-w-[20em] text-muted">
            更多细节见<Route href="/faq/">全部常见问题</Route>、
            <Route href="/privacy/">隐私说明</Route>和
            <Route href="/admin/">给管理员的说明</Route>。
          </p>
        </div>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question} className="faq-item group">
              <summary>
                {question}
                <svg
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <path d="M10 4.25v11.5M4.25 10h11.5" />
                </svg>
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}

/** The film's last night: the screen lights, and Mochi opens its eyes. */
function Closing() {
  return (
    <section
      data-tone="film"
      data-finale=""
      aria-labelledby="closing-title"
      className="night closing"
    >
      <Shot
        name="night"
        alt="空无一人的办公室里，麻薯趴在屏幕边沿打盹，屏幕亮起，它睁开了眼睛"
      />
      <span aria-hidden className="grain" />
      <div className="site-container closing-words">
        <div className="closing-measure">
          <h2 id="closing-title" className="font-song closing-title">
            我在群里等你。
          </h2>
          <p className="mt-5 text-lead text-wool/85">
            <Phrases text="下一次有人在群里问|「这个谁知道？」，|让麻薯先回答。" />
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <DownloadAction />
          </div>
        </div>
      </div>
    </section>
  );
}

/** A line drawing for a control whose own label says what it does. */
function Icon({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {children}
    </svg>
  );
}

function Chapters({ cut }: { cut: Cut }) {
  const { seconds } = film[cut];
  return (
    <ol data-cut={cut} className="theater-chapters">
      {chapters[cut].map(([from, name], index) => {
        const to = chapters[cut][index + 1]?.[0] ?? seconds;
        return (
          <li key={name} style={{ left: `${(from / seconds) * 100}%` }}>
            <button
              type="button"
              data-chapter=""
              data-from={from}
              data-to={to}
              aria-label={`从「${name}」开始，${clock(Math.floor(from))}`}
              className="font-song"
            >
              {name}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** The whole film, with sound, over whatever part of the page asked for it. */
function Theater() {
  return (
    <dialog data-theater aria-label={film.title} className="theater">
      <div data-screen tabIndex={-1} className="theater-screen">
        {/* biome-ignore lint/a11y/useMediaCaption: the film has no speech; its only words are set in the picture. */}
        <video
          playsInline
          preload="none"
          data-wide={film.wide.url}
          data-wide-seconds={film.wide.seconds}
          data-tall={film.tall.url}
          data-tall-seconds={film.tall.seconds}
          className="theater-film"
        />
        <span aria-hidden className="theater-wait" />
        <div className="theater-bar">
          <button
            type="button"
            data-toggle
            aria-label="播放"
            className="theater-button"
          >
            <Icon className="when-playing">
              <path d="M9 5.5v13M15 5.5v13" strokeWidth={2} />
            </Icon>
            <Icon className="when-paused">
              <path
                d="M8 5.6v12.8c0 .8.9 1.3 1.6.8l9.6-6.4a1 1 0 0 0 0-1.6L9.6 4.8C8.9 4.3 8 4.8 8 5.6Z"
                fill="currentColor"
                stroke="none"
              />
            </Icon>
          </button>
          <div className="theater-line">
            <input
              type="range"
              data-seek
              min="0"
              max={film.wide.seconds}
              step="any"
              defaultValue="0"
              aria-label="播放位置"
            />
            <Chapters cut="wide" />
            <Chapters cut="tall" />
          </div>
          <span data-time className="theater-time">
            0:00 / {clock(film.wide.seconds)}
          </span>
          <button
            type="button"
            data-mute
            aria-label="静音"
            className="theater-button"
          >
            <Icon>
              <path d="M4.5 9.75v4.5h3l4 3.5V6.25l-4 3.5h-3Z" />
              <path
                className="when-heard"
                d="M15 9.25a4 4 0 0 1 0 5.5M17.5 6.75a7.5 7.5 0 0 1 0 10.5"
              />
              <path
                className="when-muted"
                d="m15.5 9.75 4.5 4.5m0-4.5-4.5 4.5"
              />
            </Icon>
          </button>
          <button
            type="button"
            data-full
            aria-label="全屏"
            className="theater-button"
          >
            <Icon>
              <path d="M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4" />
            </Icon>
          </button>
        </div>
      </div>
      <button
        type="button"
        data-close
        aria-label="关闭短片"
        className="theater-close"
      >
        <Icon>
          <path d="m6.5 6.5 11 11m0-11-11 11" />
        </Icon>
      </button>
    </dialog>
  );
}

export function Home() {
  return (
    <Shell tone="film">
      <Opening />
      <Answer />
      {/* The day slides over the night, and off the last one again. */}
      <div data-tone="paper" className="sheet sheet-over">
        <Day />
        <Roles />
        <Week />
        <Trust />
        <Companions />
      </div>
      <div className="last-night">
        <div data-tone="paper" className="sheet sheet-off">
          <Start />
          <Questions />
          <span aria-hidden data-finale-cue="" className="sheet-end" />
        </div>
        <Closing />
      </div>
      <Theater />
    </Shell>
  );
}
