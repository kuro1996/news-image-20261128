[![news-image-20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/bounty/news-image-20261128)
[![rank](https://make.fun/badge/news-image-20261128/kuro1996/news-image-20261128/rank.svg)](https://make.fun/bounty/news-image-20261128)
[![reward](https://make.fun/badge/news-image-20261128/kuro1996/news-image-20261128/reward.svg)](https://make.fun/bounty/news-image-20261128)

# News Image — 28 November 2026

**Competition:** [news-image-20261128](https://make.fun/bounty/news-image-20261128) — *Sum up 28 November's world news in one image* ($100, 50 places paid).

## The image

An editorial newspaper front page, **"THE WORLD TODAY — Saturday 28 November 2026"**, drawn entirely by `main.ts` from numbers alone: a small software rasteriser, a hand-built 5-by-7 bitmap face, and a tiny PNG writer, all in one file. Node 22 standard library only, no network, no files read in, no outside assets — two runs write byte-identical PNGs.

The page carries 35 stories, all first reported 28 Nov 2026 (Reuters, AP, BBC, USGS, ABC, CNN, NY Post, UKMTO, TimesLIVE, RACER):

- **Lead:** Black Friday — US online sales hit $13.1bn, +11.1% year on year, beating the $12.9bn forecast (Adobe via Reuters).
- **Lead 2:** Los Angeles shaken by a magnitude 5.0 earthquake at 17:30 UTC — 40+ aftershocks, the largest quake since 2014; LAX windows shattered, no major damage.
- **Lead 3:** Taiwan local elections — Chiang Wan-an re-elected Taipei mayor with 53.7%; KMT 11, DPP 10 of 22 cities and counties.
- **More:** Ohio State shuts out Michigan 45-0, Brentford stun Manchester United 4-0 at Old Trafford, Alaves beat Real Madrid 2-1, France protests draw 44,500 nationwide, OpenAI counter-sues Apple, a Kamchatka M6.7 quake, MSF says an Israeli drone strike killed 2 staff at a Gaza clinic, an armed group seizes a cargo ship off Yemen, Russell takes Qatar GP pole in 1:21.695, Netanyahu offers Eisenkot first turn as PM, a Myanmar wedding strike kills 21, Victoria elects Jess Wilson as its first woman premier, and the Trump-backed WLFI token crashes 50% to $0.018 — plus a world map with 12 pins, a UTC timeline, a 9-region bar, and a DATE CHECK box in the footer.

## Date discipline

28 November is the Saturday after Black Friday, so most "big news" circulating in social summaries is actually 27 November — and is deliberately left out. The DATE CHECK panel names what was excluded and why: United Fidelity Bank's failure, the US Air Force Cloud One breach, the UK DWP cyber attack, Zelensky on Trump–Putin, Chelsea 3-2 Forest, the French recession print (all first reported 27 Nov), the Senegal AFCON / CAS ruling (24 Nov), the Burundi Rwasa bar (27 Nov), and the Nigeria boat capsize (20–21 Nov). Two stories are Saturday *reports* of Friday-night events and are framed that way: the MSF Gaza clinic strike (Friday night) and the school strike in Myanmar (Thursday, first reported Saturday).

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024x1024, under 1 MiB). `main.ts` self-checks its layout before drawing (35 stories numbered 1–35, headlines fit their columns, map pins inside the map and at least 18 px apart, counts reconcile to 9 regions / 15 fields / 2 markets) and fails the run instead of shipping a broken page.
