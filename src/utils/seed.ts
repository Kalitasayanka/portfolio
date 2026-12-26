// One landscape per page load. Independent streams keep the same features
// when cards are filtered, the layout changes or the scroll direction reverses.
const seed = Math.floor(Math.random() * 4294967296);

export function randomStream(layer: number) {
  let state = seed ^ Math.imul(layer, 0x9e3779b9);
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export const phase = randomStream(1)() * Math.PI * 2;
