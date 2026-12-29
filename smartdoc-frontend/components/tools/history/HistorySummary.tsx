"use client";
import styles from "@/components/tools/tools.module.css";
import type { DocumentItem } from "@/lib/api/types";
import {
  Combine,
  FileOutput,
  Layers,
  ListOrdered,
  Minimize2,
  RotateCw,
  Scissors,
  ShieldCheck,
} from "lucide-react";

type ActiveTab = "" | DocumentItem["feature"];

interface Props {
  handleTabChange: (tab: ActiveTab) => void;
  allDocsCount: Record<string, number>;
  /** False until feature_counts arrived from the API; avoids showing a false zero. */
  countsLoaded?: boolean;
}

const SUMMARY_ITEMS = [
  { id: "", countKey: "total", label: "Total Arsip", icon: Layers, tone: "" },
  { id: "converter", countKey: "converter", label: "Converter", icon: FileOutput, tone: "cyan" },
  { id: "compressor", countKey: "compressor", label: "Compressor", icon: Minimize2, tone: "green" },
  { id: "splitter", countKey: "splitter", label: "Splitter", icon: Scissors, tone: "blue" },
  { id: "merger", countKey: "merger", label: "Merger", icon: Combine, tone: "cyan" },
  { id: "watermark", countKey: "watermark", label: "Watermark", icon: ShieldCheck, tone: "green" },
  { id: "organizer", countKey: "organizer", label: "Atur halaman PDF", icon: RotateCw, tone: "" },
  { id: "page_numbers", countKey: "page_numbers", label: "Nomor halaman", icon: ListOrdered, tone: "" },
] as const;

export default function HistorySummary({ handleTabChange, allDocsCount, countsLoaded = true }: Props) {
  return (<div className={`${styles.summaryGrid} ${styles.historySummary}`}>
    {SUMMARY_ITEMS.map(({ id, countKey, label, icon: Icon, tone }) => (
      <button
        key={countKey}
        type="button"
        className={["card", styles.summaryCard].join(" ")}
        onClick={() => handleTabChange(id)}
      >
        <span className={styles.summaryHeading}>
          <span className={["stat-icon", tone, styles.icon28].filter(Boolean).join(" ")}>
            <Icon size={13} aria-hidden="true" />
          </span>
          <span className={styles.captionMuted}>{label}</span>
        </span>
        <span className={styles.title17}>
          {countsLoaded ? allDocsCount[countKey] ?? 0 : "—"}{" "}
          <span className={styles.summaryCaption}>file</span>
        </span>
      </button>
    ))}
  </div>);
}
