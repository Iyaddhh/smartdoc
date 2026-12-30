import type { ToolId } from "@/lib/tools";

const arrow = { fill: "none", stroke: "var(--ink)", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const drawings: Record<ToolId, React.ReactNode> = {
  converter: <><path d="M4 6h18l8 8v28a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="var(--file-pdf)" /><path d="M45 6h18l8 8v28a3 3 0 0 1-3 3H45a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="var(--file-doc)" /><circle cx="36" cy="27" r="11" fill="#fff" /><path d="M31 27h10m-4-4l4 4-4 4" {...arrow} /></>,
  compressor: <><path d="M17 1h27l12 12v35a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="var(--art-muted)" /><path d="M17 22h13l7 7v19a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V25a3 3 0 0 1 3-3z" fill="var(--blue)" /><path d="M50 18l-9 9m0-7v7h7" {...arrow} /></>,
  merger: <><path d="M7 3h18l7 7v25a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="var(--file-xls)" /><path d="M47 3h14l7 7v25a3 3 0 0 1-3 3H47a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="var(--file-ppt)" /><path d="M25 12h18l9 9v27a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3z" fill="var(--file-pdf)" stroke="#fff" strokeWidth="2" /><path d="M37 26v12m-6-6h12" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" /></>,
  splitter: <><path d="M15 3h17v46H15a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="var(--file-pdf)" /><path d="M40 3h11l9 9v34a3 3 0 0 1-3 3H40z" fill="#e88b8b" /><path d="M36 1v50" stroke="var(--ink)" strokeWidth="2" strokeDasharray="4 4" /></>,
  organizer: <><rect x="5" y="9" width="24" height="34" rx="3" fill="var(--art-muted)" /><rect x="36" y="14" width="34" height="24" rx="3" fill="var(--blue)" /><path d="M12 5c10-6 24-5 34 4m1-7v8h-8" {...arrow} /></>,
  page_numbers: <><path d="M21 1h21l11 11v36a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="var(--art-muted)" /><circle cx="47" cy="40" r="11" fill="var(--blue)" stroke="#fff" strokeWidth="2" /><path d="M44.500 37l3-2v10" fill="none" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></>,
  watermark: <><path d="M21 1h21l11 11v36a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="var(--art-muted)" /><rect x="36" y="31" width="22" height="17" rx="4" fill="var(--ink)" stroke="#fff" strokeWidth="2" /><path d="M42 31v-4a5 5 0 0 1 10 0v4" fill="none" stroke="var(--ink)" strokeWidth="2.600" /></>,
};

export default function ToolArt({ tool, width = 72 }: { tool: ToolId; width?: number }) {
  return <svg width={width} height={Math.round(width * 52 / 72)} viewBox="0 0 72 52" aria-hidden="true" className="sheet">{drawings[tool]}</svg>;
}
