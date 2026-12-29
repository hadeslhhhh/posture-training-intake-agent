// Live form check: the phone or laptop camera, MediaPipe Pose Landmarker Full running in the
// browser, compared with the move's reference pose a few times a second.
//
// Nothing leaves the device: the camera frames go to the model in the page, not to a server.
// The model is fetched from Google the first time the check is opened; the
// WebAssembly runtime is served by this site.
import { useCallback, useEffect, useRef, useState } from "react";
import { compareWorld } from "./compare";
import { refFor } from "./refs";

// The WebAssembly runtime is copied from the npm package into public/mediapipe at build time.
const WASM_URL = `${import.meta.env.BASE_URL}mediapipe`;
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";

const COMPARE_EVERY_MS = 120; // ~8 checks a second is plenty for a held position
const SMOOTH_FRAMES = 5; // average the last few skeletons so the verdict doesn't flicker
const HOLD_MS = 1000; // matched this long in a row = "correct"

let landmarkerPromise = null; // one model per page, shared by every check
async function getLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks(WASM_URL);
      return PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
        runningMode: "VIDEO",
        numPoses: 1,
      });
    })().catch((e) => {
      landmarkerPromise = null;
      throw e;
    });
  }
  return landmarkerPromise;
}

function average(frames) {
  return frames[0].map((_, i) => {
    const pts = frames.map((f) => f[i]);
    return frames[0][i].map((_, k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);
  });
}

/**
 * useFormCheck(moveId)
 * start(): ask for the camera and begin checking. stop(): release the camera.
 * status: "idle" | "loading" | "running" | "denied" | "error" | "unsupported"
 * result: { score, match, hint } from compareWorld, or null before the first check
 * correct: true once the pose has matched for HOLD_MS in a row
 * userLm: the latest smoothed skeleton (33 × [x, y, visibility]) for drawing on the video
 * ref: the move's reference pose ({ frame, lm, aspect }) or null if this move has none
 */
export default function useFormCheck(moveId) {
  const videoRef = useRef(null);
  const generation = useRef(0);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const history = useRef([]);
  const matchedSince = useRef(0);
  const lastCompare = useRef(0);
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
  const [correct, setCorrect] = useState(false);
  const [userLm, setUserLm] = useState(null);
  const ref = refFor(moveId);

  const stop = useCallback(() => {
    generation.current++;
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    history.current = [];
    matchedSince.current = 0;
    setStatus("idle");
    setResult(null);
    setCorrect(false);
    setUserLm(null);
  }, []);

  const start = useCallback(async () => {
    if (!ref) return;
    if (!navigator.mediaDevices?.getUserMedia) return setStatus("unsupported");
    const token = ++generation.current;
    setStatus("loading");
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
      return setStatus(e?.name === "NotAllowedError" ? "denied" : "error");
    }
    if (token !== generation.current) return stream.getTracks().forEach(t => t.stop());
    streamRef.current = stream;
    const video = videoRef.current;
    video.srcObject = stream;
    await video.play().catch(() => {});
    let landmarker;
    try {
      landmarker = await getLandmarker();
    } catch {
      if (token !== generation.current) return;
      stop();
      return setStatus("error");
    }
    if (token !== generation.current) return;
    setStatus("running");

    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);
      const now = performance.now();
      if (now - lastCompare.current < COMPARE_EVERY_MS || video.readyState < 2) return;
      lastCompare.current = now;
      const out = landmarker.detectForVideo(video, now);
      const pose = out.landmarks?.[0];
      const world = out.worldLandmarks?.[0];
      if (!pose || !world) {
        history.current = [];
        matchedSince.current = 0;
        setUserLm(null);
        setCorrect(false);
        setResult({ score: 0, match: false, hint: "Step into the frame so the camera can see your whole body." });
        return;
      }
      const points = world.map((p, i) => [p.x, p.y, p.z, p.visibility ?? pose[i].visibility ?? 0]);
      history.current = [...history.current, points].slice(-SMOOTH_FRAMES);
      const r = compareWorld(average(history.current), ref.world);
      // The overlay still needs normalized screen coordinates.
      setUserLm(pose.map(p => [p.x, p.y, p.visibility ?? 0]));
      setResult(r);
      if (r.match) {
        if (!matchedSince.current) matchedSince.current = now;
        setCorrect(now - matchedSince.current >= HOLD_MS);
      } else {
        matchedSince.current = 0;
        setCorrect(false);
      }
    };
    loop();
  }, [ref, stop]);

  useEffect(() => stop, [stop, moveId]); // release the camera when the move changes or the page closes

  return { videoRef, start, stop, status, result, correct, userLm, ref, available: !!ref };
}
