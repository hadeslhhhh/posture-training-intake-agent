import TrackingBar from "../lib/pose/TrackingBar";
import VoiceCoach from "../lib/VoiceCoach";
import { useState } from "react";
import DevLayout from "./DevLayout";
import { LIBRARY } from "../lib/library";
import { refFor } from "../lib/pose/refs";
import useFormCheck from "../lib/pose/useFormCheck";

const moves = LIBRARY.filter(m => m.phase !== "release" && refFor(m.id));

export default function FormCheck() {
  const [id, setId] = useState("glute-bridge");
  const [voice, setVoice] = useState(true);
  const fc = useFormCheck(id);
  const active = ["loading", "running"].includes(fc.status);
  const messages = {
    idle: "Face the same direction as the illustration. Keep your whole body in view.",
    loading: "Starting camera and loading MediaPipe Full…",
    denied: "Allow camera access in your browser and try again.",
    unsupported: "Open this page on HTTPS or localhost in a camera-enabled browser.",
    error: "Camera or pose model unavailable. Check your device and retry.",
    running: fc.correct ? "Position matched. Hold it there." :
      fc.result?.match ? "Steady for one second…" : fc.result?.hint || "Finding your pose…",
  };
  return <DevLayout title="3D form check">
    <main className="mx-auto max-w-4xl space-y-5 px-5 py-8">
      <h1 className="text-3xl font-semibold">3D form check</h1>
      <select aria-label="Exercise" className="w-full rounded-xl border bg-white p-3"
        value={id} onChange={e => { fc.stop(); setId(e.target.value); }}>
        {moves.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
      <div className="flex flex-wrap items-center">
        <label><input type="checkbox" checked={voice} onChange={e => setVoice(e.target.checked)} /> Voice guidance</label>
        <VoiceCoach enabled={voice} active={active} cue={id} move={moves.find(m => m.id === id)?.name}
          camera={fc.status === "running"} result={fc.result} correct={fc.correct} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <img className="aspect-square w-full rounded-xl object-contain" src={`/art/moves/${fc.ref.frame}.webp`} alt="Target position" />
        <div className="relative">
          <video className="aspect-square w-full rounded-xl bg-slate-900 object-contain" ref={fc.videoRef} autoPlay muted playsInline />
          <canvas aria-hidden="true" ref={fc.maskRef} className="pointer-events-none absolute inset-0 h-full w-full rounded-xl object-contain" />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <button className="rounded-full bg-teal-800 px-6 py-3 text-white" onClick={active ? fc.stop : fc.start}>{active ? "Stop camera" : "Start camera"}</button>
        {fc.result && <strong>3D match · {Math.round(fc.result.score * 100)}%</strong>}
      </div>
      <TrackingBar fc={fc} />
      <p role="status">{messages[fc.status]}</p>
      <p className="text-sm opacity-70">MediaPipe Full processes camera frames on this device. The score estimates similarity to the illustration.</p>
    </main>
  </DevLayout>;
}
