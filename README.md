# copper-cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Ethan-Zen/copper-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Ethan-Zen/copper-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A top-down five-a-side soccer game for the browser: Copper Kings against River Wanderers under floodlights, ninety minutes on a fixed 1/60 s clock, ten players who pass, press, shoot and tire, a keeper who dives across its goal, and a crowd that gets to its feet when the ball crosses the line. One canvas, ES modules, no library, no network request, no build step.

## Run it

```sh
node tools/serve.mjs   # then open http://localhost:8080
```

WASD or the arrow keys to run, Shift to sprint (it costs stamina), Space to pass to the best-placed teammate, hold the mouse button to load a strike and let go to shoot, E to slide in. Enter starts the match, R plays a rematch. `node tools/shoot.mjs` re-takes `screenshots/` in headless Chrome; `node main.ts` writes the hand-in (`out/game`, `out/screenshots`, `out/dossier.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=rywn2b8e&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
