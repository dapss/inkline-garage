// Everything the page says. The car and the brands are made up.
// Each part comes in three models: [name, one line about it]. Everything stays stock until the visitor picks one.
// A slider says where it runs from and to, and where it starts.
export default {
  title: ['Inkline', 'Garage'],
  description: 'A stock coupe, ten parts to choose and set up, and a page that bolts them on.',
  opening: 'A stock coupe and ten parts. Scroll, pick, bolt on.',
  parts: {
    bumper: { name: ['Front', 'bumper'], brand: 'kaze', means: 'wind', models: [
      ['Lip', 'The factory face, with a neat lip under it.'],
      ['Wide mouth', 'One wide mouth and a short lip. Nothing sticks out.'],
      ['Bladed', 'The same mouth, with its corners cut into blades.'],
    ] },
    turbo: { name: ['Turbo'], brand: 'uzu', means: 'whirl', models: [
      ['Quick', 'A little bigger. Wakes up early.'],
      ['Single', 'As big as fits under the hood. Nobody has to know.'],
      ['Big single', 'Too big for the hood, so it goes through it.'],
    ] },
    hood: { name: ['Hood'], brand: 'kuro', means: 'black', models: [
      ['Smooth', 'Black, and nothing else.'],
      ['Twin vent', 'Two slim cuts to let the heat out.'],
      ['Deep V', 'One deep V, right down the middle.'],
    ] },
    fenders: { name: ['Wide', 'fenders'], brand: 'haba', means: 'width', models: [
      ['Slim', 'A rolled edge and a little more room.'],
      ['Smooth', 'Wider at every corner. No rivets.'],
      ['Flat top', 'A flat top, one slash and four rivets each.'],
    ], sliders: { width: { label: 'Fender width', from: 0, to: 100, step: 5, start: 50 } } },
    skirts: { name: ['Side', 'skirts'], brand: 'sen', means: 'line', models: [
      ['Slim', 'A clean sill. You might miss it.'],
      ['Straight', 'One line from wheel to wheel.'],
      ['Fin', 'One long blade, climbing to a fin.'],
    ] },
    wheels: { name: ['Wheels'], brand: 'oni', means: 'demon', models: [
      ['Five spoke', 'Five straight spokes. Nothing to explain.'],
      ['Twist six', 'Six spokes, twisting down a very deep lip.'],
      ['Disc', 'Nearly flat, with twelve cuts for the brakes.'],
    ], sliders: { rim: { label: 'Rim size', from: 15, to: 19, step: 1, start: 17, unit: ' inch' } } },
    coilovers: { name: ['Coilovers'], brand: 'tetsu', means: 'iron', text: 'Set how low it sits, and how far the wheels lean in.', sliders: {
      height: { label: 'Lowered by', from: 0, to: 120, step: 5, start: 0, unit: ' mm', sign: '−' },
      tilt: { label: 'Wheel tilt', from: 0, to: 8, step: 0.5, start: 0, unit: '°' },
    } },
    diffuser: { name: ['Diffuser'], brand: 'kiba', means: 'fang', models: [
      ['Floor', 'A flat floor that sweeps up at the end.'],
      ['Two fin', 'Two short fins, tucked under the bumper.'],
      ['Four fin', 'Four fins, a hand above the road.'],
    ] },
    wing: { name: ['Rear', 'wing'], brand: 'hane', means: 'feather', models: [
      ['Ducktail', 'A kick at the end of the boot.'],
      ['Low blade', 'One blade, close to the boot.'],
      ['Swan neck', 'A higher blade, hanging from two necks.'],
    ], sliders: { angle: { label: 'Wing angle', from: 0, to: 24, step: 1, start: 6, unit: '°' } } },
    exhaust: { name: ['Exhaust'], brand: 'rai', means: 'thunder', models: [
      ['Single tip', 'One round tip. Polite until you press it.'],
      ['Twin tip', 'Two round tips, side by side.'],
      ['Slant tip', 'One tip, cut at a slant. The neighbours will know.'],
    ] },
  },
  finish: { name: ['Finished'], text: 'The red line is how it left the factory.' },
  build: { name: ['Your', 'build'], text: 'Tap a part to change it. Drag to turn the car.', all: 'All parts' },
  night: ['Lights', 'on'],
  stops: 'Stops',
  stock: 'Stock',
  keep: 'This one is stock. Pick another, or scroll on to keep it.',
  again: 'Back to stock',
};
