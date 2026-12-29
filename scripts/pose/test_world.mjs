import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareWorld } from "../../src/lib/pose/compare.js";
const refs = JSON.parse(readFileSync("src/lib/pose/refs.json"));
for (const [id, {world}] of Object.entries(refs)) {
  assert(compareWorld(world, world).match, id);
  const scaled = world.map(([x,y,z,v]) => [2*x+1,2*y-1,2*z+2,v]);
  assert(compareWorld(scaled,world).score > 0.999, id);
}
const bridge = refs["glute-bridge-b"].world;
const bent = structuredClone(bridge);
for (const i of [25,26]) bent[i][2] += 0.5;
assert(!compareWorld(bent,bridge).match);
assert(!compareWorld(undefined,bridge).match);
assert(!compareWorld(refs["glute-bridge-a"].world,bridge).match);
assert(!compareWorld(bridge.map(([x,y,z])=>[x,y,z,0]),bridge).match);
console.log(Object.keys(refs).length,"3D references passed, including depth and visibility checks");

const target = refs["band-chest-press-a"].world;
assert.deepEqual(compareWorld(target,target).errors, { joints: [], trunk: false });
const left = structuredClone(target);
left[25][2] += .6;
assert(compareWorld(left,target).errors.joints.some(ids => ids[1] === 25));
const right = left.map(([x,...rest]) => [-x,...rest]);
for (let i=11; i<33; i+=2) [right[i],right[i+1]] = [right[i+1],right[i]];
const mirrored = compareWorld(right,target);
assert(mirrored.mirrored);
assert(mirrored.errors.joints.some(ids => ids[1] === 26));
assert(!mirrored.errors.joints.some(ids => ids[1] === 25));
assert(compareWorld(target.map(([x,y,z,v]) => [x,-y,z,v]),target).errors.trunk);
console.log("Joint, trunk and mirrored marker checks passed");
