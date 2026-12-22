/**
 * Draws the model brain in three dimensions. The lab decides how every part looks (solid, glass or hidden,
 * colour, how far it is moved away), and the atlas draws it and tells which part lies under the pointer.
 */
import { buffer, multiply, orbit, perspective, program, project, type Mat, type Vec } from '../gl';
import { loadMeshes, type Mesh3 } from './meshes';
import { rgb, type BrainPicture } from './picture';
import { idOf } from './regions';
import { BOX } from './views';

export interface Look {
  /** 0 hidden, 1 solid, between them glass */
  alpha: number;
  color: string;
  /** Moved away from its place, in mm */
  move?: Vec;
  /** 0 to 1: lights up */
  glow?: number;
  /** Glass is drawn from back to front. A hull around everything else needs a higher number, so that it comes last. */
  layer?: number;
}
/** A straight round tunnel through the brain, drawn as a hole */
export interface Tunnel {
  from: Vec;
  to: Vec;
  radius: number;
}
export interface Hit {
  /** 'cortex' or the name of a part */
  id: string;
  /** Part number, or the region for the cortex */
  code: number;
}

const VERTEX = `
in vec3 a_pos; in vec3 a_nor; in float a_open; in vec4 a_col;
uniform mat4 u_view; uniform mat4 u_eye; uniform vec3 u_move;
out vec3 v_nor; out vec3 v_pos; out float v_open; out vec3 v_col; out float v_x; out vec3 v_at;
void main() {
  v_at = a_pos + u_move;
  vec4 p = u_view * vec4(a_pos + u_move, 1.0);
  v_pos = p.xyz; v_nor = mat3(u_view) * a_nor; v_open = a_open; v_col = a_col.rgb; v_x = a_pos.x;
  gl_Position = u_eye * p;
}`;
const FRAGMENT = `
in vec3 v_nor; in vec3 v_pos; in float v_open; in vec3 v_col; in float v_x; in vec3 v_at;
uniform float u_alpha; uniform float u_glow; uniform float u_cut;
uniform float u_hole; uniform vec3 u_from; uniform vec3 u_way;
out vec4 color;
void main() {
  if (u_cut > 0.5 && v_x < 0.0) discard;
  if (u_hole > 0.0) {
    vec3 q = v_at - u_from;
    float off = length(q - u_way * dot(q, u_way));
    if (off < u_hole) discard;
    if (!gl_FrontFacing && u_alpha > 0.99) { color = vec4(vec3(0.42, 0.13, 0.13) * (0.55 + 0.45 * smoothstep(u_hole + 26.0, u_hole, off)), 1.0); return; }
  }
  vec3 v = normalize(-v_pos);
  if (!gl_FrontFacing && u_cut > 0.5 && u_alpha > 0.99) { color = vec4(mix(v_col, vec3(1.0, 0.95, 0.88), 0.3) * 0.82, 1.0); return; }
  vec3 n = normalize(gl_FrontFacing ? v_nor : -v_nor);
  vec3 l = normalize(vec3(-0.4, 0.6, 0.75));
  float d = max(dot(n, l), 0.0);
  float f = max(dot(n, normalize(vec3(0.8, -0.25, 0.45))), 0.0);
  float edge = 1.0 - abs(dot(n, v));
  float groove = mix(0.3, 1.0, v_open);
  vec3 c = v_col * (0.34 + 0.7 * d + 0.16 * f) * groove;
  c += 0.14 * pow(max(dot(reflect(-l, n), v), 0.0), 22.0) * v_open;
  c = mix(c, vec3(1.0), u_glow * (0.12 + 0.55 * edge * edge));
  float a = u_alpha > 0.99 ? 1.0 : u_alpha * mix(0.3, 1.0, pow(edge, 1.5));
  color = vec4(c, a);
}`;
const PICK_V = `
in vec3 a_pos; in vec3 a_nor; in float a_open; in vec4 a_col;
uniform mat4 u_view; uniform mat4 u_eye; uniform vec3 u_move;
flat out float v_code; out float v_x;
void main() { v_code = a_col.a; v_x = a_pos.x; gl_Position = u_eye * u_view * vec4(a_pos + u_move, 1.0); }`;
const PICK_F = `
flat in float v_code; in float v_x; uniform float u_mesh; uniform float u_cut; out vec4 color;
void main() { if (u_cut > 0.5 && v_x < 0.0) discard; color = vec4(u_mesh, v_code, 0.0, 1.0); }`;
/** The cut through the middle: the painted picture of the midline, standing upright between the halves. */
const CUT_V = `
in vec3 a_pos; in vec2 a_uv; uniform mat4 u_view; uniform mat4 u_eye; out vec2 v_uv;
void main() { v_uv = a_uv; gl_Position = u_eye * u_view * vec4(a_pos, 1.0); }`;
const CUT_F = `
in vec2 v_uv; uniform sampler2D u_image; uniform sampler2D u_codes; uniform float u_pick; out vec4 color;
void main() {
  float code = texture(u_codes, v_uv).r;
  if (u_pick > 0.5) { if (code < 0.25) discard; color = vec4(254.0 / 255.0, code, 0.0, 1.0); return; }
  vec4 c = texture(u_image, v_uv);
  // Look at the four neighbours, so that the edge does not show steps
  vec2 d = 0.7 / vec2(textureSize(u_codes, 0));
  float on = 0.0;
  for (int i = 0; i < 4; i++) on += step(0.25, texture(u_codes, v_uv + d * vec2(i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0)).r) * 0.25;
  if (on * c.a < 0.4) discard;
  color = vec4(c.rgb, 1.0);
}`;
const ATTR = ['a_pos', 'a_nor', 'a_open', 'a_col'];

interface Item {
  mesh: Mesh3;
  vao: WebGLVertexArrayObject;
  color: WebGLBuffer;
  /** Places and directions of the corners, for parts that change their form */
  form: [WebGLBuffer, WebGLBuffer];
  bytes: Uint8Array<ArrayBuffer>;
  key: string;
}

export class BrainAtlas {
  /** Degrees around, and up */
  turn = 90;
  tilt = 0;
  far = 420;
  at: Vec = [0, -18, 2];
  /** Cut away everything on the left of the midline */
  half = false;
  /** Show the painted cut (only while the brain is in one piece) */
  flat = true;
  background = '#0e1320';
  /** A hole through every part, except those of your own with the id 'whole' */
  tunnel: Tunnel | null = null;
  private items: Item[] = [];
  private cut: { pic: BrainPicture; key: string; p: WebGLProgram; vao: WebGLVertexArrayObject; image: WebGLTexture; codes: WebGLTexture } | null = null;
  private gl: WebGL2RenderingContext;
  private main!: WebGLProgram;
  private pickP!: WebGLProgram;
  private u = new Map<string, WebGLUniformLocation | null>();
  private frame: { fbo: WebGLFramebuffer; tex: WebGLTexture; depth: WebGLRenderbuffer; w: number; h: number } | null = null;
  private looks: Look[] = [];
  private cortexKey = '';

  static supported(): boolean {
    try {
      return !!document.createElement('canvas').getContext('webgl2');
    } catch {
      return false;
    }
  }

  private constructor(
    readonly canvas: HTMLCanvasElement,
    readonly meshes: Mesh3[],
  ) {
    const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('No WebGL2');
    this.gl = gl;
    this.setup();
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.u.clear();
      this.frame = null;
      const pic = this.cut?.pic;
      this.cut = null;
      this.setup();
      if (pic) this.setCut(pic, '');
      this.draw(this.looks);
    });
  }
  /** `extra`: parts of your own, drawn after those of the brain. */
  static async load(canvas: HTMLCanvasElement, extra: Mesh3[] = []): Promise<BrainAtlas> {
    return new BrainAtlas(canvas, [...(await loadMeshes()), ...extra]);
  }

  private setup() {
    const { gl } = this;
    this.main = program(gl, VERTEX, FRAGMENT, ATTR);
    this.pickP = program(gl, PICK_V, PICK_F, ATTR);
    this.cortexKey = '';
    this.items = this.meshes.map((mesh) => {
      const n = mesh.pos.length / 3;
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const attr = (i: number, data: Float32Array | Uint8Array, size: number, type: number, norm: boolean) => {
        const b = buffer(gl, data as Float32Array<ArrayBuffer>, gl.ARRAY_BUFFER, i === 3 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, type, norm, 0, 0);
        return b;
      };
      const form: Item['form'] = [attr(0, mesh.pos, 3, gl.FLOAT, false), attr(1, mesh.nor, 3, gl.FLOAT, false)];
      attr(2, mesh.open, 1, gl.FLOAT, false);
      const bytes = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) bytes[i * 4 + 3] = mesh.codes ? mesh.codes[i] : mesh.code;
      const color = attr(3, bytes, 4, gl.UNSIGNED_BYTE, true);
      buffer(gl, mesh.tri as Uint16Array<ArrayBuffer>, gl.ELEMENT_ARRAY_BUFFER);
      gl.bindVertexArray(null);
      return { mesh, vao, color, form, bytes, key: '' };
    });
  }

  /** Show this picture of the midline when the brain is cut in half. Call it again with a new key after painting it. */
  setCut(pic: BrainPicture, key: string): void {
    const { gl } = this;
    if (!this.cut) {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const [y0, y1, z0, z1] = [BOX.hi[1], BOX.lo[1], BOX.lo[2], BOX.hi[2]];
      const x = 0.25;
      for (const [i, size, data] of [[0, 3, [x, y0, z1, x, y1, z1, x, y0, z0, x, y1, z0]], [1, 2, [0, 0, 1, 0, 0, 1, 1, 1]]] as [number, number, number[]][]) {
        buffer(gl, new Float32Array(data));
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
      }
      gl.bindVertexArray(null);
      const tex = (filter: number) => {
        const t = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        return t;
      };
      const codes = tex(gl.NEAREST);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, pic.w, pic.h, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(pic.codes));
      const p = program(gl, CUT_V, CUT_F, ['a_pos', 'a_uv']);
      gl.useProgram(p);
      gl.uniform1i(gl.getUniformLocation(p, 'u_image'), 0);
      gl.uniform1i(gl.getUniformLocation(p, 'u_codes'), 1);
      this.cut = { pic, key: '?', p, vao, image: tex(gl.LINEAR), codes };
    }
    if (this.cut.key === key) return;
    this.cut.key = key;
    gl.bindTexture(gl.TEXTURE_2D, this.cut.image);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic.image);
  }
  private drawCut(cam: { view: Mat; eye: Mat }, picking: boolean) {
    const { gl, cut } = this;
    if (!cut || !this.half || !this.flat) return;
    gl.useProgram(cut.p);
    gl.uniformMatrix4fv(gl.getUniformLocation(cut.p, 'u_view'), false, cam.view);
    gl.uniformMatrix4fv(gl.getUniformLocation(cut.p, 'u_eye'), false, cam.eye);
    gl.uniform1f(gl.getUniformLocation(cut.p, 'u_pick'), picking ? 1 : 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, cut.codes);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cut.image);
    gl.bindVertexArray(cut.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  /** Colours of the cortex. `key` says what you painted last, so that nothing is done twice. */
  paintCortex(key: string, color: (code: number, artery: number, side: 'left' | 'right') => string): void {
    if (key === this.cortexKey) return;
    this.cortexKey = key;
    for (const it of this.items) {
      const { codes, arteries, side } = it.mesh;
      if (!codes || !arteries) continue;
      const seen = new Map<number, [number, number, number]>();
      for (let i = 0; i < codes.length; i++) {
        const k = codes[i] * 4 + arteries[i];
        if (!seen.has(k)) seen.set(k, rgb(color(codes[i], arteries[i], side as 'left' | 'right')));
        it.bytes.set(seen.get(k)!, i * 4);
      }
      this.upload(it);
    }
  }
  /** Colours of the cortex, point by point. Use this or paintCortex, with different keys. */
  paintPoints(key: string, color: (x: number, y: number, z: number, code: number) => [number, number, number]): void {
    if (key === this.cortexKey) return;
    this.cortexKey = key;
    for (const it of this.items) {
      const { codes, pos } = it.mesh;
      if (!codes) continue;
      for (let i = 0; i < codes.length; i++) it.bytes.set(color(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], codes[i]), i * 4);
      this.upload(it);
    }
  }
  /** Send the changed corners (pos and nor) of one part of your own again. */
  reshape(mesh: Mesh3): void {
    const { gl } = this;
    const it = this.items.find((q) => q.mesh === mesh);
    if (!it) return;
    [mesh.pos, mesh.nor].forEach((d, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, it.form[i]);
      gl.bufferData(gl.ARRAY_BUFFER, d as Float32Array<ArrayBuffer>, gl.STATIC_DRAW);
    });
  }
  private upload(it: Item) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, it.color);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, it.bytes);
  }

  private camera(w: number, h: number): { view: Mat; eye: Mat } {
    // On a narrow picture the brain must still fit from side to side.
    const fov = w / h < 1 ? (2 * Math.atan(Math.tan((14 * Math.PI) / 180) / (w / h)) * 180) / Math.PI : 28;
    return { view: orbit(this.at, this.far, this.turn, this.tilt).view, eye: perspective(fov, w / h, 60, 1600) };
  }
  private set(p: WebGLProgram, name: string) {
    const key = (p === this.main ? 'm' : 'p') + name;
    if (!this.u.has(key)) this.u.set(key, this.gl.getUniformLocation(p, name));
    return this.u.get(key)!;
  }

  /** Match the size of the drawing to the size on the page. Returns that size. */
  fit(): { w: number; h: number } {
    const { canvas } = this;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const d = Math.min(2, devicePixelRatio || 1);
    const [pw, ph] = [Math.round(w * d), Math.round(h * d)];
    if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
    return { w, h };
  }

  /** `looks` has one entry per mesh, in the order of `meshes`. */
  draw(looks: Look[]): void {
    const { gl, canvas } = this;
    this.looks = looks;
    if (!canvas.width || gl.isContextLost() || !looks.length) return;
    const cam = this.camera(canvas.width, canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const [r, g, b] = rgb(this.background);
    gl.clearColor(r / 255, g / 255, b / 255, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.main);
    gl.uniformMatrix4fv(this.set(this.main, 'u_view'), false, cam.view);
    gl.uniformMatrix4fv(this.set(this.main, 'u_eye'), false, cam.eye);
    gl.uniform1f(this.set(this.main, 'u_cut'), this.half ? 1 : 0);
    gl.depthFunc(gl.LEQUAL);
    if (this.tunnel) {
      const { from: a, to: b } = this.tunnel;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
      gl.uniform3fv(this.set(this.main, 'u_from'), a);
      gl.uniform3fv(this.set(this.main, 'u_way'), [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]);
    }
    const one = (it: Item, look: Look) => {
      if (!it.mesh.codes && look.color !== it.key) {
        it.key = look.color;
        const c = rgb(look.color);
        for (let i = 0; i < it.bytes.length; i += 4) it.bytes.set(c, i);
        this.upload(it);
      }
      gl.uniform3fv(this.set(this.main, 'u_move'), look.move ?? [0, 0, 0]);
      gl.uniform1f(this.set(this.main, 'u_alpha'), look.alpha);
      gl.uniform1f(this.set(this.main, 'u_glow'), look.glow ?? 0);
      gl.uniform1f(this.set(this.main, 'u_hole'), this.tunnel && it.mesh.id !== 'whole' ? this.tunnel.radius : 0);
      gl.bindVertexArray(it.vao);
      gl.drawElements(gl.TRIANGLES, it.mesh.tri.length, gl.UNSIGNED_SHORT, 0);
    };
    const glass: [number, Item, Look][] = [];
    gl.disable(gl.BLEND);
    this.items.forEach((it, i) => {
      const look = looks[i];
      if (!this.shown(it, look)) return;
      if (look.alpha > 0.99) one(it, look);
      else {
        const m = look.move ?? [0, 0, 0];
        const [ax, ay, az] = it.mesh.at;
        glass.push([project(multiply(cam.eye, cam.view), [ax + m[0], ay + m[1], az + m[2]])[2], it, look]);
      }
    });
    this.drawCut(cam, false);
    gl.useProgram(this.main);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [, it, look] of glass.sort((a, b2) => (a[2].layer ?? 0) - (b2[2].layer ?? 0) || b2[0] - a[0])) {
      gl.colorMask(false, false, false, false);
      one(it, look);
      gl.colorMask(true, true, true, true);
      one(it, look);
    }
    gl.bindVertexArray(null);
  }
  private shown(it: Item, look: Look) {
    return look.alpha > 0.01 && !(this.half && it.mesh.side === 'left');
  }

  /** The part under a point (0 to 1). Glass is transparent for the pointer when it is thin. */
  pick(u: number, v: number, solid = 0.5): Hit | null {
    const { gl, canvas } = this;
    if (!this.looks.length || gl.isContextLost()) return null;
    const [w, h] = [Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight)];
    if (!this.frame || this.frame.w !== w || this.frame.h !== h) {
      if (this.frame) {
        gl.deleteFramebuffer(this.frame.fbo);
        gl.deleteTexture(this.frame.tex);
        gl.deleteRenderbuffer(this.frame.depth);
      }
      const [fbo, tex, depth] = [gl.createFramebuffer()!, gl.createTexture()!, gl.createRenderbuffer()!];
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      this.frame = { fbo, tex, depth, w, h };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame.fbo);
    gl.viewport(0, 0, w, h);
    const [px, py] = [Math.min(w - 1, Math.floor(u * w)), Math.min(h - 1, Math.floor((1 - v) * h))];
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(px, py, 1, 1);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.pickP);
    const cam = this.camera(w, h);
    gl.uniformMatrix4fv(this.set(this.pickP, 'u_view'), false, cam.view);
    gl.uniformMatrix4fv(this.set(this.pickP, 'u_eye'), false, cam.eye);
    gl.uniform1f(this.set(this.pickP, 'u_cut'), this.half ? 1 : 0);
    this.items.forEach((it, i) => {
      const look = this.looks[i];
      if (!this.shown(it, look) || look.alpha < solid) return;
      gl.uniform3fv(this.set(this.pickP, 'u_move'), look.move ?? [0, 0, 0]);
      gl.uniform1f(this.set(this.pickP, 'u_mesh'), (i + 1) / 255);
      gl.bindVertexArray(it.vao);
      gl.drawElements(gl.TRIANGLES, it.mesh.tri.length, gl.UNSIGNED_SHORT, 0);
    });
    this.drawCut(cam, true);
    const out = new Uint8Array(4);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!out[0]) return null;
    return { id: out[0] === 254 ? (idOf(out[1]) ?? 'cortex') : this.items[out[0] - 1].mesh.id, code: out[1] };
  }

  /** Where a point of the brain lands on the picture, 0 to 1. */
  where(p: Vec): [number, number, number] {
    const cam = this.camera(this.canvas.width || 1, this.canvas.height || 1);
    return project(multiply(cam.eye, cam.view), p);
  }
}

/** How far each part moves when the brain is taken apart. x counts away from the midline. */
const APART: Record<string, Vec> = {
  cortex: [44, 0, 66],
  cerebellum: [0, -52, -26],
  'corpus-callosum': [0, 0, 34],
  fornix: [0, -4, 20],
  'lateral-ventricle': [0, -10, 22],
  caudate: [22, 14, 16],
  putamen: [34, 10, 2],
  pallidum: [24, 4, -4],
  accumbens: [18, 26, -8],
  amygdala: [36, 18, -18],
  hippocampus: [36, -8, -14],
  'olfactory-bulb': [8, 36, -14],
  'anterior-commissure': [0, 26, 10],
  thalamus: [7, 0, 2],
  'lateral-geniculate': [16, -6, -2],
  'medial-geniculate': [10, -12, -2],
  hypothalamus: [0, 14, -16],
  pituitary: [0, 20, -28],
  optic: [0, 34, -22],
  pineal: [0, -18, 10],
  midbrain: [0, -6, -26],
  colliculi: [0, -20, -20],
  'red-nucleus': [12, 4, -24],
  'substantia-nigra': [16, 8, -26],
  aqueduct: [0, -6, -26],
  pons: [0, -8, -50],
  'fourth-ventricle': [0, -26, -42],
  medulla: [0, -10, -72],
  'spinal-cord': [0, -12, -92],
};
export function moved(m: Mesh3, k: number): Vec {
  const [x, y, z] = APART[m.id] ?? [0, 0, 0];
  const s = m.side === 'left' ? -1 : m.side === 'right' ? 1 : 0;
  return [x * k * s, y * k, z * k];
}
