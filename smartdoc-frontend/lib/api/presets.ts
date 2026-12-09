import { apiFetch } from "./client";

export interface WatermarkPresetSettings { text: string; opacity: number; angle: 45 | 0 | -45; color_hex: string }
export interface WatermarkPreset { id: string; tool: "watermark"; name: string; settings: WatermarkPresetSettings; created_at: string }

export const listWatermarkPresets = () => apiFetch<WatermarkPreset[]>("/api/presets?tool=watermark");

export const createWatermarkPreset = (name: string, settings: WatermarkPresetSettings) => apiFetch<WatermarkPreset>("/api/presets", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ tool: "watermark", name, settings }),
});

export const deletePreset = (id: string) => apiFetch<null>(`/api/presets/${encodeURIComponent(id)}`, { method: "DELETE" });
