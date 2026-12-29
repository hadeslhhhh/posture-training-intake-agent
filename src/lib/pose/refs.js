// Reference poses for the form check, one per move: the skeleton MediaPipe Pose finds in the
// move's drawing (scripts/pose/extract_refs.py → refs.json). Two-step moves are checked against
// the end position (the "b" drawing), the one the user holds.
import REFS from "./refs.json";
import { JOINTS, MIN_VIS } from "./compare";

export function refFor(moveId) {
  const frame = REFS[`${moveId}-b`] ? `${moveId}-b` : REFS[moveId] ? moveId : null;
  const r = frame && REFS[frame];
  if (!r) return null;
  return { frame, world: r.world, lm: r.lm, aspect: r.a };
}

// How many of the 8 joints the drawing's skeleton shows clearly. Low = don't offer the check.
export function refQuality(ref) {
  if (!ref) return 0;
  return JOINTS.filter((j) => j.pts.every((i) => (ref.lm[i][2] ?? 0) >= MIN_VIS)).length;
}
