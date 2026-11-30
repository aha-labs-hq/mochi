import "./site.css";
import type { ComponentType } from "react";

import { opening } from "./opening.ts";
import { arrivals, finale, settlePictures } from "./shots.ts";
import { theater } from "./theater.ts";

const root = document.documentElement;

// The header is clear over the first view, steps aside while the reader moves
// on, returns when they turn back, and takes the tone of whatever lies behind
// it. The browser's own chrome keeps the tone the page opens in.
const header = document.querySelector<HTMLElement>("[data-header]");
if (document.querySelector(".under-header"))
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", "#0b1629");
let settling = 0;
let turned = scrollY;
let previous = scrollY;
const settle = () => {
  settling = 0;
  const y = Math.max(0, scrollY);
  root.toggleAttribute("data-scrolled", y > 8);
  if (!header) return;
  // A few points of drift are not a change of mind.
  if (Math.sign(y - previous) !== Math.sign(previous - turned))
    turned = previous;
  if (y < 120 || y - turned < -24) header.removeAttribute("data-aside");
  else if (y - turned > 48 && !header.matches(":focus-within, :has([open])"))
    header.setAttribute("data-aside", "");
  previous = y;
  const line = header.offsetHeight / 2;
  // What is drawn there, not what merely lies there under something else.
  const behind = document
    .elementsFromPoint(innerWidth / 2, line)
    .find((node) => !header.contains(node) && node !== root);
  // A page that is not on screen yet has nothing to hit: it keeps its tone.
  if (!behind || behind === document.body) return;
  const tone =
    behind.closest<HTMLElement>("[data-tone]")?.dataset.tone ?? "paper";
  if (header.dataset.tone !== tone) header.dataset.tone = tone;
};
const resettle = () => {
  if (!settling) settling = requestAnimationFrame(settle);
};
addEventListener("scroll", resettle, { passive: true });
addEventListener("resize", resettle, { passive: true });
addEventListener("pageshow", resettle);
settle();

settlePictures();
arrivals();

// The launch film: its city to fly through, its last scene, and the film itself.
const track = document.querySelector<HTMLElement>("[data-opening]");
if (track) opening(track);
const last = document.querySelector<HTMLElement>("[data-finale]");
if (last) finale(last);
const screen = document.querySelector<HTMLDialogElement>("[data-theater]");
if (screen) theater(screen);

// A scene that the next one slides over needs to know its own height.
for (const under of document.querySelectorAll<HTMLElement>("[data-under]"))
  new ResizeObserver(() =>
    under.style.setProperty("--tall", `${under.offsetHeight}px`),
  ).observe(under);

// Until everything has its first place, nothing moves to it.
requestAnimationFrame(() =>
  requestAnimationFrame(() => root.setAttribute("data-ready", "")),
);
// A page opened in the background has no frames to wait for.
window.setTimeout(() => root.setAttribute("data-ready", ""), 400);

// The phone menu closes once the reader picks a place or turns elsewhere.
const menu = document.querySelector<HTMLDetailsElement>("[data-menu]");
if (menu) {
  const close = () => {
    menu.open = false;
  };
  menu.addEventListener("click", (event) => {
    if ((event.target as Element).closest("a")) close();
  });
  document.addEventListener("pointerdown", (event) => {
    if (menu.open && !menu.contains(event.target as Node)) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !menu.open) return;
    close();
    menu.querySelector("summary")?.focus();
  });
}

// React loads only on pages that have something to interact with. Keep the
// server-rendered story readable and let the browser finish the first view
// before downloading the island that owns its interaction. Each island has
// its own chunk so a page does not pay for the other stories.
const roots = document.querySelectorAll<HTMLElement>("[data-island]");
if (roots.length) {
  // biome-ignore lint/suspicious/noExplicitAny: every island receives its own serialized props.
  type HydratedComponent = ComponentType<any>;
  const loaders: Record<string, () => Promise<HydratedComponent>> = {
    Cast: () => import("./islands/Cast.tsx").then(({ Cast }) => Cast),
    HeroStage: () =>
      import("./islands/HeroStage.tsx").then(({ HeroStage }) => HeroStage),
    RoleStories: () =>
      import("./islands/RoleStories.tsx").then(
        ({ RoleStories }) => RoleStories,
      ),
    StoryScroll: () =>
      import("./islands/StoryScroll.tsx").then(
        ({ StoryScroll }) => StoryScroll,
      ),
    WakingMochi: () =>
      import("./islands/WakingMochi.tsx").then(
        ({ WakingMochi }) => WakingMochi,
      ),
  };

  let started = false;
  const hydrate = () => {
    if (started) return;
    started = true;
    void Promise.all([
      import("react-dom/client"),
      Promise.all(
        Array.from(roots, async (root) => {
          const name = root.dataset.island ?? "";
          const load = loaders[name];
          if (!load) throw new Error(`Unknown island ${name}`);
          return { root, Component: await load() };
        }),
      ),
    ]).then(([{ hydrateRoot }, islands]) => {
      for (const { root, Component } of islands) {
        // biome-ignore lint/suspicious/noExplicitAny: props were serialised from this component.
        const props = JSON.parse(root.dataset.props ?? "{}") as any;
        hydrateRoot(root, <Component {...props} />);
      }
    });
  };

  // A deliberate interaction starts hydration before the next click or key
  // event. The idle timeout is only a safety net for readers who never touch
  // an interactive scene.
  for (const root of roots) {
    root.addEventListener("pointerdown", hydrate, {
      capture: true,
      once: true,
    });
    root.addEventListener("keydown", hydrate, { capture: true, once: true });
  }

  const schedule = () => {
    const idle = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
    };
    if (idle.requestIdleCallback)
      idle.requestIdleCallback(hydrate, { timeout: 1500 });
    else window.setTimeout(hydrate, 1500);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
}
