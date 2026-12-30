import { useId } from "react";

export type StateKind = "upload" | "work" | "done" | "failed" | "wait" | "empty" | "lost" | "locked" | "mail";
const outline = "M6 0h36l18 18v52a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6z";
const dashed = { stroke: "#8fa3c4", strokeWidth: 2, strokeDasharray: "5 5" };

function Badge({ color, path }: { color: string; path: string }) {
  return <><circle cx="54" cy="66" r="14" fill={color} stroke="#fff" strokeWidth="3" /><path d={path} fill="none" stroke="#fff" strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round" /></>;
}
const lines = <><path d="M12 24h20" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" /><path d="M12 36h36M12 45h36M12 54h30M12 63h18" stroke="#c3cedf" strokeWidth="3" strokeLinecap="round" /></>;
const fold = <path d="M42 0l18 18H46a4 4 0 0 1-4-4z" fill="#a9c4ff" />;
const page = <path d={outline} fill="#fff" stroke="#c4d2ea" strokeWidth="1.500" />;

/** The document drawn in its current state. Always paired with a visible heading. */
export default function StateArt({ kind, width = 118 }: { kind: StateKind; width?: number }) {
  const id = useId();
  if (kind === "mail") return <svg width={width} height={Math.round(width * 92 / 118)} viewBox="0 0 118 92" aria-hidden="true">
    <rect x="4" y="22" width="110" height="66" rx="9" fill="var(--blue)" /><path d="M22 4h74v50L59 74 22 54z" fill="#fff" stroke="#c4d2ea" strokeWidth="1.500" />
    <path d="M36 20h30" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" /><path d="M36 33h46M36 43h38" stroke="#c3cedf" strokeWidth="4" strokeLinecap="round" />
    <path d="M4 36l55 33 55-33v43a9 9 0 0 1-9 9H13a9 9 0 0 1-9-9z" fill="#3f6cf5" />
  </svg>;
  return <svg width={width} height={Math.round(width * 84 / 80)} viewBox="-10 -1 80 84" aria-hidden="true">
    {kind === "upload" && <>{page}{lines}{fold}<g className="art-lift"><Badge color="var(--blue)" path="M54 72V60m-5 5l5-5 5 5" /></g></>}
    {kind === "work" && <><defs><linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f74ff" stopOpacity="0" /><stop offset="1" stopColor="#3f74ff" stopOpacity=".55" /></linearGradient><clipPath id={`${id}c`}><path d={outline} /></clipPath></defs>
      {page}{lines}<g clipPath={`url(#${id}c)`}><rect className="art-scan" y="-26" width="60" height="26" fill={`url(#${id}s)`} /></g>{fold}</>}
    {kind === "done" && <>{page}{lines}{fold}<g className="art-pop"><Badge color="var(--ok)" path="M47.500 66l4.500 4.500 8-9" /></g></>}
    {kind === "failed" && <><path d="M6 0h36l18 18v34l-10 6-10-6-10 7-10-7-10 6-10-6V6a6 6 0 0 1 6-6z" fill="#fff" stroke="#e3b6c1" strokeWidth="1.500" />
      <path d="M12 24h20" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" /><path d="M12 36h36M12 45h24" stroke="#c3cedf" strokeWidth="3" strokeLinecap="round" />
      <path d="M42 0l18 18H46a4 4 0 0 1-4-4z" fill="#f3c3ce" /><Badge color="var(--bad)" path="M54 59.500v7M54 72v.200" /></>}
    {kind === "wait" && <><path d={outline} fill="#fff" {...dashed} />{lines}<Badge color="var(--warn)" path="M54 59v7.500l4.500 3" /></>}
    {kind === "empty" && <><path d={outline} fill="none" {...dashed} /><path d="M30 28v20M20 38h20" stroke="var(--blue)" strokeWidth="4" strokeLinecap="round" /></>}
    {kind === "lost" && <><path d={outline} fill="#fff" {...dashed} /><path d="M22 32a8.500 8.500 0 1 1 11 8c-2.500 1-3 2.500-3 5M30 54v.200" fill="none" stroke="var(--blue)" strokeWidth="4.500" strokeLinecap="round" /></>}
    {kind === "locked" && <>{page}{lines}{fold}<circle cx="54" cy="66" r="14" fill="var(--blue)" stroke="#fff" strokeWidth="3" /><rect x="48" y="64.500" width="12" height="8.500" rx="2" fill="#fff" /><path d="M50.500 64.500v-3a3.500 3.500 0 0 1 7 0v3" fill="none" stroke="#fff" strokeWidth="2.200" /></>}
  </svg>;
}
