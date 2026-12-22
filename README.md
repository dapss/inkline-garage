# Inkline Garage

A hand-inked JDM coupe that you build by scrolling.

[![Ink drawing of a low white coupe with a black hood, wide fenders and a low rear wing](public/car.webp)](https://inkline-garage.vercel.app)

**[See it live: inkline-garage.vercel.app](https://inkline-garage.vercel.app)**

It starts as a plain stock car. As you scroll, you stop at ten parts, one at a time, and choose what to bolt on. Each one lands in red, then turns white once it belongs to the car. At the end the car is yours to change.

This is a hobby project, made for fun. The car, the parts and the brands are all made up, and nothing here is for sale.

## What you can do

- **Pick your parts.** Nine of the ten come in three models, from nearly factory to bold. Or keep the stock one: scroll on without choosing and nothing changes.
- **Set it up.** Sliders change the ride height, wheel tilt, rim size, fender width and wing angle.
- **Finish the build.** On the last screen you can swap any part, put it back to stock, and drag to turn the car. The left and right arrow keys turn it too.

## The parts

| Part | Brand | Meaning | Slider |
| --- | --- | --- | --- |
| Front bumper | KAZE | wind | |
| Turbo | UZU | whirl | |
| Hood | KURO | black | |
| Wide fenders | HABA | width | Fender width |
| Side skirts | SEN | line | |
| Wheels | ONI | demon | Rim size, 15 to 19 inch |
| Coilovers | TETSU | iron | Up to 120 mm lower, up to 8° of tilt |
| Diffuser | KIBA | fang | |
| Rear wing | HANE | feather | Wing angle, up to 24° |
| Exhaust | RAI | thunder | |

## How it works

- **No 3D model files.** The body, the parts and the logos are all built in code.
- **The ink look** comes from custom shaders: thick outlines, hatching that follows the light, and lines that wobble slightly, as if redrawn by hand.
- **One scroll, one stop.** Each push of the wheel, swipe or arrow key glides to the next part and holds there, so the camera always moves at its own speed. Going back takes the car apart again.
- **Slower devices** get a lower resolution when the page can't keep up.
- **Without 3D**, the same words appear with a picture of the finished car. That happens when WebGL is missing or the visitor prefers reduced motion. Add `?plain` to the address to see it.

Built with [Three.js](https://threejs.org), [GSAP](https://gsap.com) and [Vite](https://vite.dev). The lettering on the page is [Saira](https://fontsource.org/fonts/saira).
