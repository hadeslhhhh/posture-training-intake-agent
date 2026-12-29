import { AGENT_URL } from "@/lib/agentUrl";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

export const REPO_URL = "https://github.com/ac123000/posture-training-intake-agent";

const NAV = [
  { to: "/form-check", label: "3D Form", crumb: "form-check" },
  { to: "/", label: "Overview", end: true, crumb: "overview" },
  { to: "/playground", label: "Playground", crumb: "playground" },
  { to: "/evals", label: "Evals", crumb: "evals" },
  { to: "/architecture", label: "Architecture", crumb: "architecture" },
];

// Asks the server whether the agent is reachable (GET /api/intake reports if the key is set).
export function useAgentOnline() {
  const [online, setOnline] = useState(null);
  useEffect(() => {
    let alive = true;
    fetch(`${AGENT_URL}/api/intake`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setOnline(!!d?.key_set))
      .catch(() => alive && setOnline(false));
    return () => {
      alive = false;
    };
  }, []);
  return online;
}

export default function DevLayout({ title, crumbs = [], children, fullHeight = false }) {
  const { pathname } = useLocation();
  const online = useAgentOnline();
  useEffect(() => {
    document.title = title ? `${title} — Posture Training Intake Agent` : "Posture Training Intake Agent";
  }, [title]);
  const current = NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  return (
    <div className="flex min-h-screen bg-[#0a0a0b] font-dev text-[#e6e6e8] antialiased">
      <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 flex-col lg:flex border-r border-[#1f1f22] bg-[#0c0c0d]">
        <div className="flex h-14 items-center gap-2.5 whitespace-nowrap border-b border-[#1f1f22] px-4 font-devmono text-[12px] text-white">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#19e3ec]" />
          posture-training-intake-agent
        </div>
        <p className="px-4 pb-2 pt-6 font-devmono text-[11.5px] uppercase tracking-[0.18em] text-[#8a8a92]">Project</p>
        <nav className="flex flex-col">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn(
                  "border-l-2 px-4 py-2.5 text-[14px] transition-colors",
                  isActive ? "border-[#19e3ec] bg-[#18181b] text-white" : "border-transparent text-[#a1a1a8] hover:bg-[#141416] hover:text-white",
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-2 border-t border-[#1f1f22] px-4 py-5 font-devmono text-[11.5px] text-[#8f8f97]">
          <p className="flex items-center gap-2">
            <span className={cn("h-1.5 w-1.5 rounded-full", online === false ? "bg-[#f05252]" : "bg-[#3fd16b]")} />
            <span className={online === false ? "text-[#f05252]" : "text-[#3fd16b]"}>{online === false ? "agent offline" : "agent online"}</span>
          </p>
          <p>model: hosted LLM</p>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="block hover:text-white">repo: GitHub ↗</a>
        </div>
      </aside>

      <div className={cn("flex min-w-0 flex-1 flex-col", fullHeight && "lg:h-screen")}>
        <header className="sticky top-0 z-20 shrink-0 border-b border-[#1f1f22] bg-[#0a0a0b]/95 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
          <p className="truncate font-devmono text-[12.5px] text-[#a1a1a8]">
            <span className="hidden sm:inline">posture-training-intake-agent</span>
            <span className="text-[#7a7a82]"><span className="hidden sm:inline"> / </span>{current?.crumb}</span>
            {crumbs.map((c) => (
              <span key={c} className="text-[#7a7a82]"> / {c}</span>
            ))}
          </p>
          <div className="flex items-center gap-2">
            {current?.to !== "/playground" && (
              <Link to="/playground" className="hidden rounded-md bg-[#19e3ec] px-3.5 py-2 text-[13px] font-medium text-black hover:bg-[#5cecf2] sm:block">
                Open playground
              </Link>
            )}
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="whitespace-nowrap rounded-md border border-[#2a2a2e] px-3 py-2 text-[13px] text-[#e6e6e8] hover:border-[#3a3a40]">
              GitHub ↗
            </a>
          </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-[#1f1f22] px-2 lg:hidden" aria-label="Developer pages">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) => cn("whitespace-nowrap border-b-2 px-3 py-2.5 text-[13.5px]", isActive ? "border-[#19e3ec] text-white" : "border-transparent text-[#a1a1a8]")}
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
        </header>
        <main className={cn("min-w-0 flex-1", fullHeight && "lg:min-h-0")}>{children}</main>
      </div>
    </div>
  );
}

// Small colored type tag: CODE / LLM / AGENT / TOOL / INPUT / OUTPUT / SAFETY.
const TAG_STYLE = {
  CODE: "border-[#2f6b3f] text-[#5ee08a] bg-[#0f2116]",
  LLM: "border-[#1f6a70] text-[#3fe3ec] bg-[#0c1f21]",
  AGENT: "border-[#5b3f7d] text-[#c49bff] bg-[#1a1324]",
  TOOL: "border-[#5b3f7d] text-[#c49bff] bg-[#1a1324]",
  INPUT: "border-[#3a3a40] text-[#a1a1a8] bg-[#151517]",
  OUTPUT: "border-[#3a3a40] text-[#a1a1a8] bg-[#151517]",
  SAFETY: "border-[#7a2f2f] text-[#ff7a7a] bg-[#221111]",
};
export function Tag({ type, children, className }) {
  return (
    <span className={cn("inline-block whitespace-nowrap rounded border px-1.5 py-[1px] font-devmono text-[11px] uppercase tracking-[0.08em]", TAG_STYLE[type] || TAG_STYLE.INPUT, className)}>
      {children || type}
    </span>
  );
}

export const panel = "rounded-lg border border-[#232327] bg-[#121214]";
