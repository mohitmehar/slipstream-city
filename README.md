# Slipstream City

![Gameplay preview](media/preview.gif)

A 3D endless runner that plays in the browser. You fly a winged courier into the screen through a twilight megacity, shifting between a three by three grid of lanes to slip through energy gates, dodge cargo haulers and strike beams, and collect gold shards.

**Coded and contributed by Mohit Jain, with help from Claude.**

Trailer: [media/slipstream-city-trailer.mp4](media/slipstream-city-trailer.mp4)

The whole game is one file, `index.html`. Open it in a current browser, or host the repo with GitHub Pages.

## How to play

| Action | Buttons | Keys |
|---|---|---|
| Move | Left, Right, Up, Down pads | Arrow keys or WASD |
| Start or restart | Launch / Fly again | Space or Enter |
| Pause | II | P |
| Graphics quality | GFX | G |
| Sound | SND | M |

- Green outlines mark the open cells in each gate. Red chevron panels are solid.
- Gold shards lead to an open cell and build a multiplier up to x5.
- Every 1,000 m opens a new sector with its own colour mood and a small rule twist, followed by a short breather. Each milestone also upgrades your suit: new colours, and flight gear such as halo rings and orbiting drones.
- Surprise events (Shard rush, Hauler convoy, Tailwind, Beam storm, Lockdown, Supply drop) and two power-ups (Shield, Magnet) turn up along the way.
- Three missions are active at a time. Finishing them earns stars and raises your rank. Progress is saved in your browser only.

## Design notes

- The camera never rolls or shakes.
- Frames are capped, the pixel count is capped per quality level, and quality steps down by itself on a slow machine.
- There are no daily streaks, wait timers or random reward spins. Replay value comes from missions, close-pass bonuses and variety.

## Building from source

`src/core.html` holds the game logic, `src/pilot.js` the hero and `src/city.js` the environment. To rebuild `index.html`:

```
cd src
python3 build.py
```

## Checks

Every push and pull request runs the **Checks** workflow: the build is reproduced from `src/`, the script is parsed, the source is scanned for secrets, and a headless browser plays the game for a few seconds. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

- Built with [three.js](https://threejs.org/) r128 (MIT licence), loaded from a CDN.
- Fonts: Oxanium and Share Tech Mono from Google Fonts (SIL Open Font Licence).
- All models, textures and sounds are generated in code.
- Coded and contributed by Mohit Jain, with help from Claude (Anthropic).

## Licence

MIT. See `LICENSE`.
