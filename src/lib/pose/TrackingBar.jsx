import { MIN_VIS } from "./compare";

const labels = {
  searching: "Searching",
  multiple: "Multiple people · Not locked",
  paused: "Tracking paused",
  lost: "Lock lost · Tap to re-lock",
  locked: "Locked",
};

export default function TrackingBar({ fc, mirror = false }) {
  if (fc.status !== "running") return null;
  const locked = fc.tracking === "locked";
  const video = fc.videoRef.current;
  const w = video?.videoWidth || 640, h = video?.videoHeight || 480;
  const visible = i => fc.userLm?.[i]?.[2] >= MIN_VIS;
  const point = i => [fc.userLm[i][0]*w, fc.userLm[i][1]*h];
  const errors = locked ? fc.result?.errors : null;
  const joints = (errors?.joints || []).filter(ids => ids.every(visible));
  const trunk = errors?.trunk && [11,12,23,24].every(visible);
  const midpoint = (a,b) => point(a).map((v,i) => (v+point(b)[i])/2);
  const radius = Math.min(w,h)*.019;
  return <>
    {errors && <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox={`0 0 ${w} ${h}`} preserveAspectRatio={mirror ? "xMidYMid slice" : "xMidYMid meet"}>
      <g transform={mirror ? `translate(${w} 0) scale(-1 1)` : undefined}
        fill="none" strokeLinecap="round" strokeLinejoin="round">
        {[...joints.map(ids => ids.map(point)), ...(trunk ? [[midpoint(11,12), midpoint(23,24)]] : [])].map((path,i) =>
          <g key={i}>
            <polyline points={path.join(" ")} stroke="white" strokeWidth={radius*.75} />
            <polyline points={path.join(" ")} stroke="#e11d32" strokeWidth={radius*.46} />
          </g>)}
        {joints.map(([,i]) => <circle key={i} cx={point(i)[0]} cy={point(i)[1]} r={radius}
          stroke="white" strokeWidth={radius*.25} fill="#e11d32" />)}
      </g>
    </svg>}
    <button type="button" onClick={fc.relock} title="Tap to re-lock"
      className="absolute left-2 top-2 flex items-center gap-2 rounded-full bg-black/75 px-3 py-2 text-xs font-medium text-white">
      <span className="h-2 w-2 rounded-full" style={{background: locked ? "#51edb0" : "#ffc65b"}} />
      <span role="status">{labels[fc.tracking]}</span>
    </button>
  </>;
}
