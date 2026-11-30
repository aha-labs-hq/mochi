import { shot, still } from "./shots.ts";

const clamp = (value: number, low = 0, high = 1) =>
  Math.max(low, Math.min(high, value));
const mix = (from: number, to: number, at: number) => from + (to - from) * at;
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  // Smootherstep: no jolt where a movement begins or ends.
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/* The share of the scroll spent flying; the rest rests on the room. */
const FLIGHT = 0.86;
/* How long the camera takes to close most of the distance to the scroll. A
   wheel moves in steps; a camera has weight. */
const WEIGHT = 120;

/**
 * The opening: the camera flies from the sleeping city through its one lit
 * window to Nora's desk, where the launch film waits. Scrolling leads the
 * camera, which follows with a little weight of its own. Close to the window
 * its light fills the lens; as the eye adjusts, the room is there, and the
 * window's frame passes out of view on every side.
 *
 * CSS places the city and, without script or with reduced motion, shows the
 * two scenes one after the other instead.
 */
export function opening(track: HTMLElement) {
  const find = (name: string) =>
    track.querySelector<HTMLElement>(`[data-${name}]`)!;
  const stage = find("stage");
  const city = find("city");
  const near = find("near");
  const pane = find("window");
  const reveal = find("reveal");
  const room = find("room");
  const view = find("view");
  const copy = find("copy");
  const cue = find("cue");
  const arrival = shot(view.querySelector<HTMLElement>("[data-shot]")!);

  let vw = 0;
  let vh = 0;
  /** The city's place in the frame, and its window's, before the camera moves. */
  let place = { left: 0, top: 0, x: 0, y: 0, w: 1, h: 1 };
  let reach = 1;
  let scrolled = 0;
  let at = -1;
  let frame = 0;
  let before = 0;
  let performed = false;

  const read = () => {
    const travel = track.offsetHeight - stage.offsetHeight;
    scrolled = clamp(-track.getBoundingClientRect().top / travel / FLIGHT);
  };

  const draw = () => {
    const { left, top, x, y, w, h } = place;
    // Even growth per unit of scroll reads as a steady camera.
    const zoom = reach ** smooth(0, 1, mix(at, at * at, 0.12));
    const drift = smooth(0, 0.66, at);
    const center = {
      x: mix(x + w / 2, vw / 2, drift),
      y: mix(y + h / 2, vh / 2, drift),
    };
    const move = `translate3d(${center.x - x - w / 2}px, ${center.y - y - h / 2}px, 0) scale(${zoom})`;
    city.style.transformOrigin = `${x + w / 2 - left}px ${y + h / 2 - top}px`;
    city.style.transform = move;
    near.style.opacity = String(smooth(0.1, 0.34, at));

    // The room lies beyond the window: cut to its edges, and only ever as
    // large as it must be to fill what the window shows.
    const width = w * zoom;
    const height = h * zoom;
    const shown = {
      left: clamp(center.x - width / 2, 0, vw),
      right: clamp(center.x + width / 2, 0, vw),
      top: clamp(center.y - height / 2, 0, vh),
      bottom: clamp(center.y + height / 2, 0, vh),
    };
    room.style.clipPath = `inset(${shown.top}px ${vw - shown.right}px ${vh - shown.bottom}px ${shown.left}px)`;
    room.style.opacity = String(smooth(0.3, 0.5, at));
    const scale =
      Math.min(1, Math.max(width / vw, height / vh)) *
      mix(1.14, 1, smooth(0.42, 1, at));
    view.style.transform = `translate3d(${center.x - vw / 2}px, ${center.y - vh / 2}px, 0) scale(${scale})`;
    reveal.style.transformOrigin = city.style.transformOrigin;
    reveal.style.transform = move;
    reveal.style.opacity = String(
      smooth(0.22, 0.44, at) * (1 - smooth(0.93, 1, at)),
    );

    // The lamp's light meets the lens, then the eye adjusts.
    track.style.setProperty("--bloom", String(smooth(0.18, 0.52, at)));
    room.style.setProperty("--lamp", String(1 - smooth(0.5, 0.9, at)));

    const leaving = smooth(0.01, 0.26, at);
    copy.style.opacity = String(1 - leaving);
    copy.style.transform = `translate3d(0, ${-64 * leaving}px, 0)`;
    copy.style.visibility = leaving > 0.995 ? "hidden" : "";
    const arrived = smooth(0.88, 1, at);
    cue.style.opacity = String(arrived);
    cue.style.setProperty("--arrived", String(arrived));
    cue.style.visibility = arrived < 0.005 ? "hidden" : "";

    // Let Mochi climb up once the room is close enough to watch.
    if (at > 0.8 && !performed) {
      performed = true;
      arrival.play();
    }
    if (at < 0.1 && performed) {
      performed = false;
      arrival.rewind();
    }
  };

  const step = (now: number) => {
    const elapsed = Math.min(64, now - before);
    before = now;
    at += (scrolled - at) * (1 - Math.exp(-elapsed / WEIGHT));
    if (Math.abs(scrolled - at) < 0.0004) at = scrolled;
    draw();
    frame = at === scrolled ? 0 : requestAnimationFrame(step);
  };
  const follow = () => {
    read();
    if (frame || at === scrolled) return;
    before = performance.now();
    frame = requestAnimationFrame(step);
  };

  const measure = () => {
    vw = stage.clientWidth;
    vh = stage.clientHeight;
    place = {
      left: city.offsetLeft,
      top: city.offsetTop,
      x: city.offsetLeft + pane.offsetLeft,
      y: city.offsetTop + pane.offsetTop,
      w: pane.offsetWidth,
      h: pane.offsetHeight,
    };
    reveal.style.cssText = `left:${place.left}px;top:${place.top}px;width:${city.offsetWidth}px;height:${city.offsetHeight}px;`;
    // Far enough that the whole frame lies inside the window.
    reach = Math.max(vw / place.w, vh / place.h) * 1.06;
    read();
    // A page that opens or resizes mid-flight is simply there.
    at = scrolled;
    draw();
  };

  if (still.matches) return;
  measure();
  track.setAttribute("data-flying", "");
  new ResizeObserver(measure).observe(stage);
  addEventListener("scroll", follow, { passive: true });
  // Fetched as the flight begins, unless the reader saves data.
  const connection = (navigator as { connection?: { saveData?: boolean } })
    .connection;
  if (!connection?.saveData)
    addEventListener("scroll", () => arrival.load(), {
      passive: true,
      once: true,
    });
}
