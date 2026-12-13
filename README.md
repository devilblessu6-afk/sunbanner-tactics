# sunbanner-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/devilblessu6-afk/sunbanner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/devilblessu6-afk/sunbanner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Sunbanner Tactics** is a bright, complete turn-based tactics game: four heroes
(Bram the Knight, Wren the Archer, Solene the Mage, Pell the Cleric) defend a
golden Sun Banner across three hand-made maps against goblins, dire wolves,
orc brutes, shamans and an Ogre Chief.

- **Readable grid tactics** — blue move tiles, red attack range, a live damage
  forecast (damage, hit %, counterattack, KO warning) before you commit.
- **Terrain that changes the plan** — pine forest gives cover so shots miss,
  sunny hills extend bow/magic range, villages soak damage, rivers force you
  over stone bridges.
- **Skills that combine** — Knight's Shield Wall guards adjacent allies,
  Archer Volley and Mage Fireball splash a tile and its neighbours, Cleric
  Mend keeps the line alive; enemies counterattack and hunt your healer.
- **A real campaign** — three maps, heroes rest between them, score and turn
  count, win/lose banners, undo-move, keyboard play (arrows, Enter, Tab, E),
  synthesised WebAudio sound, and an enemy AI that picks its best attack tile.
- **No build, no network, no assets** — plain ES modules under `game/src/`
  (`config.js` data, `engine.js` rules, `render.js` canvas art, `audio.js`
  sound, `main.js` input/UI). Every sprite is drawn in code.

## Run it

```sh
# Play: open game/index.html in a desktop browser, or serve it:
python3 -m http.server 8080 --directory game
# Hand-in dossier (what make.fun's grader runs):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
