// Strasbourg, July 1518, as one three.js scene: sky, cobbled square ringed by half-timbered houses, the pink
// sandstone cathedral to the north, the town hall, the musicians' stage, a wagon and the cast. Same contract as the
// bridge world.ts: update(id, f, camera, scene) poses everything for shot `id` at frame f and returns the focus point.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, house, Kit } from "./build";
import { rep, ctex, stoneHD, cobbleHD, grassHD, planksHD, beam, roofHD, cloudHD } from "./paint";
import { Pen, Outfit, Expr, FrontOpts, fxNote, fxBurst } from "./toon";
import { LIGHTS, LOOK } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, Place, FxPlace, CamInfo, castKit, Who } from "./cast";
import { CUE } from "./cues";
import { FPS, D0, SHOTS, ShotDef, camAt, V3, TROFFEA_DOOR, STAGE, HALL_X, smooth, clamp01 } from "./dstory";
export { loadKit } from "./world";

type Stage = { places: Place[]; fx: FxPlace[] };
const { person, blob, lidAt, hh } = castKit;

// ---------------- geometry helpers ----------------
/** horizontal quad at height y covering x0..x1, z0..z1, uv repeats u x v */
const flat = (x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = D0) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
/** the cathedral's west front: pink sandstone, three portals, the great rose window, tracery lines */
const westFrontTex = () => ctex("westFront", 1024, 1536, (g) => {
  g.fillStyle = "#d39a88"; g.fillRect(0, 0, 1024, 1536);
  g.fillStyle = "rgba(120,60,60,.10)"; for (let yy = 0; yy < 1536; yy += 24) g.fillRect(0, yy, 1024, 3);
  g.strokeStyle = "rgba(110,50,55,.55)"; g.lineWidth = 5;
  for (let x = 60; x < 1024; x += 56) { g.beginPath(); g.moveTo(x, 80); g.lineTo(x, 1450); g.stroke(); } // vertical tracery "harp strings"
  const rose = (cx: number, cy: number, r: number) => {
    g.fillStyle = "#3a3f73"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.strokeStyle = "#e6c7b4"; g.lineWidth = 10;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); g.stroke(); }
    g.beginPath(); g.arc(cx, cy, r * 0.42, 0, 7); g.stroke();
    g.strokeStyle = "#241726"; g.lineWidth = 12; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  };
  rose(512, 620, 190);
  for (const [cx, w, h] of [[200, 150, 330], [512, 210, 420], [824, 150, 330]] as const) {
    g.fillStyle = "#4a3040"; g.strokeStyle = "#241726"; g.lineWidth = 12;
    g.beginPath(); g.moveTo(cx - w / 2, 1536); g.lineTo(cx - w / 2, 1536 - h + w / 2); g.lineTo(cx, 1536 - h - w * 0.4); g.lineTo(cx + w / 2, 1536 - h + w / 2); g.lineTo(cx + w / 2, 1536); g.fill(); g.stroke();
    g.fillStyle = "#d39a88"; g.beginPath(); g.moveTo(cx - w / 2 - 30, 1536 - h + w / 2 - 20); g.lineTo(cx, 1536 - h - w * 0.4 - 90); g.lineTo(cx + w / 2 + 30, 1536 - h + w / 2 - 20); g.closePath(); g.strokeStyle = "#7d4a4a"; g.lineWidth = 8; g.stroke();
  }
  g.strokeStyle = "#7d4a4a"; g.lineWidth = 10; for (const yy of [900, 1080]) { g.beginPath(); g.moveTo(0, yy); g.lineTo(1024, yy); g.stroke(); }
});
/** a little painted saint on a pole-mounted board (Saint Vitus, shot 14): plain shapes, no text */
const vitusTex = () => ctex("vitus", 400, 600, (g) => {
  const p = new Pen(g);
  g.fillStyle = "#e8d6a6"; g.fillRect(20, 20, 360, 560);
  p.ell(200, 170, 110, 110, "#f4c64e", 10);                 // halo
  p.ell(200, 180, 62, 70, "#ffe2c2", 8);                    // face
  p.ell(178, 175, 7, 9, "#241726", 0); p.ell(222, 175, 7, 9, "#241726", 0);
  p.poly([[110, 560], [140, 270], [260, 270], [290, 560]], "#b83b3b", 9); // red robe
  p.poly([[150, 300], [100, 360], [115, 380], [165, 330]], "#b83b3b", 7); // arm raised in blessing
  g.strokeStyle = "#241726"; g.lineWidth = 14; g.strokeRect(20, 20, 360, 560);
});

// ---------------- the town ----------------
const ALSACE = [3, 0, 3, 1, 3, 6, 3, 4]; // build.ts STYLES: 3 = cream timber frame (Alsace), others plaster/ochre
const buildStrasbourg = (root: THREE.Object3D) => {
  const b = new Batch();
  const cob = lam("cobbleHD", () => ({ map: cobbleHD() })), grass = lam("grassHD", () => ({ map: grassHD() }));
  b.add(flat(-700, 700, -700, 700, 350, 350, D0 - 0.02), grass);
  b.add(flat(-27, 27, -27, 27, 13.5, 13.5), cob);                       // the square
  b.add(flat(-5, 5, -140, -27, 2.5, 28), cob);                           // street north to the cathedral
  b.add(flat(-4, 4, 27, 160, 2, 33), cob);                               // road south out of town
  b.add(flat(-140, -27, -5, 5, 28, 2.5), cob); b.add(flat(27, 140, -5, 5, 28, 2.5), cob);
  let si = 0;
  const row = (along: "x" | "z", fixed: number, from: number, to: number, yaw: number, gap: [number, number] | null, seed: number) => {
    let p = from, k = seed;
    while (p < to) {
      const w = [7, 8, 6.5][k % 3], h = [8.4, 9.8, 8.4, 11.2][k % 4];
      const c = p + w / 2;
      if (!gap || c + w / 2 < gap[0] || c - w / 2 > gap[1]) {
        if (along === "x") house(b, c, fixed, yaw, w, 8, h, ALSACE[si++ % ALSACE.length]);
        else house(b, fixed, c, yaw, w, 8, h, ALSACE[si++ % ALSACE.length]);
      }
      p += w + 0.15; k++;
    }
  };
  row("x", -31, -40, 40, 0, [-5.5, 5.5], 1);            // north side, fronts on z = -27, gap for the cathedral street
  row("x", 31, -40, 40, Math.PI, [-4.5, 4.5], 2);        // south side, gap for the road
  row("z", -31, -26, 26, Math.PI / 2, [-5.5, 5.5], 3);   // west side (town hall in the middle row)
  row("z", 31, -26, 26, -Math.PI / 2, [-5.5, 5.5], 4);   // east side
  // second and third rings: roofs seen from the aerial and from the square
  for (const [ring, sd] of [[42, 5], [54, 6]] as const) {
    row("x", -ring, -ring, ring, 0, [-5.5, 5.5], sd); row("x", ring, -ring, ring, Math.PI, [-4.5, 4.5], sd + 1);
    row("z", -ring, -ring + 10, ring - 10, Math.PI / 2, [-5.5, 5.5], sd + 2); row("z", ring, -ring + 10, ring - 10, -Math.PI / 2, [-5.5, 5.5], sd + 3);
  }
  // street houses toward the cathedral
  for (let z = -66; z < -58; z += 8) for (const sx of [-1, 1]) house(b, sx * 10, z, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 7.5, 8, 9.8, ALSACE[si++ % ALSACE.length]);
  // town hall (west side, front on x = HALL_X): wider, taller, red plaster, steps
  house(b, HALL_X - 5, 0, Math.PI / 2, 11, 10, 11.2, 2);
  b.add(boxGeo(V(HALL_X - 0.1, D0, -3.2), V(HALL_X + 1.0, D0 + 0.25, 3.2), 2), lam("plinthHD2", () => ({ map: stoneHD("copeHD") })));
  // cathedral: pink sandstone nave, west front facing the square, one north tower + spire
  const pink = lam("cathHD", () => ({ map: stoneHD("cathHD", ["#d6a08e", "#cc9381", "#dfaa98", "#c48a78"], "#a87566") }));
  const front = lam("westFront", () => ({ map: westFrontTex() }));
  const CZ = -78, W2 = 15, FH = 38;
  b.add(boxGeo(V(-W2, D0, CZ - 70), V(W2, D0 + 34, CZ), 6), pink);                       // nave block
  const fq = new THREE.PlaneGeometry(2 * W2, FH); fq.translate(0, D0 + FH / 2, CZ + 0.05);
  b.add(fq, front);
  b.add(boxGeo(V(-W2, D0, CZ - 6), V(W2, D0 + FH, CZ), 6), pink);                         // front block
  b.add(boxGeo(V(-W2, D0 + FH, CZ - 6), V(-W2 + 13, D0 + FH + 24, CZ), 4), pink);         // north tower (left from the square)
  const oct = new THREE.CylinderGeometry(4.6, 5.4, 14, 8); oct.translate(-W2 + 6.5, D0 + FH + 24 + 7, CZ - 3);
  b.add(oct, pink);
  const spire = new THREE.ConeGeometry(4.6, 34, 8); spire.translate(-W2 + 6.5, D0 + FH + 24 + 14 + 17, CZ - 3);
  b.add(spire, pink);
  const roofP = lam("cathRoof", () => ({ map: roofHD("#8f97a8", true), side: THREE.DoubleSide }));
  const rf = new THREE.BufferGeometry();
  rf.setAttribute("position", new THREE.Float32BufferAttribute([-W2 - 0.5, D0 + 34, CZ, W2 + 0.5, D0 + 34, CZ, 0, D0 + 44, CZ, -W2 - 0.5, D0 + 34, CZ - 70, 0, D0 + 44, CZ - 70, W2 + 0.5, D0 + 34, CZ - 70], 3));
  rf.setIndex([0, 3, 4, 0, 4, 2, 1, 2, 4, 1, 4, 5]); rf.computeVertexNormals();
  rf.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 8, 0, 4, 3, 0, 18, 4, 18, 8, 18], 2));
  b.add(rf, roofP);
  // the musicians' stage: plank top, beam skirt, legs, steps
  const plank = lam("planksHD", () => ({ map: planksHD() })), wood = lam("wood", () => ({ map: beam() }));
  b.add(boxGeo(V(STAGE.x0, STAGE.top - 0.18, STAGE.z0), V(STAGE.x1, STAGE.top, STAGE.z1), 1), plank);
  b.add(boxGeo(V(STAGE.x0 + 0.1, D0, STAGE.z0 + 0.1), V(STAGE.x1 - 0.1, STAGE.top - 0.18, STAGE.z1 - 0.1), 2), wood);
  for (let k = 0; k < 3; k++) b.add(boxGeo(V(STAGE.x0 + 2.5, D0, STAGE.z1 + k * 0.35), V(STAGE.x0 + 4.0, STAGE.top - 0.33 * (k + 1), STAGE.z1 + (k + 1) * 0.35)), wood);
  // well in the square (a landmark for the wide shots)
  const stoneW = lam("wellStone", () => ({ map: rep(stoneHD("wellHD"), 1, 1) }));
  const well = new THREE.CylinderGeometry(1.3, 1.4, 0.9, 20); well.translate(-12, D0 + 0.45, 14);
  b.add(well, stoneW);
  b.build(root);
};

/** wagon that carries the worst dancers to the shrine (shot 17): plank bed, rails, four wheels, shafts */
const makeWagon = () => {
  const g = new THREE.Group(), wood = lam("wood", () => ({ map: beam() })), dark = lam("wheelWood", () => ({ color: "#6b4a34" }));
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); };
  add(new THREE.BoxGeometry(2.0, 0.15, 3.4).translate(0, 0.9, 0), wood);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.45, 3.4).translate(s * 0.95, 1.2, 0), wood);
  add(new THREE.BoxGeometry(2.0, 0.45, 0.1).translate(0, 1.2, -1.65), wood);
  for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    const w = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 18); w.rotateZ(Math.PI / 2); w.translate(x, 0.55, z); add(w, dark);
  }
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.08, 0.08, 2.4).translate(s * 0.6, 0.85, 2.8), wood);
  return g;
};

// ---------------- cast ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
const DRESS = ["#3f6fb5", "#c25a7a", "#d9a441", "#5d7a3a", "#8c3b4a", "#5a8fc2"];
const TUNIC = ["#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9", "#a0763c"];
const woman = (v: number): Outfit => ({ jacket: ["#f1ece0", "#e8d6b0", "#d9c3a0"][v % 3], pants: "#3b3f52", boots: "#5a3b2a", hat: "bonnet", dress: DRESS[v % 6], skin: SK[v % 4] });
const man = (v: number): Outfit => ({ jacket: TUNIC[v % 6], pants: ["#4a4038", "#3b3f52", "#5a4a3a"][v % 3], boots: "#4a3426", hat: "cap", cap: ["#3b3f52", "#8c3b4a", "#5a4a3a", "#2f5f6a"][v % 4], skin: SK[(v + 1) % 4], moustache: v % 3 === 1 ? "#4a3426" : undefined });
const TROFFEA: Outfit = { jacket: "#f4efe2", pants: "#3b3f52", boots: "#5a3b2a", hat: "bonnet", dress: "#c8553d", skin: SK[0] };
const DOCTOR: Outfit = { jacket: "#2b2733", pants: "#2b2733", boots: "#1f1b24", hat: "tophat", buttons: "#d9dde0", skin: SK[2], moustache: "#3a2a20" };
const COUNCIL: Outfit = { jacket: "#8c2f3a", pants: "#3b3f52", boots: "#2b2230", hat: "cap", cap: "#2b2733", sash: "#e8c45a", buttons: "#e8c45a", build: "stout", skin: SK[1] };
const MUSIC = [{ jacket: "#2f6a43", pants: "#4a4038", boots: "#4a3426", hat: "cap", cap: "#c9373a", skin: SK[1] }, { jacket: "#d9a441", pants: "#3b3f52", boots: "#4a3426", hat: "cap", cap: "#2f5f6a", skin: SK[3] },
  { jacket: "#7b5ac9", pants: "#4a4038", boots: "#4a3426", hat: "cap", cap: "#d9a441", skin: SK[0], moustache: "#4a3426" }] as Outfit[];
const FOLK = Array.from({ length: 12 }, (_, v) => (v % 2 ? man(v) : woman(v)));
const okeyOf = (o: Outfit) => JSON.stringify(o).length + "_" + (o.dress ?? o.jacket) + (o.hat ?? "") + (o.cap ?? "") + (o.build ?? "");
const who = (i: number, o: Outfit): Who => ({ i, o, okey: okeyOf(o) });
const FRONT = { side: false, mirror: false };
const q = (v: number, n: number) => Math.round(v * n) / n;
const TAU = Math.PI * 2;

/** a dance pose: legs kicking, body swaying, one arm flung up; quantised so dancers share canvases */
const danceOpts = (t: number, i: number, k = 1, expr?: Expr): FrontOpts => {
  const s = hh(i, 5), ph = q(((t * 1.6 + s) % 1 + 1) % 1, 8);
  const ex: Expr[] = ["dazed", "pained", "nervous", "dazed", "shock"];
  return {
    mode: "march", phase: ph, lift: q(80 + 40 * k, 0.1), tilt: q(13 * k * Math.sin(TAU * (t * 0.9 + s)), 0.34), headTilt: q(9 * k * Math.sin(TAU * (t * 1.3 + s + 0.2)), 0.25),
    wave: q(Math.sin(TAU * (t * 1.1 + s)), 4), expr: expr ?? ex[i % 5], blink: lidAt(t, i),
  };
};
const standOpts = (t: number, i: number, expr: Expr, look = 0): FrontOpts => ({ mode: "stand", expr, look, blink: lidAt(t, i) });

const put = (out: Stage, cam: CamInfo, w: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1, shadow = true) => {
  out.places.push(person(cam, w, x, y, z, FRONT, fo, {}, scale));
  if (shadow) blob(out, x, y, z, scale);
};
/** a crowd of dancers spread over a region of the square (deterministic) */
const crowd = (out: Stage, cam: CamInfo, t: number, n: number, x0: number, x1: number, z0: number, z1: number, i0 = 100, k = 1) => {
  for (let j = 0; j < n; j++) {
    const i = i0 + j, x = x0 + (x1 - x0) * hh(i, 1), z = z0 + (z1 - z0) * hh(i, 2);
    put(out, cam, who(i, FOLK[i % FOLK.length]), x, D0, z, danceOpts(t, i, k));
  }
};
const notes = (out: Stage, t: number, x: number, y: number, z: number, i: number) => {
  for (let n = 0; n < 2; n++) {
    const age = ((t * 0.7 + hh(i, n + 3) + n * 0.5) % 1), kind = (i + n) % 2;
    out.fx.push({ key: `note${kind}`, cw: 220, ch: 260, draw: (p) => fxNote(p, kind), x: x + (n ? 0.35 : -0.3) + 0.2 * Math.sin(age * 6), y: y + 2.3 + 0.9 * age, z: z + 0.1, w: 0.34, h: 0.4 });
  }
};
const band = (out: Stage, cam: CamInfo, t: number, playing: boolean, expr?: Expr) => {
  MUSIC.forEach((o, j) => {
    const x = 12 + (j - 1) * 1.15, z = STAGE.z0 + 2.2;
    const fo: FrontOpts = playing ? { mode: "stroll", phase: q((t * 1.2 + j * 0.3) % 1, 8), wave: q(Math.sin(TAU * (t * 2 + j * 0.3)), 4), expr: expr ?? "grin", blink: lidAt(t, 300 + j) }
      : standOpts(t, 300 + j, expr ?? "nervous", j === 1 ? -1 : 1);
    put(out, cam, who(300 + j, o), x, STAGE.top, z, fo, 1, false);
    if (playing) notes(out, t, x, STAGE.top, z, j);
  });
};

/** everything with a face in shot `id` at time t */
const stage = (s: ShotDef, t: number, cam: CamInfo, wagonZ: number): Stage => {
  const out: Stage = { places: [], fx: [] };
  castKit.begin(s.light, cam);
  const T = (sec: number) => t >= sec - 2 / FPS; // reactions land 0-3 frames before the word
  const tro = who(1, TROFFEA);
  switch (s.scene) {
    case "alone":
      put(out, cam, tro, 0, D0, -4, danceOpts(t, 1, 1, "dazed"));
      for (const [x, z, i] of [[-6, -12, 20], [5.5, -14, 21]] as const) put(out, cam, who(i, FOLK[i % 12]), x, D0, z, standOpts(t, i, "shock"));
      break;
    case "reveal":
      put(out, cam, tro, 0, D0, -4, danceOpts(t, 1));
      crowd(out, cam, t, 95, -15, 15, -21, 5);
      break;
    case "aerial":
      crowd(out, cam, t, 40, -18, 18, -22, 8, 120, 0.6);
      break;
    case "worried": {
      const ex: Expr[] = ["nervous", "pained", "stern", "nervous", "pained", "nervous", "stern"];
      for (let j = 0; j < 7; j++) put(out, cam, who(40 + j, FOLK[(j * 5) % 12]), -6 + j * 2, D0, 4.6 + hh(j, 4) * 0.8,
        standOpts(t, 40 + j, T(CUE.scared) && j % 2 ? "shock" : ex[j], j % 3 - 1));
      break;
    }
    case "door": {
      const dancing = T(CUE.dance), x = TROFFEA_DOOR[0], z = TROFFEA_DOOR[2] + 1.4 + smooth((t - CUE.frau - 0.6) / 1.2) * 1.2;
      put(out, cam, tro, x, D0, z, dancing ? danceOpts(t, 1, smooth((t - CUE.dance + 0.05) / 0.6)) : { mode: "stroll", phase: q((t * 1.2) % 1, 8), expr: "neutral", blink: lidAt(t, 1) });
      for (const [nx, nz, i] of [[-12, -19.6, 22], [-4.4, -19.2, 23], [-10.6, -17.4, 24]] as const)
        put(out, cam, who(i, FOLK[i % 12]), nx, D0, nz, standOpts(t, i, T(CUE.noMusic) ? (i === 23 ? "shock" : "nervous") : "neutral", nx < x ? 1 : -1));
      break;
    }
    case "collapse": {
      const down = T(CUE.collapses) && !T(CUE.gets);
      put(out, cam, tro, -8, D0, -21.5, down ? { mode: "fall", expr: "dazed", blink: 0 } : danceOpts(t, 1, T(CUE.gets) ? smooth((t - CUE.gets + 0.07) / 0.5) : 1, T(CUE.gets) ? "pained" : "dazed"));
      if (down) out.fx.push({ key: `burst${q(clamp01((t - CUE.collapses) / 0.4), 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(clamp01((t - CUE.collapses) / 0.4), 30)), x: -8, y: D0 + 0.4, z: -21.3, w: 1.2, h: 1.2 });
      break;
    }
    case "fill": {
      put(out, cam, tro, -4, D0, -18, danceOpts(t, 1));
      const n = Math.round(8 + 26 * smooth((t - CUE.thirty) / (CUE.council - CUE.thirty - 0.4)));
      crowd(out, cam, t, n, -14, 6, -24, -6, 140);
      break;
    }
    case "council": case "doctorCU": case "councilCU": {
      const cu = s.scene !== "council";
      [[-23, 1, "stern"], [-23.6, -1.2, "nervous"], [-22.8, 3.0, "stern"]].forEach(([x, z, e], j) =>
        put(out, cam, who(200 + j, { ...COUNCIL, skin: SK[(j + 1) % 4], moustache: j === 1 ? "#5a3b2a" : undefined }), x as number, D0, z as number,
          standOpts(t, 200 + j, s.scene === "councilCU" ? (T(CUE.unluckily) && j === 0 ? "shock" : "nervous") : (e as Expr), 1)));
      [[-19.5, 0.5], [-19.0, -1.4]].forEach(([x, z], j) =>
        put(out, cam, who(210 + j, { ...DOCTOR, skin: SK[(j + 2) % 4] }), x, D0, z,
          standOpts(t, 210 + j, s.scene === "doctorCU" ? (T(CUE.overheated) ? "grin" : "smile") : cu ? "smile" : "stern", -1)));
      if (s.scene === "councilCU" && T(CUE.moreDancing)) crowd(out, cam, t, 6, -18, -10, -6, 6, 230, 1);
      break;
    }
    case "stage":
      band(out, cam, t, true);
      crowd(out, cam, t, Math.round(30 + 30 * smooth((t - CUE.stage - 0.7) / ((CUE.grew - CUE.stage) * 0.8))), -6, 22, -8, 8, 160, 1);
      break;
    case "above":
      crowd(out, cam, t, 80, -20, 20, -22, 14, 100, 1);
      break;
    case "yawn":
      for (let j = 0; j < 5; j++) {
        const t0 = CUE.yawn + j * 0.95, yawning = t >= t0 - 2 / FPS && t < t0 + 0.9;
        put(out, cam, who(60 + j, FOLK[(j * 7 + 1) % 12]), -2.4 + j * 1.2, D0, -2 - (j % 2) * 0.35, standOpts(t, 60 + j, yawning ? "yawn" : t > t0 + 0.9 ? "dazed" : "neutral", 0), 1, true);
      }
      break;
    case "vitus":
      crowd(out, cam, t, 50, -16, 16, -26, 6, 100, 1);
      out.fx.push({ key: "vitusBoard", cw: 400, ch: 600, draw: (p) => { p.g.drawImage((vitusTex().image as HTMLCanvasElement), 0, 0); }, x: 0, y: D0 + 9, z: -40, w: 4, h: 6 });
      break;
    case "ban":
      [[-23, 1, "stern"], [-23.6, -1.2, "stern"], [-22.8, 3.0, "stern"]].forEach(([x, z, e], j) =>
        put(out, cam, who(200 + j, { ...COUNCIL, skin: SK[(j + 1) % 4] }), x as number, D0, z as number, standOpts(t, 200 + j, e as Expr, 1)));
      crowd(out, cam, t, Math.round(14 * (1 - smooth((t - CUE.banned) / 0.8))), -16, -8, -8, 8, 240, 0.7);
      if (T(CUE.banned)) for (let j = 0; j < 6; j++) put(out, cam, who(240 + j, FOLK[(j + 3) % 12]), -16 + hh(240 + j, 1) * 8, D0, -8 + hh(240 + j, 2) * 16, standOpts(t, 240 + j, "dazed"));
      break;
    case "wedding": {
      const sway = (j: number): FrontOpts => ({ mode: "stroll", phase: q((t * 0.8 + j * 0.5) % 1, 8), tilt: q(4 * Math.sin(TAU * t * 0.5 + j), 1), expr: "smile_closed", blink: lidAt(t, 270 + j) });
      put(out, cam, who(270, { ...woman(2), dress: "#f4efe2", jacket: "#f4efe2" }), 5.0, D0, 8, sway(0));
      put(out, cam, who(271, { ...man(4), jacket: "#2f5f6a" }), 6.0, D0, 8.1, sway(1));
      put(out, cam, who(272, MUSIC[2]), 7.35, D0, 7.4, { mode: "stand", wave: q(Math.sin(TAU * t * 2.2), 4), expr: "smile", blink: lidAt(t, 272) });
      notes(out, t, 7.35, D0, 7.4, 5);
      break;
    }
    case "wagon":
      for (let j = 0; j < 4; j++) put(out, cam, who(280 + j, FOLK[(j * 3 + 2) % 12]), (j % 2 ? 0.45 : -0.45), D0 + 0.98, wagonZ + (j < 2 ? -0.7 : 0.6), { mode: "sit", expr: j % 2 ? "dazed" : "pained", blink: lidAt(t, 280 + j) }, 1, false);
      put(out, cam, who(290, man(2)), -0.7, D0, wagonZ + 3.6, { mode: "stroll", phase: q((t * 1.0) % 1, 8), expr: "neutral", blink: lidAt(t, 290) });
      crowd(out, cam, t, Math.round(10 * (1 - smooth((t - CUE.faded + 1.4) / 1.4))), -10, 10, -10, 2, 250, 0.5);
      break;
    case "band":
      band(out, cam, t, t < CUE.butWe, t >= CUE.band - 0.35 ? "nervous" : t >= CUE.butWe ? "stern" : "grin");
      break;
  }
  return out;
};

// ---------------- the world ----------------
export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private wagon: THREE.Group;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunDisc.frustumCulled = false; this.sunDisc.layers.set(NOINK); R.add(this.sunDisc);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    // 2048: the bridge's 4096 map cost ~2x per frame in software WebGL (no GPU) for no visible gain at 1440 wide
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3, d = 600 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 110 + (i % 4) * 36, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    buildStrasbourg(R);
    this.wagon = makeWagon(); this.wagon.position.set(0, D0, 14); R.add(this.wagon);
  }

  /** camera-relative sun, frozen per shot (lights.ts az/el, or the shot's own sunAz/sunEl) */
  private shotSun(s: ShotDef) {
    let v = this.sunCache.get(s.id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(s.id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const L = LIGHTS[s.light], az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(s.id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // light rig: camera-relative sun frozen per shot, two-tone uniforms, shadow box fitted to the subject
    const sunDir = this.shotSun(s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // sky, fog, sun disc, clouds
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    this.sunDisc.visible = s.light === "golden";
    if (this.sunDisc.visible) { this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900); this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7))); }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i]; m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
    }
    // wagon: parked by the well, rolls out of town in shot 17
    const wz = s.scene === "wagon" ? 14 + 22 * smooth((t - CUE.worst) / (CUE.twist - CUE.worst)) : 14;
    this.wagon.visible = s.scene === "wagon";
    this.wagon.position.set(0, D0, wz);
    // cast + effects
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(s, t, { pos: cam.position, right, sun: sunDir }, wz);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const ef = this.fx(fi++);
      ef.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      ef.use(!!p.soft);
      ef.mesh.visible = true;
      ef.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) ef.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { ef.mesh.quaternion.copy(cam.quaternion); ef.mesh.rotateZ(p.rot ?? 0); }
      ef.mesh.scale.set(p.w, p.h, 1);
      fused.push(ef);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const ef of fused) ef.bind();
    return focus;
  }
}
// keep V3 referenced for readers of this module's types
export type { V3 };
