# Ganga Paar

A 3D balancing race across the Ganges. Cross boats, bamboo, elephants and fire without falling in, and beat everyone else to the far bank.

**Play:** https://5panners.github.io/ganges-river/

## Levels

- **Golden hour**: lotus floats, rolling boats, bamboo beams, Holi cannons, elephants and fire barges.
- **Night of spirits**: ghost lotuses, pacing tigers, serpent bridges, giant elephants, lightning stones and four spells to cast, with Shiva, Durga and Ganesha watching over the river.

## Controls

| | Player 1 | Player 2 (split screen) |
|---|---|---|
| Run and balance | W A S D | Arrow keys |
| Jump | Space | Enter |
| Cast a spell | E | / |

With one player, the arrow keys also work. Gamepads and touch are supported.

## Modes

Race the bots, or two players on one screen. Online racing uses claude.ai live rooms, so it is not offered on the GitHub version.

## Development

There is no build step. Serve the folder and open it:

```
python3 -m http.server
```

The game uses [three.js](https://threejs.org), loaded from a CDN. All models, textures and sounds are generated in code.

- `js/main.js`: renderer, players, bots, spells and game flow
- `js/course.js`, `js/night.js`: the two courses
- `js/world.js`: the river banks
- `js/actors.js`, `js/legends.js`: characters, animals, spirits and deities
- `js/fx.js`: sky, water, flames, particles and post-processing
- `js/kit.js`: materials and the mesh builder
- `js/net.js`, `js/audio.js`: online play and sound
