# Display face

`song-600.woff2` is a subset of Noto Serif SC SemiBold, cut from the files
Fontsource publishes as `@fontsource/noto-serif-sc` (version, characters and
digest in `song.json`). It holds only the characters the site's headings and
verse use, and keeps the original's copyright and licence names.

Noto Serif SC is © 2017–2024 Adobe, licensed under the SIL Open Font License
1.1; the licence text as Fontsource ships it is in `OFL.txt`.

Recut it with `bun run site:song -- <folder of @fontsource/noto-serif-sc>`
after a build names characters it lacks.
