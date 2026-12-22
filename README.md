# Walet

An early-90s style coupe, ten aftermarket parts, and a page that bolts them on while you scroll. Nine parts come in three models: pick one at each stop, or keep scrolling and the second one goes on. Sliders set the ride height, wheel tilt, rim size, fender width and wing angle. At the end you can change every part, take it off again, and turn the car yourself.

The car, the parts and the brands (KAZE, UZU, KURO, HABA, SEN, ONI, TETSU, KIBA, HANE, RAI) are made up. Everything is drawn in code with Three.js: no models and no image files in the 3D scene.

```sh
pnpm install
pnpm dev       # http://localhost:5173, plus an address for a phone on the same Wi-Fi
pnpm build
```

- Words, model names, and where each slider starts and ends: `src/content.js`
- The logos: `src/logos.js`
- The car and its parts: `src/car.js`
- Ink, hatching and the red: `src/ink.js`
- What happens at which point of the scroll: `src/journey.js` (`PACE` sets how long it takes, `BROWSE` how long each stop waits for a choice)
- Add `?plain` to the address for the version without 3D, which also appears for reduced motion or without WebGL
