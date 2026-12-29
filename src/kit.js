import * as T from "three";
import { part, cut, black, trim, steel, white } from "./tailor.js";

// Curved double lens with a mirrored, view-dependent skyline. A custom surface
// keeps the bridge clear of the skier's nose and wraps the sides toward the ears.
function lens(parent, style, nodes) {
  const grid = new T.PlaneGeometry(1, 1, 32, 8);
  const { position, uv } = grid.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i) * 2 - 1,
      v = uv.getY(i) * 2 - 1;
    const a = 1.27 * u * (1 - 0.055 * v ** 4);
    const nose = 0.027 * Math.exp(-62 * u * u) * Math.max(0, -v);
    position.setXYZ(
      i,
      -0.123 * Math.sin(a),
      0.149 + v * 0.046 * (1 - 0.25 * u ** 4) + nose,
      -0.02 - (0.151 - 0.009 * v * v) * Math.cos(a),
    );
  }
  grid.computeVertexNormals();
  const mat =
    nodes?.lens(style.lens) ??
    new T.ShaderMaterial({
      uniforms: { tone: { value: new T.Color(style.lens) } },
      vertexShader: `
      varying vec3 eye; varying vec3 norm; varying vec2 coord;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;norm=normalMatrix*normal;coord=uv;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform vec3 tone;
      varying vec3 eye;varying vec3 norm;varying vec2 coord;
      void main(){
        vec3 n=normalize(norm),ray=reflect(-normalize(eye),n);
        float a=atan(ray.x,ray.z);
        float peaks=.09*sin(a*7.)+.05*cos(a*15.)+.03*sin(a*28.)+.017*sin(a*70.);
        float h=ray.y+.04-peaks;
        vec3 sky=mix(tone*2.+.13,tone*.19,smoothstep(0.,.65,h));
        vec3 valley=mix(tone*.09,tone*.94+.04,smoothstep(0.,.39,-h));
        vec3 rgb=mix(valley,sky,smoothstep(-.012,.025,h));
        rgb+=.47*pow(max(0.,dot(ray,normalize(vec3(-.6,.38,.9)))),70.);
        float rim=min(min(coord.x,1.-coord.x),min(coord.y,1.-coord.y));
        gl_FragColor=vec4(mix(vec3(.012),rgb,smoothstep(.03,.065,rim)),1.);
        #include <colorspace_fragment>
      }`,
    });
  const glass = new T.Mesh(grid, mat);
  glass.name = "Mirrored snow lens";
  parent.add(glass);
}

export function helmet(parent, style, nodes) {
  const head = new T.Group();
  head.name = "Head";
  parent.add(head);
  part(head, "Balaclava", ({ loft, cord, oval }) => {
    loft(
      black,
      cut([
        [-0.06, 0.08, 0.08],
        [0.02, 0.08, 0.09],
        [0.06, 0.087, 0.113, -0.013],
        [0.12, 0.098, 0.118, -0.009],
        [0.22, 0.095, 0.113],
      ]),
      { wrinkle: 0.024 },
    );
    oval("#212835", [0, 0.092, -0.114], [0.049, 0.057, 0.032]);
    for (const s of [-1, 1]) {
      cord(
        trim,
        [
          [s * 0.012, 0.075, -0.145],
          [s * 0.055, 0.064, -0.106],
          [s * 0.095, 0.1, -0.033],
        ],
        0.002,
      );
      oval(black, [s * 0.098, 0.115, 0.008], [0.026, 0.067, 0.053]);
      oval(trim, [s * 0.113, 0.117, 0.012], [0.014, 0.045, 0.04]);
    }
  });
  part(
    head,
    "Helmet",
    ({ loft, box, oval, cord }) => {
      loft(
        style.helmet,
        [
          [0.114, 0.089, 0.059, 0.071],
          [0.144, 0.12, 0.099, 0.042],
          [0.177, 0.128, 0.145, 0.004],
          [0.214, 0.126, 0.14, 0.006],
          [0.245, 0.114, 0.131, 0.009],
          [0.274, 0.082, 0.1, 0.01],
          [0.29, 0.041, 0.061, 0.009],
          [0.294, 0.014, 0.028, 0.007],
        ],
        { segments: 36 },
      );
      oval(style.helmet, [0, 0.207, -0.087], [0.122, 0.016, 0.086]);
      loft(
        black,
        [
          [0.135, 0.121, 0.113, 0.038],
          [0.169, 0.131, 0.121, 0.033],
        ],
        { segments: 32 },
      );
      loft(
        style.accent,
        [
          [0.148, 0.127, 0.119, 0.037],
          [0.156, 0.129, 0.12, 0.036],
        ],
        { segments: 32 },
      );
      box(trim, [0, 0.155, 0.156], [0.043, 0.062, 0.012]);
      box(style.accent, [0, 0.154, 0.164], [0.026, 0.008, 0.003]);
      for (const s of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const x = s * (0.036 + j * 0.021);
          oval(
            black,
            [x, 0.294 - Math.abs(x) * 0.28, -0.022],
            [0.006, 0.005, 0.033],
            [0.09, 0, -s * 0.44],
          );
        }
        cord(
          black,
          [
            [0.094 * s, 0.248, 0.085],
            [0.105 * s, 0.224, 0.091],
            [0.108 * s, 0.205, 0.092],
          ],
          0.006,
        );
        box(black, [s * 0.114, 0.154, -0.056], [0.024, 0.048, 0.045], 0.008, [
          0,
          -s * 0.35,
          0,
        ]);
        box(white, [s * 0.126, 0.154, -0.054], [0.004, 0.012, 0.023]);
      }
    },
    "polish",
  );
  lens(head, style, nodes);
  return head;
}

export function jacket(parent, style) {
  const { coat, accent, build: b, panels, pack } = style;
  const body = new T.Group();
  parent.add(body);
  body.name = "Spine";
  function stormShell({ loft, oval, box, cord }) {
    loft(
      (t, a) => {
        if (t < 0.04) return panels;
        if (t > 0.81 + 0.06 * Math.cos(a * 2)) return style.yoke;
        if (Math.abs(Math.cos(a)) < 0.32 && t > 0.1 && t < 0.69) return panels;
        return coat;
      },
      cut(
        [
          [-0.055, 0.186 * b, 0.144],
          [0.03, 0.19 * b, 0.149],
          [0.18, 0.169 * b, 0.134],
          [0.34, 0.198 * b, 0.147, -0.008],
          [0.438, 0.222 * b, 0.146, -0.004],
          [0.493, 0.229 * b, 0.125],
          [0.54, 0.18 * b, 0.1],
          [0.565, 0.107, 0.092],
        ],
        42,
      ),
      { wrinkle: 0.045, segments: 36, power: 0.85 },
    );
    // Drawcord hem, taped front zip, chest pockets and raised hood.
    cord(
      black,
      [
        [0, -0.045, -0.147],
        [0, 0.057, -0.153],
        [0, 0.18, -0.143],
        [0, 0.34, -0.162],
        [0, 0.443, -0.156],
        [0, 0.57, -0.107],
      ],
      0.007,
    );
    box(steel, [0.006, 0.47, -0.15], [0.012, 0.04, 0.008]);
    loft(
      coat,
      cut([
        [0.478, 0.135, 0.11, 0.036],
        [0.527, 0.155, 0.131, 0.017],
        [0.568, 0.146, 0.133, 0.008],
        [0.591, 0.13, 0.115],
      ]),
      { wrinkle: 0.044 },
    );
    oval(coat, [0, 0.49, 0.136], [0.172 * b, 0.109, 0.089], [0.34, 0, 0]);
    cord(
      panels,
      [
        [-0.138, 0.505, 0.193],
        [0, 0.53, 0.221],
        [0.138, 0.505, 0.193],
      ],
      0.009,
    );
    for (const s of [-1, 1]) {
      const x = s * 0.112 * b;
      // Bound hood edge, raglan seam and side vents follow the shell.
      cord(
        panels,
        [
          [0, 0.583, 0.135],
          [s * 0.09, 0.568, 0.167],
          [s * 0.15, 0.515, 0.166],
          [s * 0.158, 0.474, 0.132],
        ],
        0.004,
      );
      cord(
        panels,
        [
          [s * 0.099, 0.565, -0.065],
          [s * 0.156 * b, 0.505, -0.093],
          [s * 0.193 * b, 0.43, -0.092],
          [s * 0.19 * b, 0.369, -0.059],
        ],
        0.004,
      );
      cord(
        panels,
        [
          [s * 0.174 * b, 0.024, 0.078],
          [s * 0.155 * b, 0.155, 0.068],
          [s * 0.17 * b, 0.281, 0.067],
          [s * 0.197 * b, 0.39, 0.068],
        ],
        0.005,
      );
      box(accent, [s * 0.171 * b, 0.067, 0.078], [0.01, 0.046, 0.011], 0, [
        0,
        0,
        s * 0.17,
      ]);
      cord(
        panels,
        [
          [s * 0.064, 0.069, -0.143],
          [x, 0.14, -0.121],
          [s * 0.142 * b, 0.23, -0.094],
        ],
        0.006,
      );
      box(black, [s * 0.079, 0.093, -0.141], [0.009, 0.041, 0.006], 0.003, [
        0,
        0,
        -s * 0.49,
      ]);
      cord(
        black,
        [
          [s * 0.113 * b, 0.137, 0.171],
          [s * 0.174 * b, 0.126, 0.055],
          [s * 0.153 * b, 0.13, -0.073],
          [x, 0.273, -0.139],
          [x, 0.433, -0.145],
          [s * 0.132 * b, 0.535, -0.063],
          [x, 0.518, 0.102],
        ],
        0.021,
      );
      box(trim, [x, 0.371, -0.16], [0.041, 0.042, 0.013]);
      box(black, [x, 0.371, -0.168], [0.032, 0.015, 0.008]);
      box(accent, [x, 0.332, -0.158], [0.033, 0.013, 0.008]);
    }
    cord(
      black,
      [
        [-0.112, 0.41, -0.154],
        [0, 0.39, -0.159],
        [0.112, 0.41, -0.154],
      ],
      0.009,
    );
    box(trim, [0, 0.39, -0.167], [0.052, 0.027, 0.014]);
    box(accent, [0.012, 0.39, -0.176], [0.014, 0.015, 0.008]);
    box(white, [-0.061, 0.312, -0.157], [0.042, 0.009, 0.006]);
    box(white, [-0.061, 0.312, -0.157], [0.009, 0.042, 0.006]);
  }
  part(body, "Storm shell", stormShell, "cloth", b);
  part(body, "Avalanche pack", ({ loft, box, cord }) => {
    const z = 0.207;
    loft(
      pack,
      cut([
        [0.038, 0.103, 0.057, z],
        [0.084, 0.144, 0.082, z],
        [0.174, 0.149, 0.092, z],
        [0.378, 0.141, 0.095, z],
        [0.438, 0.128, 0.085, z],
        [0.467, 0.103, 0.064, z],
      ]),
      { wrinkle: 0.017, power: 0.72 },
    );
    loft(
      (t, a) => (t < 0.18 || Math.abs(Math.sin(a)) > 0.82 ? panels : pack),
      cut(
        [
          [0.08, 0.086, 0.035, 0.271],
          [0.121, 0.116, 0.048, 0.28],
          [0.191, 0.121, 0.056, 0.28],
          [0.315, 0.115, 0.054, 0.28],
          [0.37, 0.102, 0.041, 0.277],
          [0.409, 0.07, 0.021, 0.273],
        ],
        20,
      ),
      { power: 0.62, wrinkle: 0.025 },
    );
    cord(
      black,
      [
        [-0.052, 0.46, 0.235],
        [-0.044, 0.495, 0.245],
        [0.044, 0.495, 0.245],
        [0.052, 0.46, 0.235],
      ],
      0.009,
    );
    for (const s of [-1, 1]) {
      cord(
        trim,
        [
          [s * 0.112, 0.114, 0.298],
          [s * 0.12, 0.308, 0.304],
          [s * 0.097, 0.396, 0.306],
          [0, 0.407, 0.308],
        ],
        0.006,
      );
      cord(
        black,
        [
          [s * 0.081, 0.119, 0.321],
          [s * 0.087, 0.23, 0.333],
          [s * 0.084, 0.313, 0.33],
          [s * 0.067, 0.365, 0.311],
        ],
        0.009,
      );
      box(steel, [s * 0.086, 0.304, 0.341], [0.026, 0.019, 0.008]);
      box(accent, [s * 0.097, 0.361, 0.324], [0.012, 0.055, 0.011], 0.003, [
        0,
        0,
        0.13 * s,
      ]);
      for (const h of [0.147, 0.297]) {
        box(black, [s * 0.142, h, 0.205], [0.022, 0.028, 0.162]);
        box(trim, [s * 0.152, h, 0.239], [0.013, 0.044, 0.036]);
      }
      for (const h of [0.153, 0.208, 0.263]) {
        cord(
          trim,
          [
            [s * 0.084, h, 0.342],
            [0, h - 0.028, 0.344],
            [-s * 0.084, h - 0.055, 0.342],
          ],
          0.003,
        );
      }
    }
    box(accent, [0, 0.313, 0.337], [0.073, 0.046, 0.006]);
    for (const x of [-0.018, 0, 0.018])
      box(
        black,
        [x, 0.313, 0.342],
        [0.009, 0.027, 0.004],
        0.001,
        [0, 0, -0.36],
      );
    box(steel, [0, 0.079, 0.297], [0.132, 0.012, 0.01]);
  });
  return body;
}

export function ski(parent, style, s) {
  const { accent, panels, coat } = style;
  return part(
    parent,
    "Ski and binding",
    ({ box, loft, cord }) => {
      const shape = [
        [-0.804, 0.03, 0.046],
        [-0.784, 0.055, 0.034],
        [-0.675, 0.057, 0.014],
        [-0.298, 0.048, 0.01],
        [0.006, 0.043, 0.012],
        [0.55, 0.054, 0.01],
        [0.795, 0.061, 0.018],
        [0.946, 0.063, 0.052],
        [1.017, 0.053, 0.088],
        [1.056, 0.026, 0.128],
      ];
      // Rotate the fore-aft loft onto the ski's horizontal running surface.
      loft(
        (t, a) =>
          Math.cos(a) > 0
            ? black
            : t < 0.09 || t > 0.94
              ? coat
              : t < 0.12 || t > 0.87
                ? accent
                : panels,
        shape.map(([l, w, y]) => [l, w, 0.009, y]),
        { angles: [-Math.PI / 2, 0, 0], power: 0.31, segments: 16 },
      );
      for (const side of [-1, 1]) {
        cord(
          steel,
          shape.map(([l, w, y]) => [w * side, y, -l]),
          0.002,
        );
      }
      for (const z of [0.57, -0.66]) {
        box(accent, [0, 0.024, z], [0.066, 0.004, 0.046], 0.002, [0, 0.18, 0]);
        box(
          white,
          [0, 0.024, z + 0.055],
          [0.066, 0.004, 0.011],
          0.002,
          [0, 0.18, 0],
        );
      }
      box(trim, [0, 0.042, -0.023], [0.099, 0.044, 0.455]);
      box(black, [0, 0.086, 0.146], [0.105, 0.106, 0.08], 0.018);
      box(accent, [0, 0.135, 0.152], [0.081, 0.018, 0.047]);
      box(steel, [0, 0.078, -0.207], [0.117, 0.064, 0.08], 0.01);
    },
    "rubber",
  );
}
export function boot(parent, style, s) {
  const { accent, panels } = style;
  return part(
    parent,
    "Ski boot",
    ({ box, loft, cord, oval }) => {
      // Heel to toe, with a narrow waist and a rockered toe above the binding.
      const along = { angles: [-Math.PI / 2, 0, 0], power: 0.55, segments: 16 };
      loft(
        black,
        [
          [-0.106, 0.039, 0.012, 0.082],
          [-0.093, 0.052, 0.017, 0.08],
          [-0.026, 0.054, 0.016, 0.08],
          [0.023, 0.047, 0.011, 0.086],
          [0.098, 0.062, 0.016, 0.08],
          [0.169, 0.059, 0.016, 0.08],
          [0.196, 0.047, 0.014, 0.084],
          [0.207, 0.029, 0.01, 0.088],
        ],
        along,
      );
      for (const z of [-0.17, -0.14, -0.11, -0.08, -0.05, 0.026, 0.056, 0.086])
        for (const side of [-1, 1])
          box(trim, [side * 0.025, 0.062, z], [0.046, 0.012, 0.017], 0, [
            0,
            side * 0.24,
            0,
          ]);
      loft(
        panels,
        [
          [-0.096, 0.036, 0.03, 0.121],
          [-0.074, 0.055, 0.055, 0.139],
          [-0.018, 0.061, 0.07, 0.156],
          [0.057, 0.06, 0.063, 0.148],
          [0.118, 0.062, 0.037, 0.127],
          [0.159, 0.057, 0.03, 0.119],
          [0.186, 0.041, 0.022, 0.112],
          [0.194, 0.024, 0.014, 0.108],
        ],
        along,
      );
      loft(
        black,
        [
          [0.141, 0.062, 0.085],
          [0.204, 0.065, 0.077, -0.009],
          [0.268, 0.069, 0.078, -0.026],
          [0.307, 0.071, 0.077, -0.039],
        ],
        { power: 0.82 },
      );
      // Hinged ankle cuff, heel counter and buckles over the instep.
      loft(
        trim,
        [
          [0.15, 0.063, 0.084],
          [0.188, 0.069, 0.086, -0.004],
          [0.24, 0.07, 0.079, -0.018],
        ],
        { power: 0.8 },
      );
      loft(
        accent,
        [
          [0.213, 0.071, 0.082, -0.011],
          [0.226, 0.071, 0.081, -0.014],
        ],
        { power: 0.8 },
      );
      oval(black, [s * 0.066, 0.172, 0.009], [0.007, 0.021, 0.021]);
      oval(steel, [s * 0.072, 0.172, 0.009], [0.003, 0.011, 0.011]);
      cord(
        accent,
        [
          [0, 0.102, 0.094],
          [0, 0.146, 0.096],
          [0, 0.201, 0.081],
          [0, 0.217, 0.072],
        ],
        0.005,
      );
      for (const [z, y] of [
        [-0.125, 0.163],
        [-0.081, 0.194],
      ]) {
        cord(
          trim,
          [
            [-0.06, 0.128, z],
            [-0.045, y - 0.009, z],
            [0, y + 0.003, z],
            [0.045, y - 0.009, z],
            [0.06, 0.128, z],
          ],
          0.008,
        );
        box(steel, [s * 0.052, 0.147, z], [0.016, 0.013, 0.039], 0.003, [
          0,
          0,
          -s * 0.73,
        ]);
        box(accent, [s * 0.057, 0.151, z], [0.012, 0.008, 0.025], 0, [
          0,
          0,
          -s * 0.73,
        ]);
      }
    },
    "rubber",
    s,
  );
}

export function pole(parent, style, s) {
  return part(
    parent,
    "Pole and glove",
    ({ box, loft, oval, cord }) => {
      // Local Y points down the shaft, measured from the centre of the glove.
      loft(
        trim,
        [
          [0, 0.011, 0.011],
          [0.315, 0.009, 0.009],
          [1.16, 0.005, 0.005],
        ],
        { segments: 10 },
      );
      loft(style.accent, [
        [0.18, 0.011, 0.011],
        [0.32, 0.01, 0.01],
      ]);
      loft(black, [
        [1.093, 0.037, 0.037],
        [1.104, 0.041, 0.041],
        [1.113, 0.011, 0.011],
      ]);
      loft(steel, [
        [1.14, 0.005, 0.005],
        [1.177, 0.003, 0.003],
      ]);
      loft(black, [
        [-0.087, 0.022, 0.022],
        [-0.063, 0.017, 0.017],
        [0.084, 0.017, 0.017],
        [0.095, 0.024, 0.024],
      ]);
      oval(black, [0, 0, 0], [0.056, 0.069, 0.061]);
      oval(trim, [s * 0.031, -0.003, -0.012], [0.031, 0.057, 0.049]);
      oval(black, [-0.036 * s, -0.022, -0.032], [0.034, 0.037, 0.04]);
      box(style.accent, [s * 0.058, -0.003, -0.016], [0.012, 0.049, 0.015]);
      cord(
        black,
        [
          [0, -0.071, 0],
          [s * 0.043, -0.055, 0.066],
          [0, 0.043, 0.08],
          [0, 0.065, 0],
        ],
        0.007,
      );
    },
    "rubber",
    s,
  );
}
