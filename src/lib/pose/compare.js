// Compare a user's pose with a move's reference pose (from the move's drawing).
//
// Both poses are MediaPipe Pose landmarks: 33 points, x and y from 0 to 1 across the image, plus a
// visibility score. Size and position are ignored; only angles count:
// - the inner angle at each elbow, shoulder, hip and knee (0-180 degrees), and
// - the direction of the trunk in the picture (hips to shoulders), so lying down and standing up
//   don't look the same.
// The user may face the other way from the drawing, so the pose is also compared mirrored
// (left and right swapped, trunk direction flipped) and the closer of the two is used.

// MediaPipe Pose landmark numbers.
export const L = {
  nose: 0, lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16,
  lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28,
};

// Each joint: the three points the angle is measured at (middle one is the joint).
export const JOINTS = [
  { id: "lElbow", part: "elbow", side: "left", pts: [L.lShoulder, L.lElbow, L.lWrist], weight: 0.6 },
  { id: "rElbow", part: "elbow", side: "right", pts: [L.rShoulder, L.rElbow, L.rWrist], weight: 0.6 },
  { id: "lShoulder", part: "shoulder", side: "left", pts: [L.lHip, L.lShoulder, L.lElbow], weight: 1 },
  { id: "rShoulder", part: "shoulder", side: "right", pts: [L.rHip, L.rShoulder, L.rElbow], weight: 1 },
  { id: "lHip", part: "hip", side: "left", pts: [L.lShoulder, L.lHip, L.lKnee], weight: 1.2 },
  { id: "rHip", part: "hip", side: "right", pts: [L.rShoulder, L.rHip, L.rKnee], weight: 1.2 },
  { id: "lKnee", part: "knee", side: "left", pts: [L.lHip, L.lKnee, L.lAnkle], weight: 1.2 },
  { id: "rKnee", part: "knee", side: "right", pts: [L.rHip, L.rKnee, L.rAnkle], weight: 1.2 },
];
const SWAP = { lElbow: "rElbow", rElbow: "lElbow", lShoulder: "rShoulder", rShoulder: "lShoulder", lHip: "rHip", rHip: "lHip", lKnee: "rKnee", rKnee: "lKnee" };

export const MIN_VIS = 0.5; // ignore points the model isn't sure it can see
export const JOINT_OK = 25; // degrees a joint may be off and still count as right
export const MATCH_SCORE = 0.8; // overall similarity needed for "correct"
const TRUNK_WEIGHT = 1.5;

const deg = (r) => (r * 180) / Math.PI;
const pt = (lm, i, aspect) => ({ x: lm[i][0] * aspect, y: lm[i][1], z: lm[i].length === 4 ? lm[i][2] : 0, v: lm[i].at(-1) });
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, v: Math.min(a.v, b.v) });

function inner(a, b, c) {
  const u = [a.x-b.x, a.y-b.y, a.z-b.z];
  const v = [c.x-b.x, c.y-b.y, c.z-b.z];
  const n = Math.hypot(...u) * Math.hypot(...v);
  if (!n) return null;
  const dot = u.reduce((sum, x, i) => sum + x*v[i], 0);
  return deg(Math.acos(Math.max(-1, Math.min(1, dot / n))));
}
/**
 * World points use [x,y,z,visibility] with aspect 1. Legacy image points use lm: 33 × [x, y, visibility]; aspect: image width / height (so a wide
 * camera frame doesn't squash the angles).
 */
export function features(lm, aspect = 1) {
  const p = (i) => pt(lm, i, aspect);
  const joints = {};
  for (const j of JOINTS) {
    const [a, b, c] = j.pts.map(p);
    joints[j.id] = { angle: inner(a, b, c), vis: Math.min(a.v, b.v, c.v) };
  }
  const hips = mid(p(L.lHip), p(L.rHip));
  const shoulders = mid(p(L.lShoulder), p(L.rShoulder));
  // Trunk direction: 0 = upright (shoulders straight above hips), 90 = lying with head to the right.
  const direction = { x: shoulders.x-hips.x, y: shoulders.y-hips.y, z: shoulders.z-hips.z };
  const trunk = { direction, angle: deg(Math.atan2(shoulders.x - hips.x, hips.y - shoulders.y)), vis: Math.min(hips.v, shoulders.v) };
  // How wide the shoulders look next to the trunk: small = side-on to the camera, large = facing it.
  const torso = Math.hypot(shoulders.x - hips.x, shoulders.y - hips.y);
  const span = torso ? Math.hypot(p(L.lShoulder).x - p(L.rShoulder).x, p(L.lShoulder).y - p(L.rShoulder).y) / torso : null;
  return { joints, trunk, span };
}

// Same pose seen from the other side: left and right swapped, trunk direction flipped.
function mirrored(f) {
  const joints = {};
  for (const [k, v] of Object.entries(f.joints)) joints[SWAP[k]] = v;
  return { ...f, joints, trunk: { ...f.trunk, direction: { ...f.trunk.direction, x: -f.trunk.direction.x }, angle: -f.trunk.angle } };
}

function scoreAgainst(user, ref) {
  const diffs = [];
  let sum = 0;
  let wsum = 0;
  for (const j of JOINTS) {
    const u = user.joints[j.id];
    const r = ref.joints[j.id];
    if (u.angle == null || r.angle == null || u.vis < MIN_VIS || r.vis < MIN_VIS) continue;
    const diff = u.angle - r.angle; // + = user's joint more open (straighter) than the picture
    diffs.push({ ...j, diff, user: u.angle, ref: r.angle });
    sum += j.weight * Math.max(0, 1 - Math.abs(diff) / 45);
    wsum += j.weight;
  }
  let trunkDiff = null;
  if (user.trunk.vis >= MIN_VIS && ref.trunk.vis >= MIN_VIS) {
    trunkDiff = inner(user.trunk.direction, {x:0,y:0,z:0}, ref.trunk.direction) ?? 180;
    sum += TRUNK_WEIGHT * Math.max(0, 1 - trunkDiff / 45);
    wsum += TRUNK_WEIGHT;
  }
  return { score: wsum ? sum / wsum : 0, diffs, trunkDiff, joints: diffs.length };
}

/**
 * Compare a user's pose with a reference pose.
 * Returns { score 0-1, match, hint, diffs, mirrored } or { score: 0, match: false, hint } when
 * too little of the body is visible.
 */
export function comparePose(userLm, refLm, { userAspect = 1, refAspect = 1 } = {}) {
  const ref = features(refLm, refAspect);
  const user = features(userLm, userAspect);
  const straight = scoreAgainst(user, ref);
  const flipped = scoreAgainst(mirrored(user), ref);
  const best = flipped.score > straight.score ? { ...flipped, mirrored: true } : { ...straight, mirrored: false };

  const needed = JOINTS.filter((j) => ref.joints[j.id].vis >= MIN_VIS).length;
  if (best.joints < Math.max(2, Math.ceil(needed * 0.6))) {
    return { score: 0, match: false, hint: "Step back so the camera can see your whole body.", diffs: best.diffs, mirrored: best.mirrored };
  }
  const worst = best.diffs.filter((d) => Math.abs(d.diff) > JOINT_OK).sort((a, b) => Math.abs(b.diff) * b.weight - Math.abs(a.diff) * a.weight);
  const trunkOff = best.trunkDiff != null && best.trunkDiff > 30;
  const match = best.score >= MATCH_SCORE && !worst.length && !trunkOff;
  // Undo the scoring swap before drawing or speaking about the user's own joints.
  const corrections = worst.map(d => best.mirrored
    ? { ...d, ...JOINTS.find(j => j.id === SWAP[d.id]) } : d);
  const errors = { joints: corrections.map(d => d.pts), trunk: trunkOff };
  return { score: best.score, match, errors, hint: match ? null : hintFor(corrections, best, user, ref), diffs: best.diffs, mirrored: best.mirrored };
}

// One short instruction for the biggest problem.
function hintFor(worst, best, user, ref) {
  if (best.trunkDiff != null && best.trunkDiff > 60) return "Get into the starting position shown in the picture.";
  if (ref.span != null && user.span != null && ref.span < 0.45 && user.span > 0.8) return "Turn so your side faces the camera, like the picture.";
  if (best.trunkDiff != null && best.trunkDiff > 30) return "Tilt your body to match the angle in the picture.";
  if (!worst.length) return "Almost there. Hold the position a little more like the picture.";
  const top = worst[0];
  // Both sides off the same way: one instruction for both.
  const pair = worst.find((d) => d !== top && d.part === top.part && Math.sign(d.diff) === Math.sign(top.diff));
  const side = pair ? "" : `${top.side} `;
  const name = pair ? { elbow: "elbows", shoulder: "arms", hip: "hips", knee: "knees" }[top.part] : { elbow: "elbow", shoulder: "arm", hip: "hip", knee: "knee" }[top.part];
  const more = top.diff > 0; // user's joint is straighter / more open than the picture
  switch (top.part) {
    case "knee":
    case "elbow":
      return more ? `Bend your ${side}${name} more.` : `Straighten your ${side}${name} a little.`;
    case "shoulder":
      return more ? `Bring your ${side}${name} closer to your body.` : `Raise your ${side}${name} higher, away from your body.`;
    case "hip":
      // Lying on the back or front (trunk near horizontal) with hips too bent: the hips are low.
      if (!more && Math.abs(Math.abs(ref.trunk.angle) - 90) < 35) return "Lift your hips higher.";
      return more ? `Bend more at your ${side}${name}.` : `Open up your ${side}${name}: bring your body and thigh further apart.`;
    default:
      return "Match the picture a little more closely.";
  }
}

// Both inputs must use metric world coordinates. Never interpret visibility as depth.
export function compareWorld(user, reference) {
  const valid = points => points?.length === 33 &&
    points.every(p => p?.length === 4 && p.every(Number.isFinite));
  if (!valid(user) || !valid(reference)) {
    return { score: 0, match: false, hint: "3D pose unavailable. Show your full body." };
  }
  return comparePose(user, reference);
}
