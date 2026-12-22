/** The little bit of WebGL2 that the three-dimensional labs share: matrices, a shader and picking. */
export type Mat = Float32Array;
export type Vec = [number, number, number];

export function multiply(a: Mat, b: Mat): Mat {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}
export function perspective(fov: number, aspect: number, near: number, far: number): Mat {
  const f = 1 / Math.tan((fov * Math.PI) / 360);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export function lookAt(eye: Vec, at: Vec, up: Vec): Mat {
  const z = unit(sub(eye, at));
  const x = unit(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
/** Camera around a point: turn 0 looks at the face, 90 at the left side; tilt 90 looks from above. */
export function orbit(at: Vec, far: number, turn: number, tilt: number): { view: Mat; eye: Vec } {
  const [a, b] = [(turn * Math.PI) / 180, (tilt * Math.PI) / 180];
  const eye: Vec = [at[0] - Math.sin(a) * Math.cos(b) * far, at[1] + Math.cos(a) * Math.cos(b) * far, at[2] + Math.sin(b) * far];
  const up: Vec = [Math.sin(a) * Math.sin(b), -Math.cos(a) * Math.sin(b), Math.cos(b)];
  return { view: lookAt(eye, at, up), eye };
}
/** Where a point lands on the picture, 0 to 1, and how far away it is. */
export function project(m: Mat, p: Vec): [number, number, number] {
  const q = [0, 1, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
  return [(q[0] / q[2] + 1) / 2, (1 - q[1] / q[2]) / 2, q[2]];
}

export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string, attributes: string[]): WebGLProgram {
  const p = gl.createProgram()!;
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${code}`);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
  }
  attributes.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  return p;
}
export function buffer(gl: WebGL2RenderingContext, data: ArrayBufferView<ArrayBuffer>, target: number = gl.ARRAY_BUFFER, use: number = gl.STATIC_DRAW): WebGLBuffer {
  const b = gl.createBuffer()!;
  gl.bindBuffer(target, b);
  gl.bufferData(target, data, use);
  return b;
}
