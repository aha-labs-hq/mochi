/**
 * The launch film as the website plays it. The masters are made in `film/`;
 * their web encodes are published by the Aha Labs website (its
 * `src/media.json`) to the R2 bucket behind media.ahalabs.site. Every name
 * carries the first ten digits of its file's SHA-256, so a published file
 * never changes and a new encode gets a new name here.
 */
export const FILM_ORIGIN = "https://media.ahalabs.site";

export const film = {
  wide: {
    url: `${FILM_ORIGIN}/mochi-film-zh-hans-16x9-a2313f69b4.mp4`,
    sha256: "a2313f69b4acd7b065dbdd856625095c4ea0c1b645809d8dae8a51a978021bf3",
    width: 1920,
    height: 1080,
    seconds: 88,
  },
  tall: {
    url: `${FILM_ORIGIN}/mochi-film-zh-hans-9x16-4441f4a613.mp4`,
    sha256: "4441f4a6133797b85cf7464402fd82b3f0f5a61ba2e973c45050a0c7165633ed",
    width: 1080,
    height: 1920,
    seconds: 48,
  },
  /** When the published file was uploaded, as its host reports it. */
  uploaded: "2026-10-14T15:12:11Z",
  title: "Mochi 麻薯短片",
  /** What happens, for anyone who cannot see it. The film has no speech. */
  synopsis:
    "深夜，运营 Nora 在空荡的办公室里问了一句话，没有人回答。一只毛毡小猫从她的 Mac 屏幕后面探出头，跳上屏幕边沿，带着出处接住了这句话。第二天，聊定的事有人接着做；入夜，它趴在屏幕边上等下一句。",
} as const;

/** The film's acts, where each begins in seconds of its cut. */
export const chapters = {
  wide: [
    [0, "夜"],
    [26.6, "散落的白天"],
    [36, "来了"],
    [59.7, "第二天"],
    [72.2, "等你"],
  ],
  tall: [
    [0, "夜"],
    [10.2, "来了"],
    [28, "第二天"],
    [34, "等你"],
  ],
} as const satisfies Record<Cut, readonly (readonly [number, string])[]>;

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export type Cut = "wide" | "tall";

/**
 * The film's own shots the pages play without sound, in seconds of each cut.
 * Every range avoids the film's burnt-in verse: the page sets its own.
 *
 * - `arrival`: Mochi climbs onto the edge of Nora's screen.
 * - `night`: the screen lights and Mochi opens its eyes.
 */
export const shots = {
  arrival: { wide: [36.4, 44.6], tall: [12.1, 15.5] },
  night: { wide: [73, 77.97], tall: [34.7, 38.27] },
} as const satisfies Record<string, Record<Cut, readonly [number, number]>>;

export type Shot = keyof typeof shots;
