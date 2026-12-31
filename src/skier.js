import { snowboard, wingsuit } from "./sports.js";
import { fallPose } from "./fall.js";
import * as T from "three";
import {
  part,
  cut,
  black,
  trim,
  steel,
  white,
  weatherproof,
} from "./tailor.js";
import { helmet, jacket, ski, boot, pole } from "./kit.js";
import { makeMotion, skeleton } from "./motion.js";
import { risePose } from "./rise.js";

export const skiers = [
  {
    name: "Luca",
    kit: "Vermilion",
    coat: "#ff4016",
    yoke: "#e13311",
    pants: "#202735",
    helmet: "#172338",
    pack: "#242936",
    panels: "#111c29",
    accent: "#ff602c",
    lens: "#ff4c04",
    build: 1,
    scale: 1,
    phase: 0,
  },
  {
    name: "Nora",
    kit: "Glacier",
    coat: "#10bec1",
    yoke: "#e8ffff",
    pants: "#21354f",
    helmet: "#f5fcff",
    pack: "#175267",
    panels: "#136880",
    accent: "#70ffed",
    lens: "#0ad7ee",
    build: 0.91,
    scale: 0.94,
    phase: 1.55,
  },
  {
    name: "Felix",
    kit: "Solar",
    coat: "#ffc32e",
    yoke: "#183943",
    pants: "#23464c",
    helmet: "#0f2631",
    pack: "#243139",
    panels: "#102733",
    accent: "#ffbf17",
    lens: "#ffb117",
    build: 1.075,
    scale: 1.035,
    phase: 2.72,
  },
  {
    name: "Mia",
    kit: "Wildberry",
    coat: "#ec305c",
    yoke: "#490e45",
    pants: "#372348",
    helmet: "#e4e6f4",
    pack: "#271931",
    panels: "#391b3b",
    accent: "#ff86b4",
    lens: "#f92383",
    build: 0.946,
    scale: 0.966,
    phase: 4.1,
  },
];

const up = new T.Vector3(0, 1, 0);
function segment(mesh) {
  const axis = new T.Vector3();
  return (a, b) => {
    mesh.position.copy(a);
    mesh.quaternion.setFromUnitVectors(up, axis.subVectors(b, a).normalize());
  };
}

function limbs(parent, style, s) {
  const { coat, yoke, panels, accent, pants } = style;
  const foot = boot(parent, style, s);
  const board = ski(parent, style, s);
  const stick = pole(parent, style, s);
  const grip = segment(stick);
  const clothing = (name, draw) => part(parent, name, draw, "cloth", s);
  let glove;
  const thigh = segment(
    clothing("Thigh", ({ loft, box, cord }) => {
      loft(
        (t, a) =>
          t < 0.32 + 0.07 * Math.cos(a) && Math.cos(a) > 0.12 ? panels : pants,
        cut([
          [-0.055, 0.052, 0.061],
          [-0.016, 0.087, 0.091],
          [0.066, 0.093, 0.091],
          [0.278, 0.113, 0.119],
          [0.402, 0.114, 0.127],
          [0.464, 0.096, 0.117],
        ]),
        { wrinkle: 0.056, seed: s },
      );
      box(panels, [s * 0.102, 0.249, 0.003], [0.034, 0.179, 0.146], 0.013);
      box(
        pants,
        [s * 0.119, 0.267, 0.003],
        [0.009, 0.057, 0.143],
        0.004,
        [0.09, 0, 0],
      );
      cord(
        black,
        [
          [s * 0.113, 0.308, -0.075],
          [s * 0.12, 0.304, 0],
          [s * 0.114, 0.298, 0.069],
        ],
        0.005,
      );
      box(accent, [s * 0.125, 0.292, 0.05], [0.006, 0.037, 0.01], 0);
      box(trim, [s * 0.116, 0.215, 0.014], [0.004, 0.009, 0.071]);
    }),
  );
  const shin = segment(
    clothing("Gaiter", ({ loft, cord, oval }) => {
      // The cuff pivots about the ankle inside the shell and overlaps
      // the trouser hem even when the sole is pitched up a steep slope.
      loft(black, [
        [-0.018, 0.057, 0.063],
        [0.028, 0.066, 0.074],
        [0.064, 0.07, 0.08],
        [0.112, 0.07, 0.079],
      ]);
      loft(accent, [
        [0.054, 0.071, 0.081],
        [0.067, 0.072, 0.082],
      ]);
      loft(
        (t, a) =>
          t < 0.12 || (Math.cos(a) < -0.58 && t < 0.44) ? black : pants,
        cut([
          [0.073, 0.077, 0.087],
          [0.094, 0.078, 0.089],
          [0.128, 0.094, 0.098],
          [0.156, 0.085, 0.094],
          [0.216, 0.094, 0.1],
          [0.32, 0.083, 0.086],
          [0.424, 0.093, 0.093],
          [0.473, 0.069, 0.083],
        ]),
        { wrinkle: 0.061, seed: 4 * s },
      );
      oval(pants, [0, 0.427, 0], [0.093, 0.097, 0.097]);
      loft(trim, [
        [0.082, 0.079, 0.09],
        [0.09, 0.08, 0.091],
      ]);
      cord(
        trim,
        [
          [s * 0.083, 0.109, 0],
          [s * 0.096, 0.205, 0],
          [s * 0.084, 0.31, -0.033],
        ],
        0.004,
      );
    }),
  );
  const upper = segment(
    clothing("Upper sleeve", ({ loft, box, oval, cord }) => {
      loft(
        (t, a) => (t > 0.68 + 0.1 * Math.cos(a) ? yoke : coat),
        cut([
          [-0.037, 0.057, 0.058],
          [0.059, 0.078, 0.079],
          [0.153, 0.076, 0.073],
          [0.288, 0.085, 0.088],
          [0.344, 0.081, 0.082],
          [0.381, 0.046, 0.048],
          [0.39, 0.018, 0.019],
        ]),
        { wrinkle: 0.06, seed: s * 3 },
      );
      oval(coat, [0, 0.018, 0], [0.075, 0.082, 0.078]);
      cord(
        panels,
        [
          [0, 0.211, 0.078],
          [s * 0.06, 0.232, 0.057],
          [s * 0.084, 0.254, 0],
          [s * 0.059, 0.284, -0.064],
          [0, 0.296, -0.09],
        ],
        0.0035,
      );
      cord(
        white,
        [
          [s * 0.057, 0.24, 0.061],
          [s * 0.079, 0.257, 0.034],
          [s * 0.086, 0.266, 0.002],
        ],
        0.003,
      );
      box(panels, [s * 0.073, 0.171, 0], [0.019, 0.084, 0.076], 0.009);
      box(white, [s * 0.084, 0.174, 0], [0.004, 0.012, 0.047]);
      box(white, [s * 0.084, 0.174, 0], [0.004, 0.047, 0.012]);
    }),
  );
  const fore = segment(
    clothing("Lower sleeve", ({ loft, box, cord }) => {
      loft(
        (t, a) =>
          t < 0.135
            ? black
            : t < 0.19
              ? accent
              : Math.cos(a) < -0.72
                ? panels
                : coat,
        cut([
          [0.028, 0.051, 0.056],
          [0.081, 0.063, 0.064],
          [0.16, 0.071, 0.074],
          [0.284, 0.073, 0.08],
          [0.341, 0.069, 0.072],
          [0.379, 0.04, 0.05],
        ]),
        { wrinkle: 0.06, seed: 8 * s },
      );
      box(trim, [s * 0.057, 0.062, 0], [0.015, 0.026, 0.067]);
      cord(
        panels,
        [
          [s * 0.056, 0.111, -0.023],
          [s * 0.07, 0.173, -0.021],
          [s * 0.073, 0.254, -0.012],
        ],
        0.004,
      );
      box(accent, [s * 0.074, 0.231, -0.016], [0.006, 0.037, 0.01], 0);
    }),
  );
  return (state, r, rack) => {
    const { wrist, tip, elbow, shoulder, hip, knee, ankle } = state;
    foot.position.copy(state.foot);
    foot.quaternion.copy(state.orient);
    const carry = r.travel === "boots";
    const bare =
      r.sport === "wing" || r.sport === "board" || !!r.dropped || !!r.shovel;
    board.visible =
      r.sport === "ski" &&
      (!carry || r.carry) &&
      !r.dropped?.some((item) => item.id === (s < 0 ? 0 : 1));
    if (carry) {
      if (board.parent !== rack) rack.add(board);
      // Local ski length along world X, topsheet and bindings facing rearward.
      board.position.set(0.126, s * 0.066, 0);
      board.quaternion.set(0.5, 0.5, 0.5, 0.5);
    } else {
      if (board.parent !== parent) parent.add(board);
      board.position.copy(state.board ?? state.foot);
      board.quaternion.copy(state.boardRotation ?? state.orient);
    }
    stick.visible = !bare;
    if (bare) {
      glove ??= part(
        parent,
        "Glove",
        ({ oval, loft }) => {
          oval(black, [0, -0.018, 0], [0.043, 0.082, 0.055]);
          oval(trim, [s * 0.022, -0.021, 0], [0.025, 0.063, 0.054]);
          oval(
            black,
            [-s * 0.031, -0.023, -0.036],
            [0.024, 0.049, 0.028],
            [0.35, 0, -s * 0.32],
          );
          loft(style.accent, [
            [0.022, 0.048, 0.056],
            [0.036, 0.05, 0.057],
          ]);
        },
        "rubber",
        s,
      );
      glove.position.copy(wrist);
    } else grip(wrist, tip);
    if (glove) glove.visible = bare;
    fore(wrist, elbow);
    upper(elbow, shoulder);
    thigh(knee, hip);
    shin(ankle, knee);
  };
}

export function createSkier(style, nodes, player = true) {
  const root = new T.Group();
  root.name = style.name;
  root.scale.setScalar(style.scale);
  const coat = jacket(root, style);
  const head = helmet(coat, style, nodes);
  head.position.set(0, 0.543, -0.012);
  const pelvis = part(root, "Pelvis", ({ oval }) =>
    oval(style.pants, [0, 0, 0.026], [0.193, 0.123, 0.14]),
  );
  const legs = [-1, 1].map((s) => limbs(root, style, s));
  const coating = player && weatherproof(root, nodes);
  const rack = new T.Group();
  rack.name = "Lumbar ski carrier";
  root.add(rack);
  let straps, deck, suit, shovel;
  function flightGear() {
    return (suit ??= wingsuit(root, style));
  }
  const smooth = makeMotion();
  function pose(r, controls, dt, support, recorded) {
    if (coating) coating.value = r.clothingSnow ?? 0;
    const state = recorded ?? smooth(r, controls, dt);
    const joints = r.fall
      ? fallPose(r.fall, style.scale)
      : r.rising
        ? risePose(style, r, state, support)
        : skeleton(style, r, state, support);
    coat.position.copy(joints.hips);
    coat.quaternion.copy(joints.spine);
    pelvis.position.copy(joints.hips);
    if (joints.pelvis) pelvis.quaternion.copy(joints.pelvis);
    else pelvis.quaternion.identity();
    head.quaternion.copy(joints.head);
    rack.visible = r.travel === "boots" && !!r.carry;
    if (rack.visible) {
      rack.position.copy(joints.hips);
      rack.position.y += 0.082;
      rack.position.z += 0.34;
      rack.rotation.y = 0.55 * coat.rotation.y;
      if (!straps)
        straps = part(rack, "Carrier straps", ({ box }) => {
          box(black, [0, 0, -0.041], [0.64, 0.13, 0.06], 0.018);
          for (const x of [-0.26, 0.26]) {
            box(black, [x, 0, 0.005], [0.048, 0.275, 0.065], 0.009);
            box(style.accent, [x, 0.025, 0.041], [0.053, 0.052, 0.013]);
            box(steel, [x, 0.027, 0.05], [0.031, 0.016, 0.006]);
          }
        });
    }
    if (r.sport === "board") {
      deck ??= snowboard(root, style);
      const carried = r.travel === "boots";
      const group = carried ? rack : root;
      if (deck.parent !== group) group.add(deck);
      if (carried) {
        deck.position.set(0.06, 0, 0);
        deck.quaternion.set(0.5, 0.5, 0.5, 0.5);
      } else {
        deck.position.copy(joints.board);
        deck.quaternion.copy(joints.boardRotation);
      }
    }
    if (deck)
      deck.visible = r.sport === "board" && (r.travel !== "boots" || r.carry);
    if (r.sport === "wing") {
      flightGear().update(joints, r);
    }
    if (suit) suit.group.visible = r.sport === "wing";
    for (let i = 0; i < 2; i++) legs[i](joints.sides[i], r, rack);
    if (r.shovel) {
      shovel ??= part(root, "Rescue shovel", ({ box }) => {
        box(black, [0, 0, 0], [0.18, 0.038, 0.038]);
        box(steel, [0, -0.4, 0], [0.037, 0.8, 0.037]);
        box("#ff620f", [0, -0.85, 0], [0.29, 0.31, 0.04]);
        for (const s of [-1, 1])
          box("#fe4b00", [s * 0.14, -0.85, 0.025], [0.018, 0.3, 0.07]);
      });
      const [lower, upper] = joints.sides;
      shovel.position.copy(upper.wrist);
      shovel.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        upper.wrist.clone().sub(lower.wrist).normalize(),
      );
    }
    if (shovel) shovel.visible = !!r.shovel;
    return state;
  }
  return { root, pose, flightGear };
}
