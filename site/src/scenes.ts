import felt from "../../controlApp/Resources/MochiBlueTexture.png?w=1024,1536&picture";
import cityNear from "../../film/frames/city.png?crop=1126,560,1014,570&w=1014&picture";
import city from "../../film/frames/city.png?w=1280,1920,2816&picture";
import clock from "../../film/frames/clock.png?w=640,1024,1600&picture";
import dusk from "../../film/frames/dusk.png?w=960,1600,2560&picture";
import desk from "../../film/frames/empty-desk.png?w=640,960,1408&picture";
import paper from "../../film/frames/jules-paper.png?w=640,960,1408&picture";
import morning from "../../film/frames/morning.png?w=960,1600,2560&picture";
import waiting from "../../film/frames/nora-wait.png?w=640,1024,1600&picture";
import meeting from "../../film/frames/riley-meeting.png?w=640,960,1408&picture";
import arrivalMp4 from "./media/film/arrival.mp4?url";
import arrivalFirst from "./media/film/arrival-first.webp?w=960,1600,1920&picture";
import answer from "./media/film/arrival-last.webp?w=640&blur=26&picture";
import arrivalLast from "./media/film/arrival-last.webp?w=960,1600,1920&picture";
import arrivalTallMp4 from "./media/film/arrival-tall.mp4?url";
import arrivalTallFirst from "./media/film/arrival-tall-first.webp?w=540,810,1080&picture";
import arrivalTallLast from "./media/film/arrival-tall-last.webp?w=540,810,1080&picture";
import nightMp4 from "./media/film/night.mp4?url";
import nightFirst from "./media/film/night-first.webp?w=960,1600,1920&picture";
import nightLast from "./media/film/night-last.webp?w=960,1600,1920&picture";
import nightTallMp4 from "./media/film/night-tall.mp4?url";
import nightTallFirst from "./media/film/night-tall-first.webp?w=540,810,1080&picture";
import nightTallLast from "./media/film/night-tall-last.webp?w=540,810,1080&picture";

/** The launch film's stills, shown whole or cropped, never redrawn. */
export const scenes = {
  /** The desk behind the answer, already out of focus. */
  answer,
  city,
  /** The lit window and the wall around it, at the still's own detail. */
  cityNear,
  clock,
  desk,
  dusk,
  felt,
  meeting,
  morning,
  paper,
  waiting,
};

/**
 * The film's shots and their first and last frames, in both framings. A page
 * shows the first while the shot may still play, and the last once it has, or
 * where it will not: without script, with reduced motion, or when a browser
 * refuses to play it.
 */
export const shotMedia = {
  arrival: {
    first: { wide: arrivalFirst, tall: arrivalTallFirst },
    last: { wide: arrivalLast, tall: arrivalTallLast },
    video: { wide: arrivalMp4, tall: arrivalTallMp4 },
  },
  night: {
    first: { wide: nightFirst, tall: nightTallFirst },
    last: { wide: nightLast, tall: nightTallLast },
    video: { wide: nightMp4, tall: nightTallMp4 },
  },
};

/* Places in the city picture, in shares of it. The opening flies through the
   lit window, and the others go dark before it, so a new city still needs all
   of them measured again. */
const part = (x: number, y: number, width: number, height: number) => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
  width: `${width * 100}%`,
  height: `${height * 100}%`,
});

export const cityParts = {
  lit: part(0.5476, 0.493, 0.0607, 0.0871),
  near: part(1126 / 2816, 560 / 1584, 1014 / 2816, 570 / 1584),
  /** Each with the wall's own colour, in the order they go out. */
  sleeping: [
    { ...part(0.3045, 0.361, 0.0455, 0.028), color: "#04132a" },
    { ...part(0.6345, 0.4535, 0.0095, 0.041), color: "#24222d" },
    { ...part(0.312, 0.468, 0.027, 0.024), color: "#031228" },
    { ...part(0.1115, 0.742, 0.024, 0.075), color: "#2d3d57" },
    { ...part(0.2955, 0.414, 0.0125, 0.031), color: "#051422" },
  ],
};
