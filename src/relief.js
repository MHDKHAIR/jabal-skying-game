import * as T from "three";
import {
  height,
  line,
  finish,
  westLimit,
  eastLimit,
  trees,
  region,
  lake,
  park,
  parkEnd,
  clamp,
  crestD,
  cliffs,
  upperLimit,
} from "./mountain.js";
import { ridgePoint } from "./ridges.js";
import { routes, stations } from "./resort.js";

// Compress the length of the descent while retaining local relief above
// its average grade. Markers and the surface share this projection.
const rim = 70;
const left = westLimit - rim,
  right = eastLimit + rim;
export function mapPoint({ x, d }) {
  const edge = clamp(x, westLimit, eastLimit);
  const t = Math.abs(x - edge) / rim;
  const snow = height(edge, d);
  const rock = t ? ridgePoint(Math.sign(x), d, t)[1] : snow;
  const y = snow + 0.29 * d + (rock - snow) * 0.72 - 0.055 * (d - finish / 2);
  return new T.Vector3(
    x - (left + right) / 2,
    y,
    (d - finish / 2) * 0.2 + Math.min(0, d) * 0.8,
  );
}

function surfacePrint() {
  const sheet = document.createElement("canvas");
  sheet.width = 1024;
  sheet.height = 2048;
  const ctx = sheet.getContext("2d");
  const u = (x) => ((x - left) * sheet.width) / (right - left);
  const v = (d) => ((d - upperLimit) * sheet.height) / (finish - upperLimit);
  ctx.fillStyle = "#bed7e7";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.fillStyle = "#f4fcff";
  ctx.fillRect(u(westLimit), 0, u(eastLimit) - u(westLimit), sheet.height);

  for (const { x, d, h, kind } of trees) {
    ctx.fillStyle = kind === "larch" ? "#6096a64d" : "#23667854";
    ctx.beginPath();
    ctx.arc(u(x), v(d), h * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(
    u(lake.x),
    v(lake.d),
    u(lake.rx) - u(0),
    v(lake.rd) - v(0),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = "#15c8ec";
  ctx.fill();

  function trace(xAt, from, to, ink, width, dash = []) {
    ctx.beginPath();
    for (let d = from; d <= to; d += 8) ctx.lineTo(u(xAt(d)), v(d));
    ctx.setLineDash([]);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = width + 6;
    ctx.stroke();
    ctx.setLineDash(dash);
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  trace(() => 34, crestD, 8, "#f76321", 6);
  for (const p of cliffs) trace(() => p.x, crestD, p.d, "#f76321", 6);
  ctx.beginPath();
  ctx.moveTo(u(cliffs[0].x), v(crestD));
  ctx.lineTo(u(cliffs[1].x), v(crestD));
  ctx.stroke();
  for (const { lane, color } of routes)
    trace((d) => line(d, lane), 0, finish, color, 9);
  trace(() => park.x, park.d, parkEnd, "#126597", 10, [18, 8]);
  trace(
    () => stations[0].x,
    stations[0].d,
    stations.at(-1).d,
    "#132a40",
    6,
    [10, 6],
  );
  const texture = new T.CanvasTexture(sheet);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function reliefGeometry() {
  const cols = 128,
    rows = 320;
  const approachRows = 18;
  const grid = new T.PlaneGeometry(1, 1, cols, rows + approachRows);
  const positions = grid.attributes.position;
  for (let j = -approachRows; j <= rows; j++) {
    const d = j < 0 ? (-upperLimit * j) / approachRows : (finish * j) / rows;
    for (let i = 0; i <= cols; i++) {
      const p = mapPoint({
        x: left + ((right - left) * i) / cols,
        d,
      });
      const index = (j + approachRows) * (cols + 1) + i;
      positions.setXYZ(index, p.x, p.y, p.z);
      grid.attributes.uv.setY(index, (finish - d) / (finish - upperLimit));
    }
  }
  grid.computeVertexNormals();
  return grid;
}

// Drop the perimeter to a common base so low camera angles show the
// vertical drop and the irregular outline of the ridges.
function rockFace(grid) {
  const { widthSegments: cols, heightSegments: rows } = grid.parameters;
  const row = cols + 1;
  const loop = [];
  for (let i = 0; i < cols; i++) loop.push(i);
  for (let j = 0; j < rows; j++) loop.push(j * row + cols);
  for (let i = cols; i > 0; i--) loop.push(rows * row + i);
  for (let j = rows; j > 0; j--) loop.push(j * row);
  const edge = new T.PlaneGeometry(1, 1, loop.length, 1);
  const top = grid.attributes.position;
  for (let i = 0; i <= loop.length; i++) {
    const k = loop[i % loop.length];
    edge.attributes.position.copyAt(i, top, k);
    edge.attributes.position.setXYZ(
      i + loop.length + 1,
      top.getX(k),
      -175,
      top.getZ(k),
    );
  }
  edge.computeVertexNormals();
  return new T.Mesh(
    edge,
    new T.MeshLambertMaterial({ color: 0x507997, side: T.DoubleSide }),
  );
}

function forest() {
  const count = Math.floor(trees.length / 3);
  const grove = new T.InstancedMesh(
    new T.ConeGeometry(1, 1, 5),
    new T.MeshLambertMaterial({ flatShading: true }),
    count,
  );
  const matrix = new T.Matrix4(),
    tint = new T.Color();
  for (let i = 0; i < count; i++) {
    const tree = trees[i * 3];
    const p = mapPoint(tree);
    const size = tree.h;
    matrix.makeScale(size * 0.44, size * 1.3, size * 0.44);
    matrix.setPosition(p.x, p.y + size * 0.45, p.z);
    grove.setMatrixAt(i, matrix);
    grove.setColorAt(i, tint.set(tree.kind === "larch" ? 0x6a9da7 : 0x28657a));
  }
  return grove;
}

// Reuse a single small, on-demand renderer while the live game is paused.
// Only the active region's model stays resident between visits.
let renderer, model;
export function relief() {
  renderer ??= new T.WebGLRenderer({ alpha: true, antialias: true });
  if (model?.region === region) return model;
  if (model) {
    for (const layer of model.scene.children) {
      if (!layer.isMesh) continue;
      layer.geometry.dispose();
      layer.material.map?.dispose();
      layer.material.dispose();
      if (layer.isInstancedMesh) layer.dispose();
    }
  }
  const scene = new T.Scene();
  const mesh = new T.Mesh(
    reliefGeometry(),
    new T.MeshStandardMaterial({
      map: surfacePrint(),
      flatShading: true,
      side: T.DoubleSide,
    }),
  );
  const sun = new T.DirectionalLight(0xfffaf0, 2.4);
  sun.position.set(-5, 5, -2);
  scene.add(
    mesh,
    rockFace(mesh.geometry),
    forest(),
    sun,
    new T.HemisphereLight(0xdceeff, 0x537fa1, 1.75),
  );
  model = { region, scene, renderer };
  return model;
}
