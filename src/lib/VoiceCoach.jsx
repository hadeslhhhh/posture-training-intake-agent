import { useCallback, useEffect, useRef, useState } from "react";

const synth = window.speechSynthesis;
const key = "kinetiq.englishVoice";
const patterns = {
  Female: /\b(female|samantha|karen|moira|tessa|victoria|ava|susan|zira|jenny|aria|serena|fiona|allison|sara|sandy|hazel|kate)\b/i,
  Male: /\b(male|daniel|alex|fred|tom|aaron|oliver|arthur|david|mark|guy|ryan|george|lee|rishi|evan|nathan|james)\b/i,
};
function saved() {
  try { return localStorage.getItem(key) || "Female"; } catch { return "Female"; }
}
export default function VoiceCoach({ enabled, active, move, cue, remaining, camera, result, correct }) {
  const [choice, setChoice] = useState(saved);
  const [voices, setVoices] = useState([]);
  const [error, setError] = useState("");
  const last = useRef(0);
  const current = useRef(null);
  const stop = useCallback(() => {
    if (current.current) {
      current.current = null;
      synth.cancel();
    }
  }, []);
  useEffect(() => {
    if (!synth) return;
    const load = () => setVoices(synth.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang)));
    load();
    synth.addEventListener("voiceschanged", load);
    return () => { synth.removeEventListener("voiceschanged", load); stop(); };
  }, [stop]);
  const find = value => voices.find(v => patterns[value]?.test(v.name) || v.voiceURI === value);
  const say = useCallback((text, value = choice) => {
    if (!synth || !window.SpeechSynthesisUtterance || !text) return;
    stop();
    const u = new SpeechSynthesisUtterance(text);
    const selected = voices.find(v => patterns[value]?.test(v.name) || v.voiceURI === value);
    if (selected || voices.length) u.voice = selected || voices[0];
    u.lang = u.voice?.lang || "en-US";
    u.rate = 0.97;
    setError("");
    current.current = u;
    u.onerror = () => {
      if (current.current === u) setError("Speech unavailable. Try Preview or select another English voice.");
    };
    synth.speak(u);
    last.current = Date.now();
  }, [choice, voices, stop]);
  const speak = useRef(say);
  useEffect(() => { speak.current = say; }, [say]);
  const on = enabled && active;
  useEffect(() => {
    if (on && move) speak.current(move);
    return stop;
  }, [on, cue, move, stop]);
  useEffect(() => {
    if (on && remaining === 3) speak.current("Three, two, one.");
  }, [remaining, on]);
  useEffect(() => {
    if (!camera) return;
    return stop;
  }, [camera, stop]);
  const hint = correct ? "Great form. Hold it there." : result?.hint;
  const countdown = remaining != null && remaining <= 3;
  useEffect(() => {
    if (!on || !camera || !hint || countdown) return;
    // Only announce stable changes, with space between instructions.
    const timer = setTimeout(() => speak.current(hint),
      Math.max(correct ? 150 : 900, last.current + (correct ? 2200 : 4500) - Date.now()));
    return () => clearTimeout(timer);
  }, [on, camera, hint, correct, countdown, cue, choice]);
  if (!synth || !window.SpeechSynthesisUtterance) return <p>Voice guidance unavailable in this browser.</p>;
  return <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
    <label>English voice{" "}
      <select className="max-w-[180px] rounded-lg border bg-white p-2" value={choice}
        onChange={e => {
          const value = e.target.value;
          setChoice(value);
          try { localStorage.setItem(key, value); } catch {}
          if (enabled) say("Hi! I'll guide your workout.", value);
        }}>
        {["Female","Male"].map(v => <option key={v} value={v}>{v} · {find(v)?.name || "default fallback"}</option>)}
        <optgroup label="All English voices">
          {voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
        </optgroup>
      </select>
    </label>
    <button type="button" className="rounded-full border px-4 py-2" onClick={() => say("Great form. Hold this position for three seconds.")}>Preview</button>
    {(error || !find(choice)) && <small role="status">{error || "Requested voice unavailable. Using default English."}</small>}
  </div>;
}
