# 🧊 Imagine3D

**Describe your imagination. Create it in 3D. Then edit it your way.**
Free, open source, no account, no install — it runs in your browser.

🌐 **Website:** https://ammarhadsan983-prog.github.io/imagine-3d/

Type what you imagine, for example:

- *a gear system*
- *an electric motor*
- *a wind turbine at sunset*
- *a robot arm*
- *a circuit board*
- *solar panels*
- *a red castle at night with trees*
- *a rocket in space*
- *a cosy house with trees at sunset*
- *a robot in a garden*
- *a lighthouse on an island*

Imagine3D builds your idea as a detailed, realistic 3D scene — textured stone, wood, brick, roof tiles
and foliage, real lighting, soft shadows, gradient skies, clouds, stars
and nature — in about a second.
Then it's yours to edit.

## What you can do

- ⚙️ **Design mechanical & electrical ideas** — meshing gear systems that
  turn, finned electric motors with copper windings, circuit boards with
  chips, capacitors and glowing LEDs, solar panels, spinning wind turbines
  and robot arms, in brushed metal, copper and PCB green.
- ✨ **Create from words** — houses, castles, cars, rockets, robots, trees,
  mountains, cities, bridges, boats, planes, lighthouses, windmills,
  pyramids, flowers, snowmen, islands and more. Mention a colour, a size
  ("big", "tiny") and a mood (night, sunset, space, snow, desert) and it
  listens. Ideas it doesn't recognise become a colourful sculpture you can
  still edit.
- ✏️ **Edit everything** — tap any object to move it, resize it, turn it,
  change its colour, duplicate it or delete it.
- ➕ **Add more** — gear systems, motors, circuit boards, solar panels,
  turbines, robot arms, houses, trees, cars, robots, shapes and more, one tap each.
- 🌅 **Change the scene** — day, sunset, night, space, snow or desert.
- 💾 **Save your design** — download a picture (PNG), a real 3D file (.glb)
  for 3D viewers and game engines, or a design file you can reopen here and
  keep editing.
- 🎥 **Studio controls** — drag to orbit, pinch/scroll to zoom, auto-turn,
  full screen, and smooth pop-in animations when your design is created.

## About

Imagine3D is made for students, creators and anyone who wants to see their
imagination in 3D without installing heavy software or paying for a
subscription. Your ideas never leave your device: there is no account, no
upload and no tracking — everything happens in your browser.

## Run it yourself

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Rendering uses [Three.js](https://threejs.org/) (included in `lib/`, so
there is no CDN to wait for), with cached materials/geometries and instanced
nature details, so scenes stay smooth even on a phone.

## Development

```bash
node test.js   # prompt-planner tests
```

`generator.js` turns a written idea into a scene plan (pure functions);
`app.js` builds, renders and edits that scene in WebGL.

## License

[MIT](LICENSE) — free to use, copy and modify, including commercially.

Made by [Ammar Hassan](https://github.com/ammarhadsan983-prog). If it helped
you create something, a ⭐ star helps other people find it.

Also check out [QuickTools](https://ammarhadsan983-prog.github.io/quicktools/).
