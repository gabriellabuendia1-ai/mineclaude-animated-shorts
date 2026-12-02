// Timeline of "The Summer Strasbourg Couldn't Stop Dancing": 18 shots timed to the narration v4
// (cues.ts, generated from shorts/dancing-plague/voice/voice_v4_words.json, 67.8 s). Camera grammar from the skill: cuts on big jumps, every shot a
// smootherstep glide (no static holds), 7-frame flip kicks on punch words, lens blur on close-ups only.
// Same exports as the bridge story.ts that Bridge.tsx reads (TOTAL, FLASH_AT, SHOTS, layersAt, dofAt).
import { CUE } from "./cues";
export const FPS = 30;
export const TOTAL = Math.round((CUE.end + 0.6) * 30); // the voice + a short tail
export const D0 = 6.0;     // ground height of the town (build.ts houses stand on D0)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const E = 1.6; // eye height above the ground

export type Light = "day" | "golden";
/** what the cast does in a shot (town.ts stage()) */
export type Scene =
  | "alone" | "reveal" | "aerial" | "worried" | "door" | "collapse" | "fill" | "council" | "doctorCU" | "councilCU"
  | "stage" | "above" | "yawn" | "vitus" | "ban" | "wedding" | "wagon" | "band";
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type ShotDef = { id: number; a: number; b: number; light: Light; scene: Scene; from: Cam; to: Cam; cInf: number; sunAz?: number; sunEl?: number };

const c = (pos: V3, look: V3, fov: number, roll = 0): Cam => ({ pos, look, fov, roll: (roll * Math.PI) / 180 });
const y = (h: number) => D0 + h;
const s = (t: number) => Math.round(t * FPS);
/** a cut lands in the pause just before its word */
const k = (t: number) => s(t - 0.15);

// places (metres): square centred on (0, 0), cathedral to the north (-z), town hall on the west side, stage north-east
export const TROFFEA_DOOR: V3 = [-8, D0, -25.2];
export const STAGE = { x0: 8.5, x1: 15.5, z0: -14, z1: -10, top: D0 + 1.0 };
export const HALL_X = -26; // town hall front

export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: k(CUE.dozens), light: "day", scene: "alone", cInf: 12,
    from: c([0.9, y(1.25), 2.6], [0, y(1.2), -4], 34, -2), to: c([0.5, y(1.25), 0.9], [0, y(1.25), -4], 32, -3) },
  { id: 2, a: k(CUE.dozens), b: k(CUE.setting), light: "day", scene: "reveal", cInf: 0,
    from: c([3, y(6), 16], [0, y(0.8), -6], 48), to: c([1.5, y(8.5), 19], [0, y(0.6), -6], 50) },
  { id: 3, a: k(CUE.setting), b: k(CUE.but), light: "day", scene: "aerial", cInf: 0, sunAz: 120,
    from: c([34, y(44), 62], [0, y(22), -70], 44), to: c([22, y(26), 44], [0, y(16), -60], 46) },
  { id: 4, a: k(CUE.but), b: k(CUE.frau), light: "day", scene: "worried", cInf: 10,
    from: c([-4.5, y(E), 11.5], [-3, y(1.45), 5], 38, 2), to: c([4.5, y(E), 11.5], [3, y(1.45), 5], 38, -2) },
  { id: 5, a: k(CUE.frau), b: k(CUE.collapseLine), light: "day", scene: "door", cInf: 8,
    from: c([-4.2, y(E), -13.2], [-8, y(1.3), -23], 42), to: c([-5.2, y(E), -15.4], [-8, y(1.25), -22.5], 40, 2) },
  { id: 6, a: k(CUE.collapseLine), b: k(CUE.thirty), light: "golden", scene: "collapse", cInf: 9,
    from: c([-3.4, y(1.3), -15.2], [-8, y(0.9), -21.5], 40, -3), to: c([-4.2, y(1.3), -16.4], [-8, y(0.95), -21.5], 38, -4) },
  { id: 7, a: k(CUE.thirty), b: k(CUE.council), light: "day", scene: "fill", cInf: 0,
    from: c([7, y(1.1), 7], [-4, y(1.4), -18], 46, 3), to: c([3, y(1.6), 7.5], [-4, y(1.4), -18], 44, 4) },
  { id: 8, a: k(CUE.council), b: k(CUE.luckily), light: "day", scene: "council", cInf: 9,
    from: c([-13.5, y(E), 6.5], [-21.2, y(1.35), 0.4], 40), to: c([-14.6, y(E), 5.6], [-21.2, y(1.35), 0.4], 38) },
  { id: 9, a: k(CUE.luckily), b: k(CUE.unluckily), light: "day", scene: "doctorCU", cInf: 13,
    from: c([-17.0, y(2.05), 3.2], [-19.5, y(1.95), 0.5], 32, 3), to: c([-17.4, y(2.05), 2.6], [-19.5, y(1.98), 0.5], 30, 4) },
  { id: 10, a: k(CUE.unluckily), b: k(CUE.stage), light: "day", scene: "councilCU", cInf: 13,
    from: c([-20.6, y(2.0), 3.6], [-23, y(1.95), 1], 32, -3), to: c([-21.0, y(2.0), 3.0], [-23, y(1.95), 1], 30, -4) },
  { id: 11, a: k(CUE.stage), b: k(CUE.historians), light: "day", scene: "stage", cInf: 0,
    from: c([1.5, y(2.6), 7], [12, y(1.6), -12], 42), to: c([19, y(2.8), 3], [11.5, y(1.6), -12], 44, 3) },
  { id: 12, a: k(CUE.historians), b: k(CUE.ever), light: "day", scene: "above", cInf: 0,
    from: c([0, y(24), 15], [0, y(0), -3], 40), to: c([0, y(20), 11], [0, y(0), -4], 40) },
  { id: 13, a: k(CUE.ever), b: k(CUE.believed), light: "day", scene: "yawn", cInf: 11,
    from: c([-2.6, y(1.85), 3.6], [-2.2, y(1.8), -2], 38), to: c([2.6, y(1.85), 3.6], [2.2, y(1.8), -2], 38) },
  { id: 14, a: k(CUE.believed), b: k(CUE.finally), light: "golden", scene: "vitus", cInf: 0, sunAz: 4, sunEl: 9,
    from: c([0, y(1.5), 22], [0, y(13), -60], 46), to: c([0, y(1.8), 17], [0, y(14), -60], 44) },
  { id: 15, a: k(CUE.finally), b: k(CUE.weddings), light: "day", scene: "ban", cInf: 8,
    from: c([-11.5, y(2.2), 8], [-22, y(1.6), 0.5], 42), to: c([-13.2, y(2.0), 6.4], [-22, y(1.6), 0.5], 40) },
  { id: 16, a: k(CUE.weddings), b: k(CUE.worst), light: "day", scene: "wedding", cInf: 10,
    from: c([6.4, y(E), 15.6], [6.2, y(1.3), 7.8], 44, 2), to: c([6.2, y(E), 14.6], [6.2, y(1.3), 7.8], 42, 3) },
  { id: 17, a: k(CUE.worst), b: k(CUE.twist), light: "golden", scene: "wagon", cInf: 0, sunAz: -60, sunEl: 10,
    from: c([4.6, y(2.2), 10.5], [0, y(1.2), 15], 42), to: c([4.2, y(2.2), 26], [0, y(1.1), 33], 42) },
  { id: 18, a: k(CUE.twist), b: TOTAL, light: "day", scene: "band", cInf: 8,
    from: c([12, y(1.9), 0.5], [12, y(1.8), -12], 40), to: c([12, y(2.0), -4.2], [12, y(1.9), -12], 38) },
];

/** crossfades (frames) where the place or the time of day changes */
export const XFADE: Record<number, number> = { 6: 8, 7: 8, 14: 8, 15: 8, 17: 8, 18: 8 };
/** white flash after the hook */
export const FLASH_AT = k(CUE.setting) - 2;

export const shotAt = (f: number) => SHOTS.find((x) => f >= x.a && f < x.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const sh of SHOTS) {
    const x = XFADE[sh.id];
    if (x && f >= sh.a - x / 2 && f < sh.a + x / 2) return [{ id: sh.id - 1, alpha: 1 }, { id: sh.id, alpha: (f - (sh.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** impact flip-shakes: [time s, strength m] - sign flips every frame, decays over 7 f */
export const KICKS: [number, number][] = [[CUE.collapses, 0.05], [CUE.unluckily, 0.035], [CUE.moreDancing, 0.06], [CUE.banned, 0.04]];
const kickAt = (f: number): V3 => {
  for (const [t0, k] of KICKS) {
    const n = f - s(t0);
    if (n >= 0 && n < 7) { const a = k * (1 - n / 7) * (n % 2 ? -1 : 1); return [a, a * 0.6, 0]; }
  }
  return [0, 0, 0];
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

/** camera of shot `id` at frame f (a shot keeps gliding a little past its own range, for crossfades) */
export const camAt = (id: number, f: number): Cam => {
  const sh = SHOTS[id - 1], u = glide((f - sh.a) / Math.max(1, sh.b - sh.a));
  const k = kickAt(f), p = lerp3(sh.from.pos, sh.to.pos, u);
  return { pos: [p[0] + k[0], p[1] + k[1], p[2]], look: lerp3(sh.from.look, sh.to.look, u), fov: lerp(sh.from.fov, sh.to.fov, u), roll: lerp(sh.from.roll, sh.to.roll, u) };
};

export type Dof = { cInf: number; focus?: (f: number) => V3 };
/** lens blur per shot (px at 1080 wide); focus = the camera's look point (the eyes of the subject) */
export const dofAt = (f: number): Dof => ({ cInf: shotAt(f).cInf });
