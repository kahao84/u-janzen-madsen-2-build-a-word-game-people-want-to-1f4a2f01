// LETTERFALL — deterministic seeded PRNG (mulberry32) and helpers

export function normalizeSeed(raw, fallback = 7) {
  if (raw === null || raw === undefined || raw === '') {
    return (fallback >>> 0) || 1;
  }
  const parsed = Number(raw);
  if (Number.isFinite(parsed)) {
    return (Math.floor(parsed) >>> 0) || 1;
  }
  // Hash string seeds deterministically (FNV-1a 32-bit)
  let h = 2166136261 >>> 0;
  const text = String(raw);
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextFloat() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seed) {
  const cleanSeed = normalizeSeed(seed);
  const next = mulberry32(cleanSeed);

  return {
    seed: cleanSeed,
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    chance(probability) {
      return next() < probability;
    },
    pick(list) {
      if (!list || list.length === 0) return undefined;
      return list[Math.floor(next() * list.length)];
    },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
      }
      return out;
    },
  };
}
