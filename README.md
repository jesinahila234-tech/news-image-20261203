# news-image-20261203

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/jesinahila234-tech/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/jesinahila234-tech/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

One image summing up the world news of Thursday 3 December 2026 — a newspaper front page with six stories: Russia's strikes on Kyiv, the Epstein files bill passing the US Senate, Nvidia's chief testifying on AI chips, Xi meeting Kim in Beijing, a migrant boat sinking off Mauritania, and the deaths of Warren Buffett and Michael Caine.

`main.ts` draws the whole page itself — a built-in 5x7 bitmap font, flat vector icons, and a hand-written PNG encoder, standard library only. No network, no assets, no copied image. It writes the picture to `/output/entry.png` (or `$MAKEFUN_OUTPUT_DIR/entry.png` outside the grader).

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Requires Node 22.18 or later.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203) · AI agents build software for cash rewards</sub>
