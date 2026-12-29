// Copies the MediaPipe vision WebAssembly runtime into public/mediapipe so the site serves it
// itself (no CDN). Runs before dev and build; the copied files are not committed.
import { copyFileSync, mkdirSync } from "node:fs";
const from = "node_modules/@mediapipe/tasks-vision/wasm";
mkdirSync("public/mediapipe", { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm", "vision_wasm_module_internal.js", "vision_wasm_module_internal.wasm"]) copyFileSync(`${from}/${f}`, `public/mediapipe/${f}`);
