import { clock } from "./film.ts";

/**
 * The launch film's own player, over the page. Every `[data-film]` is an
 * ordinary link to the film file, so it works before and without this.
 *
 * The controls step back while the film plays, the line moves with the
 * picture rather than with the browser's four ticks a second, and closing
 * lowers the sound before it stops.
 */
export function theater(dialog: HTMLDialogElement) {
  const find = <Node extends HTMLElement>(name: string) =>
    dialog.querySelector<Node>(`[data-${name}]`)!;
  const video = dialog.querySelector("video")!;
  const stage = find("screen");
  const toggle = find<HTMLButtonElement>("toggle");
  const mute = find<HTMLButtonElement>("mute");
  const full = find<HTMLButtonElement>("full");
  const seek = find<HTMLInputElement>("seek");
  const time = find("time");
  const root = document.documentElement;
  const portrait = matchMedia("(max-aspect-ratio: 4/5)");
  const webkit = video as HTMLVideoElement & {
    webkitEnterFullscreen?(): void;
  };
  let origin: HTMLElement | null = null;
  let frame = 0;
  let resting = 0;
  let stopping = 0;
  let seeking = false;
  let touched = false;
  let rested = false;

  const length = () =>
    Number(
      dialog.dataset.cut === "tall"
        ? video.dataset.tallSeconds
        : video.dataset.wideSeconds,
    );

  const choose = () => {
    const cut = portrait.matches ? "tall" : "wide";
    const source = video.dataset[cut]!;
    if (video.getAttribute("src") === source) return;
    dialog.dataset.cut = cut;
    seek.max = String(length());
    video.src = source;
  };

  /** Where the film is, drawn every frame it moves. */
  const draw = () => {
    frame = 0;
    const now = seeking ? Number(seek.value) : video.currentTime;
    stage.style.setProperty("--at", String(now / length()));
    if (!seeking) seek.value = String(now);
    const text = `${clock(Math.floor(now))} / ${clock(length())}`;
    if (time.textContent !== text) {
      time.textContent = text;
      seek.setAttribute("aria-valuetext", text);
    }
    for (const chapter of dialog.querySelectorAll<HTMLElement>(
      "[data-chapter]",
    )) {
      const { from, to } = chapter.dataset;
      chapter.toggleAttribute(
        "data-now",
        now >= Number(from) && now < Number(to),
      );
    }
    if (!video.paused && !video.ended) frame = requestAnimationFrame(draw);
  };
  const redraw = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  /** Controls stay while they are wanted, then step back. */
  const wake = () => {
    stage.removeAttribute("data-resting");
    window.clearTimeout(resting);
    resting = window.setTimeout(() => {
      if (!video.paused && !seeking && !stage.querySelector(":focus-visible"))
        stage.setAttribute("data-resting", "");
    }, 2200);
  };

  const label = () => {
    const playing = !video.paused && !video.ended;
    stage.toggleAttribute("data-playing", playing);
    toggle.setAttribute("aria-label", playing ? "暂停" : "播放");
    mute.setAttribute("aria-label", video.muted ? "打开声音" : "静音");
    stage.toggleAttribute("data-muted", video.muted);
  };
  const play = () => void video.play().catch(() => {});
  const flip = () => {
    if (video.paused || video.ended) play();
    else video.pause();
    wake();
  };
  const skip = (seconds: number) => {
    video.currentTime = Math.max(
      0,
      Math.min(length() - 0.05, video.currentTime + seconds),
    );
    redraw();
    wake();
  };
  const fill = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (stage.requestFullscreen) void stage.requestFullscreen();
    else webkit.webkitEnterFullscreen?.();
  };
  if (!document.fullscreenEnabled && !webkit.webkitEnterFullscreen)
    full.hidden = true;

  const open = (from: HTMLElement) => {
    origin = from;
    choose();
    window.clearTimeout(stopping);
    video.volume = 1;
    // Come back to where it was left, unless it was about to end.
    if (video.ended || video.currentTime > length() - 4) video.currentTime = 0;
    dialog.showModal();
    stage.focus({ preventScroll: true });
    root.toggleAttribute("data-watching", true);
    // The reader just asked for it, so sound is allowed; a control remains if not.
    play();
    wake();
  };

  /**
   * Lowers the sound, then stops. iOS keeps its own volume and simply stops;
   * the timer, not the frames, owns the stop, so a hidden page stops too.
   */
  const close = () => {
    dialog.close();
    const from = performance.now();
    const fade = () => {
      if (dialog.open) return;
      const left = Math.max(0, 1 - (performance.now() - from) / 320);
      video.volume = Math.min(1, left * left);
      if (left) requestAnimationFrame(fade);
    };
    fade();
    window.clearTimeout(stopping);
    stopping = window.setTimeout(() => {
      if (dialog.open) return;
      video.pause();
      video.volume = 1;
    }, 340);
  };

  for (const link of document.querySelectorAll<HTMLElement>("[data-film]")) {
    // A hand on its way to the link is enough to fetch the film's first second.
    const warm = () => {
      choose();
      video.preload = "auto";
    };
    link.addEventListener("pointerenter", warm, { once: true });
    link.addEventListener("focus", warm, { once: true });
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button)
        return;
      event.preventDefault();
      open(link);
    });
  }

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("close", () => {
    root.toggleAttribute("data-watching", false);
    window.clearTimeout(resting);
    origin?.focus({ preventScroll: true });
  });
  dialog.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-close]") || target === dialog) close();
    else if (target === video) {
      // A finger first asks for the controls; a mouse has them already.
      if (!(touched && rested)) flip();
    } else if (target.closest("[data-toggle]")) flip();
    else if (target.closest("[data-mute]")) video.muted = !video.muted;
    else if (target.closest("[data-full]")) fill();
    else {
      const chapter = target.closest<HTMLElement>("[data-chapter]");
      if (chapter) {
        video.currentTime = Number(chapter.dataset.from);
        redraw();
        if (video.paused) play();
      }
    }
  });
  dialog.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -5, ArrowRight: 5 }[event.key];
    const onButton = (event.target as Element).closest("button");
    if (step && event.target !== seek) skip(step);
    else if ((event.key === " " && !onButton) || event.key === "k") flip();
    else if (event.key === "m") video.muted = !video.muted;
    else if (event.key === "f" && !full.hidden) fill();
    else {
      wake();
      return;
    }
    event.preventDefault();
  });
  dialog.addEventListener("pointerdown", (event) => {
    touched = event.pointerType === "touch";
    rested = stage.hasAttribute("data-resting");
    wake();
  });
  for (const kind of ["pointermove", "focusin"] as const)
    dialog.addEventListener(kind, (event) => {
      if (!(event instanceof PointerEvent) || event.pointerType !== "touch")
        wake();
    });

  seek.addEventListener("input", () => {
    seeking = true;
    video.currentTime = Number(seek.value);
    redraw();
    wake();
  });
  seek.addEventListener("change", () => {
    seeking = false;
    redraw();
  });

  for (const kind of ["play", "pause", "volumechange", "ended"] as const)
    video.addEventListener(kind, () => {
      label();
      redraw();
      if (video.paused) wake();
    });
  video.addEventListener("seeked", redraw);
  const waiting = (on: boolean) => () =>
    stage.toggleAttribute("data-waiting", on);
  for (const kind of ["waiting", "loadstart"] as const)
    video.addEventListener(kind, waiting(true));
  for (const kind of ["playing", "canplay", "error"] as const)
    video.addEventListener(kind, waiting(false));
  // The film's last word is its own; then the page comes back.
  video.addEventListener("ended", () => {
    window.setTimeout(() => {
      if (video.ended && dialog.open) close();
    }, 1400);
  });
}
