import * as T from "three";
import {
  surface,
  shadeLength,
  shadeWidth,
  park,
  lips,
  cornices,
  cliffs,
} from "./mountain.js";

// Sample the exact two triangles rendered in a cell, including the denser
// park lip grid. The physics surface is smooth between the mesh vertices.
function cell(values, v) {
  let lo = 0,
    hi = values.length - 1;
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1;
    if (values[mid] <= v) lo = mid;
    else hi = mid;
  }
  return lo;
}
export function meshHeight({ xs, ds, position }, x, d) {
  const i = cell(xs, x),
    j = cell(ds, d);
  const u = (x - xs[i]) / (xs[i + 1] - xs[i]);
  const v = (d - ds[j]) / (ds[j + 1] - ds[j]);
  const row = xs.length;
  const k = (ds.length - 1 - j) * row + i;
  // PlaneGeometry connects the lower left and upper right in (x,d).
  return (
    position.getY(k) * (1 - Math.max(u, v)) +
    position.getY(k - row + 1) * Math.min(u, v) +
    position.getY(k + 1) * Math.max(0, u - v) +
    position.getY(k - row) * Math.max(0, v - u)
  );
}

// Each mesh owns its samples and normals. Chunks with the same dimensions
// share the two-triangle pattern, including the denser takeoff rows.
export function snowGrid(xs, ds, indices, previous) {
  const width = xs.length,
    rows = ds.length;
  const key = width + "x" + rows;
  if (!indices.has(key)) {
    const data = new Uint16Array((width - 1) * (rows - 1) * 6);
    let k = 0;
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < width - 1; i++) {
        const a = i + j * width,
          b = a + width;
        data[k++] = a;
        data[k++] = b;
        data[k++] = a + 1;
        data[k++] = b;
        data[k++] = b + 1;
        data[k++] = a + 1;
      }
    }
    indices.set(key, new T.BufferAttribute(data, 1));
  }
  const grid = new T.BufferGeometry();
  grid.setIndex(indices.get(key));
  const position = new T.BufferAttribute(new Float32Array(width * rows * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array(width * rows * 2), 2);
  grid.setAttribute("position", position);
  grid.setAttribute("uv", uv);
  for (let j = 0; j < rows; j++) {
    const d = ds[rows - 1 - j];
    // All detail levels use the same columns. Reuse exact rows, including
    // the extra takeoff samples, and recalculate normals for the new faces.
    const source = previous ? previous.ds.indexOf(d) : -1;
    if (source >= 0) {
      const offset = (previous.ds.length - 1 - source) * width;
      for (const [attr, old] of [
        [position, previous.position],
        [uv, previous.geometry.attributes.uv],
      ]) {
        const size = attr.itemSize;
        attr.array.set(
          old.array.subarray(offset * size, (offset + width) * size),
          j * width * size,
        );
      }
      continue;
    }
    for (let i = 0; i < width; i++) {
      const x = xs[i],
        k = j * width + i;
      position.setXYZ(k, x, surface(x, d), -d);
      uv.setXY(k, (x + 256) / shadeWidth, (d + 64) / shadeLength);
    }
  }
  grid.computeVertexNormals();
  return grid;
}

// Keep every transverse row identical across detail levels, including the
// park edges. Only thin rows along the descent so neighbours never form T-junctions.
const xs = [
  ...new Set([
    // Keep fine samples through the saddle. The broad eastern face and
    // snow behind the western rocks need only half as many columns.
    ...Array.from(
      { length: (shadeWidth * 3) / 8 + 1 },
      (_, i) => (i * 8) / 3 - 256,
    ).filter((x, i) => i % 2 === 0 || (x > -216 && x < 216)),
    park.x - 5,
    park.x + 5,
  ]),
].sort((a, b) => a - b);

function buildStrip(start, stride, indices, previous) {
  const rows = new Set();
  for (let i = 0; i <= 48; i += stride) rows.add(start + (i * 128) / 48);
  function refine(d, from, to) {
    if (d + to <= start || d + from >= start + 128) return;
    for (let row = d + from; row <= d + to; row++)
      if (row > start && row < start + 128) rows.add(row);
  }
  for (const { d } of cornices) refine(d, -16, 6);
  for (const d of lips) refine(d, -14, 5);
  for (const { d } of cliffs) refine(d, -4, 15);
  const ds = [...rows].sort((a, b) => a - b);
  const geometry = snowGrid(xs, ds, indices, previous);
  // Evicting a geometry disposes its GPU attributes. Share only the CPU array.
  geometry.setIndex(new T.BufferAttribute(geometry.index.array, 1));
  return { stride, geometry, xs, ds, position: geometry.attributes.position };
}

export function streamSnow(chunks, material) {
  const indices = new Map();
  function update(d, detail, flying, seek = null) {
    const reach = [280, 370, 430][detail];
    const near = [52, 80, 128][detail];
    for (const slot of chunks) {
      const { start, chunk, strip } = slot;
      const distance = Math.max(0, start - d, d - start - 128);
      // Prefetch downhill, including an extra strip at wingsuit speeds.
      // Keep a small margin on retreat to avoid rebuilding at a threshold.
      // On a teleport or replay jump, build the visible range first.
      // Resume normal prefetch on the next nearby draw, including in flight.
      if (seek && !strip) {
        const behind = seek.forward ? 12 : reach;
        if (start + 128 <= d - behind || start >= d + reach) continue;
      }
      const ahead = start > d && flying ? 128 : 0;
      const keep = strip ? 24 : 0;
      if (distance > reach + 64 + ahead + keep) {
        if (strip && !slot.liveSnow) {
          chunk.remove(slot.snow);
          // WebGPU keeps render objects until the mesh itself is disposed.
          slot.snow.dispose();
          strip.geometry.dispose();
          slot.strip = slot.snow = null;
        }
        continue;
      }
      const stride =
        distance <= near + (strip?.stride === 1 ? 24 : 0)
          ? 1
          : distance <= reach * 0.65 + (strip?.stride <= 2 ? 24 : 0)
            ? 2
            : 4;
      if (strip?.stride === stride) continue;
      slot.strip = buildStrip(start, stride, indices, strip);
      if (strip) {
        slot.snow.geometry = slot.strip.geometry;
        strip.geometry.dispose();
      } else {
        slot.snow = new T.Mesh(slot.strip.geometry, material);
        slot.snow.receiveShadow = true;
        chunk.add(slot.snow);
      }
    }
    return { reach, near };
  }
  function height(x, d) {
    const strip = chunks[Math.floor((d + 64) / 128)]?.strip;
    return strip ? meshHeight(strip, x, d) : surface(x, d);
  }
  return { update, height };
}
