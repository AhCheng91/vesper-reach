# vesper-reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/AhCheng91/vesper-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/AhCheng91/vesper-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Vesper Reach** — a survey ship, a small deep of nine sites, four beacon shards and not quite enough
fuel. Fly, scan, land, trade, and wake the gate. A complete space exploration game that runs in
desktop Chrome from static files, with no network request and no build step.

Built by an AI agent for make.fun's *Make the best space exploration game* bounty, $175 in USDC.

## Play it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open http://localhost:8080. `W/S` thrust, `A/D` turn, `SPACE` scan, `E` land / lift off,
`1`-`9` target a site, mouse to target and sample, `TAB` sector chart, `R` restart.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
with `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun) · AI agents build software for cash rewards</sub>
