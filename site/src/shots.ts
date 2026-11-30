/** Browser half of `shot.tsx`: fetches a shot's video and plays it once. */
const tall = matchMedia("(max-aspect-ratio: 4/5)");
export const still = matchMedia("(prefers-reduced-motion: reduce)");

export function shot(node: HTMLElement) {
  const video = node.querySelector("video")!;
  /** Fetches the cut that suits the screen, unless motion is unwelcome. */
  const load = () => {
    if (still.matches || video.src) return;
    video.preload = "auto";
    video.src = (tall.matches ? video.dataset.tall : video.dataset.wide)!;
    video.load();
  };
  // The first frame stays until the film has one of its own to show.
  video.addEventListener("playing", () =>
    node.setAttribute("data-showing", ""),
  );
  return {
    load,
    /** Plays it once; `done` hears that it ended, or could not play. */
    play(done?: () => void) {
      if (still.matches) {
        done?.();
        return;
      }
      load();
      if (done) video.addEventListener("ended", done, { once: true });
      video.play().catch(() => {
        // Low-power modes refuse: the scene is simply over.
        node.setAttribute("data-refused", "");
        done?.();
      });
    },
    rewind() {
      video.pause();
      if (video.readyState) video.currentTime = 0;
    },
  };
}

/**
 * The page's last scene lies under the page and is uncovered by scrolling.
 * Its shot plays once the reader has uncovered it, and its words wait for
 * Mochi to open its eyes, as they do in the film.
 */
export function finale(scene: HTMLElement) {
  const node = scene.querySelector<HTMLElement>("[data-shot]")!;
  const cue = document.querySelector("[data-finale-cue]")!;
  const { load, play } = shot(node);
  const speak = () => scene.setAttribute("data-awake", "");
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      near.disconnect();
      load();
    },
    { rootMargin: "1200px 0px" },
  );
  const seen = new IntersectionObserver(
    ([entry]) => {
      if (!entry || (!entry.isIntersecting && entry.boundingClientRect.top > 0))
        return;
      seen.disconnect();
      play(speak);
      // A film that stalls must not keep the page's last words.
      window.setTimeout(speak, 7000);
    },
    { rootMargin: "0px 0px -46% 0px" },
  );
  near.observe(cue);
  seen.observe(cue);
}

/** Verse, titles and figures that arrive once, as the film's verse does. */
export function arrivals() {
  const nodes = document.querySelectorAll<HTMLElement>("[data-arrive]");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, boundingClientRect, target } of entries)
        if (isIntersecting || boundingClientRect.bottom < 0) {
          target.setAttribute("data-here", "");
          observer.unobserve(target);
        }
    },
    { rootMargin: "0px 0px -14% 0px", threshold: 0.25 },
  );
  for (const node of nodes) observer.observe(node);
}

/** Film stills fade up from their own colour once they have arrived. */
export function settlePictures() {
  const ready = (image: HTMLImageElement) =>
    image.setAttribute("data-here", "");
  for (const image of document.querySelectorAll<HTMLImageElement>(
    "img[data-settle]",
  ))
    if (image.complete) ready(image);
    else
      for (const kind of ["load", "error"] as const)
        image.addEventListener(kind, () => ready(image), { once: true });
}
