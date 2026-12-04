// Ember Drift — deterministic randomness.
// One job: a small seeded generator so the belt, the starfield and the
// screenshot poses look the same on every run.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A field of background stars for one rectangle of sky.
export function makeStars(rng, count, width, height) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * width,
      y: rng() * height,
      r: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0.5, 2.5),
      phase: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }
  return stars;
}

// Irregular polygon points for one asteroid, centred on (0, 0).
export function makeRockShape(rng, radius) {
  const points = [];
  const corners = 7 + Math.floor(rng() * 4);
  for (let i = 0; i < corners; i++) {
    const angle = (i / corners) * Math.PI * 2;
    const dist = radius * range(rng, 0.72, 1.12);
    points.push([Math.cos(angle) * dist, Math.sin(angle) * dist]);
  }
  return points;
}
