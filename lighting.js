import { clamp, crosses, rectDistanceSq } from './math.js?v=0.7.0';

// Bake occlusion once. A tile index bounds the number of visibility queries.
// Channels of the floor atlas: diffuse light, ceiling bounce, contact factor, cool light fraction.
export function bake(level) {
  const {
    walls,
    lights,
    bounds: [x0, z0, x1, z1],
  } = level;
  const density = 5,
    width = (x1 - x0) * density,
    height = (z1 - z0) * density;
  const pixels = new Uint8Array(width * height * 4);
  // A second, single-channel atlas records luminous rectangles for
  // rough planar highlights. Sampling a mip level softens the reflection.
  const emission = new Uint8Array(width * height);
  for (const l of lights) {
    const cx = (l.x - x0) * density,
      cz = (l.z - z0) * density;
    const rx = density * 0.56,
      rz = density * 0.56;
    for (let j = Math.floor(cz - rz); j < cz + rz; j++)
      for (let i = Math.floor(cx - rx); i < cx + rx; i++) {
        const edge = Math.min(1, rx + 0.5 - Math.abs(i + 0.5 - cx), rz + 0.5 - Math.abs(j + 0.5 - cz));
        emission[j * width + i] = clamp(l.p * 245 * edge, 0, 255);
      }
  }
  const chunks = new Map();
  function nearby(x, z) {
    const a = Math.floor(x / 4),
      b = Math.floor(z / 4),
      key = a + b * 100;
    let c = chunks.get(key);
    if (!c) {
      const u = a * 4 + 2,
        v = b * 4 + 2;
      c = {
        props: (level.obstacles ?? []).filter((w) => !w.h && rectDistanceSq(u, v, w) < 21),
        blocks: walls.filter((w) => rectDistanceSq(u, v, w) < 144),
        lamps: lights.filter((l) => (l.x - u) ** 2 + (l.z - v) ** 2 < 136),
      };
      chunks.set(key, c);
    }
    return c;
  }
  function probe(x, z, nx = 0, nz = 0, owner = null) {
    const { blocks, lamps, props } = nearby(x, z);
    let r = 9,
      indirect = 0,
      ground = 0,
      reflected = 0,
      cold = 0,
      energy = 0;
    const visible = [];
    for (const w of blocks) {
      if (w === owner) continue;
      r = Math.min(r, rectDistanceSq(x, z, w));
    }
    for (const l of lamps) {
      const dx = l.x - x,
        dz = l.z - z,
        d = dx * dx + dz * dz;
      if (d > 72 || l.p === 0) continue;
      const fall = 1 - d / 72;
      let p = l.p * fall * fall;
      const dot = dx * nx + dz * nz;
      // Three taps along a tube approximate a soft penumbra. Skip the
      // second pair for surfaces with no potential intervening partition.
      const hidden = (x2, z2) => blocks.some((w) => w !== owner && crosses(x, z, x2, z2, w));
      if (dot < 0) {
        indirect += p * 0.015;
        continue;
      }
      const occluded = hidden(l.x, l.z);
      let amount = occluded ? 0 : 1;
      if (
        owner &&
        d > 1.3 &&
        (occluded || blocks.some((w) => w !== owner && crosses(x, z, l.x, l.z, w, 0.47)))
      ) {
        const ox = l.axis ? 0.46 : 0,
          oz = l.axis ? 0 : 0.46;
        amount = 0.4 * amount + 0.3 * (+!hidden(l.x + ox, l.z + oz) + +!hidden(l.x - ox, l.z - oz));
      }
      indirect += p * (0.013 + 0.075 * amount);
      if (!amount) continue;
      p *= amount;
      const flux = p / (1 + d * 0.16);
      energy += flux;
      cold += flux * l.cool;
      ground += (p * 5.1) / (5.1 + d + Math.max(0, l.h - 2.86) * 1.5);
      reflected += p * (0.5 / (1 + d * 0.3) + 0.52 / (1 + d * 3));
      if (owner) visible.push({ d, p, dot, height: l.h });
    }
    const ao = Math.sqrt(r);
    const contact = 1 - 0.44 * Math.exp(-ao * 7.8) - 0.19 * Math.exp(-ao * 1.75);
    const dark = x >= 12 && x <= 34.8 && z > 21.6 && z < 40.85;
    let furnishing = 1;
    if (!owner) {
      for (const item of props) {
        const d = rectDistanceSq(x, z, item);
        if (d < 1.6)
          furnishing = Math.min(
            furnishing,
            1 - (item.shadow ?? 0.56) * Math.exp(-Math.sqrt(d) * (item.id ? 4.12 : 5.8))
          );
      }
    }
    // Let dead banks fall almost black. The indirect term still
    // washes the threshold with light from the adjoining bay.
    const fill= Math.min(1,ground*2.85);
    const ambient = (dark ? 0.013 : .013 + .144*fill) + indirect + Math.min(0.084, ground * 0.18);
    return {
      floor: furnishing * (ambient + ground * 0.83) * (0.65 + 0.35 * contact),
      ceiling: (ambient + reflected * 0.87) * (0.78 + 0.22 * contact),
      contact,
      cool: cold / (0.065 + energy),
      wall(y) {
        let v = ambient * 1.08 + ground * 0.25;
        const top = (owner?.h ?? level.height) - y;
        for (const l of visible) {
          const h = Math.max(0, l.height - y);
          const s = l.d + h * h;
          v += (l.p * (l.dot + 0.11) * (1.08 + h * 0.52)) / (1 + s * 0.44) / Math.sqrt(0.45 + s);
        }
        // Floor bounce and reduced light at the top and bottom trim.
        return v * contact * (1 - 0.38 * Math.exp(-y * 6) - 0.27 * Math.exp(-top * 12));
      },
    };
  }
  for (const room of level.rooms) {
    for (let j = Math.floor((room.z0 - z0) * density); j < Math.ceil((room.z1 - z0) * density); j++)
      for (let i = Math.floor((room.x0 - x0) * density); i < Math.ceil((room.x1 - x0) * density); i++) {
        const p = probe(x0 + (i + 0.5) / density, z0 + (j + 0.5) / density),
          k = (j * width + i) * 4;
        pixels[k] = clamp(p.floor * 154, 0, 255);
        pixels[k + 1] = clamp(p.ceiling * 177, 0, 255);
        pixels[k + 2] = p.contact * 255;
        pixels[k + 3] = p.cool * 255;
      }
  }
  return { pixels, emission, width, height, probe, extent: [x0, z0, x1 - x0, z1 - z0] };
}
