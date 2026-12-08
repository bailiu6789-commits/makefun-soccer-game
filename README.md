# FLOODLIGHT CUP — Retro-Modern Stadium Arcade Soccer

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/bailiu6789-commits/makefun-soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/bailiu6789-commits/makefun-soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original, zero-dependency offline desktop-browser 5v5 / 3v3 stadium arcade soccer game built for the [make.fun Best Soccer Game bounty](https://make.fun/c/best-soccer-game-20261207-1600).

## Features
- **Tactical 5v5 & 3v3 Soccer**: Formation-aware AI teammates and opponents, dynamic passing lanes, off-the-ball attacking runs, pressing, stamina management, and diving goalkeepers.
- **3D Ball Physics**: Ball elevation (`z`), rising power/curled shots with Magnus spin, turf bounce, crossbar/post ricochets, and spring-animated rippling goal nets.
- **Stadium Atmosphere**: Floodlit striped emerald pitch, marked penalty/6-yard boxes, animated reacting stadium crowd, broadcast scoreboard & match clock, goal celebration confetti, and synthesized Web Audio stadium acoustics.
- **Keyboard & Mouse Controls**: Move (`WASD`/Arrows or cursor), Pass / Switch (`Space`/`Z`/Left-Click), Charged Rising/Curl Shot (`X`/`Shift`/Right-Click), Sprint / Slide Tackle (`C`).

## Run Locally
```bash
node serve.ts
# Open http://localhost:8080
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
