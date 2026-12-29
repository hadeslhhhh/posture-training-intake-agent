const labels = {
  searching: "Step into view alone and hold still.",
  multiple: "Start with just one person in view.",
  paused: "Tracking uncertain · scoring paused",
  lost: "Tracking lost · step into view alone and re-lock.",
  locked: "Person locked · background dimmed",
};
export default function TrackingBar({ fc }) {
  if (fc.status !== "running") return null;
  return <div className="flex items-center justify-between gap-3 py-2 text-sm">
    <span role="status">{labels[fc.tracking]}</span>
    <button type="button" onClick={fc.relock} className="shrink-0 rounded-full border px-3 py-2">Re-lock</button>
  </div>;
}
