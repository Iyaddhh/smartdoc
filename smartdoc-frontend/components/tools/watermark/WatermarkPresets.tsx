"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createWatermarkPreset, deletePreset, listWatermarkPresets, type WatermarkPreset, type WatermarkPresetSettings } from "@/lib/api/presets";
import { isCompletedResponse, mutationFailure } from "@/lib/success-feedback";

const ANGLES = [45, 0, -45] as const;

/** FR-11 MVP: per-account watermark presets. Passwords are never part of a preset. */
export default function WatermarkPresets({ current, onApply, disabled }: {
  current: { text: string; opacity: number; angle: number; colorHex: string };
  onApply: (settings: WatermarkPresetSettings) => void;
  disabled?: boolean;
}) {
  const [presets, setPresets] = useState<WatermarkPreset[] | null>(null);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    const response = await listWatermarkPresets();
    if (response.success && Array.isArray(response.data)) { setPresets(response.data); setError(""); }
    else setError(response.message || "Preset belum dapat dimuat.");
  }, []);
  useEffect(() => {
    let active = true;
    void listWatermarkPresets().then((response) => {
      if (!active) return;
      if (response.success && Array.isArray(response.data)) setPresets(response.data);
      else setError(response.message || "Preset belum dapat dimuat.");
    });
    return () => { active = false; };
  }, []);

  async function guard(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setStatus("");
    try { await action(); } finally { inFlight.current = false; setBusy(false); }
  }

  const preset = presets?.find((item) => item.id === selected);
  const text = current.text.trim();
  const canSave = Boolean(name.trim()) && Boolean(text) && current.opacity >= 0.1 && current.opacity <= 0.8 && ANGLES.includes(current.angle as 45 | 0 | -45);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    await guard(async () => {
      const response = await createWatermarkPreset(name.trim(), { text, opacity: Math.round(current.opacity * 100) / 100, angle: current.angle as 45 | 0 | -45, color_hex: current.colorHex });
      if (isCompletedResponse(response) && response.data) { setName(""); setSelected(response.data.id); setStatus(`Preset "${response.data.name}" disimpan.`); await load(); }
      else setError(mutationFailure(response));
    });
  }

  async function remove() {
    if (!preset || !window.confirm(`Hapus preset "${preset.name}"?`)) return;
    await guard(async () => {
      const response = await deletePreset(preset.id);
      if (isCompletedResponse(response)) { setSelected(""); setStatus("Preset dihapus."); await load(); }
      else setError(mutationFailure(response));
    });
  }

  const locked = disabled || busy;
  return <section className="watermark-presets" aria-labelledby="watermark-presets-title">
    <h4 id="watermark-presets-title">Preset watermark</h4>
    <div className="watermark-presets-row">
      <label>Preset<select value={selected} disabled={locked || !presets} onChange={(event) => setSelected(event.target.value)}>
        <option value="">{presets === null ? "Memuat preset…" : presets.length ? "Pengaturan manual" : "Belum ada preset"}</option>
        {presets?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button type="button" className="ui-button" disabled={locked || !preset} onClick={() => { if (preset) { onApply(preset.settings); setStatus(`Preset "${preset.name}" diterapkan.`); } }}>Terapkan</button>
      <button type="button" className="ui-button" disabled={locked || !preset} onClick={() => void remove()}>Hapus</button>
    </div>
    <form className="watermark-presets-row" onSubmit={(event) => void save(event)}>
      <label>Simpan pengaturan saat ini<input type="text" maxLength={50} value={name} placeholder="Nama preset" disabled={locked} onChange={(event) => setName(event.target.value)} aria-describedby="watermark-presets-hint" /></label>
      <button type="submit" className="ui-button" disabled={locked || !canSave}>Simpan preset</button>
    </form>
    <p id="watermark-presets-hint" className="field-hint">Maksimal 10 preset per akun. Kata sandi PDF tidak pernah disimpan.</p>
    <p role="status" className="field-hint">{status}</p>
    {error && <p role="alert" className="guest-error">{error}</p>}
  </section>;
}
