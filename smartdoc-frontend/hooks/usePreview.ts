"use client";
import { useCallback, useEffect, useState } from "react";
import { fetchFirstPagePreview } from "@/lib/api/documents";
import { getMergerDocInfo } from "@/lib/api/merger";
import { getPdfPageInfo } from "@/lib/api/pdf-pages";
import { getSplitDocumentInfo } from "@/lib/api/splitter";
import type { ApiResponse } from "@/lib/api/types";
import { getExtension, isImageFile } from "@/lib/file-validation";
import { previewGuestFile } from "@/lib/guest-api";
import type { ToolId } from "@/lib/tools";

export interface PagePreview { thumbnails: string[]; total: number }
export interface PreviewState { data: PagePreview | null; loading: boolean; error: string; retry: () => void }
type Source = File | string;

function load(tool: ToolId, guest: boolean, source: Source): Promise<ApiResponse<{ thumbnail?: string; thumbnails?: string[]; total_pages?: number }>> {
  // A string is an owned temporary result (FR-11); only PDF results have a page preview.
  if (typeof source === "string") return getPdfPageInfo(tool === "page_numbers" ? tool : "organizer", source);
  if (guest) return previewGuestFile(source);
  if (tool === "splitter") return getSplitDocumentInfo(source);
  if (tool === "merger") return getMergerDocInfo(source);
  if (tool === "organizer" || tool === "page_numbers") return getPdfPageInfo(tool, source);
  return fetchFirstPagePreview(source);
}

/** Page images for the chosen document. Responses for an earlier choice are ignored. */
export function usePreview(tool: ToolId, guest: boolean, source: Source | null): PreviewState {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ source: Source; attempt: number; data: PagePreview | null; error: string } | null>(null);
  // Rendering a large presentation only for a thumbnail is unnecessary and may exceed page limits.
  const skip = source instanceof File && tool === "compressor" && getExtension(source.name) === ".pptx";
  useEffect(() => {
    if (!source || skip) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let objectUrl: string | undefined;
    const finish = (data: PagePreview | null, error = "") => { if (active) setState({ source, attempt, data, error }); };
    if (source instanceof File && isImageFile(source.name)) {
      objectUrl = URL.createObjectURL(source);
      finish({ thumbnails: [objectUrl], total: 1 });
    } else {
      const run = (retries: number) => void load(tool, guest, source).then((response) => {
        if (!active) return;
        // The single preview slot can be busy for a moment, so wait a few times before reporting it.
        if (retries > 0 && response.httpStatus === 429) { timer = setTimeout(() => run(retries - 1), 1500); return; }
        const data = response.success ? response.data : null;
        const thumbnails = data?.thumbnails?.length ? data.thumbnails : data?.thumbnail ? [data.thumbnail] : [];
        const total = data?.total_pages ?? thumbnails.length;
        if (total > 0) finish({ thumbnails, total });
        else finish(null, response.error || response.message || "Pratinjau belum tersedia.");
      });
      run(4);
    }
    return () => { active = false; if (timer) clearTimeout(timer); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [source, tool, guest, attempt, skip]);
  const current = state && state.source === source && state.attempt === attempt ? state : null;
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { data: current?.data ?? null, loading: Boolean(source) && !skip && !current, error: current?.error ?? "", retry };
}
