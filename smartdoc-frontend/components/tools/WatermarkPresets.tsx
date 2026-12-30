"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createWatermarkPreset, deletePreset, listWatermarkPresets, type WatermarkPreset, type WatermarkPresetSettings } from "@/lib/api/presets";
import { Trash2 } from "lucide-react";
import { showToast } from "@/components/Toast";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import { ErrorText } from "@/components/ui/Notice";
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
  const [dialog, setDialog] = useState<"save" | "remove" | null>(null);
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
    inFlight.current = true; setBusy(true); setError("");
    try { await action(); } finally { inFlight.current = false; setBusy(false); }
  }

  const preset = presets?.find((item) => item.id === selected);
  const text = current.text.trim();
  const canSave = Boolean(name.trim()) && Boolean(text) && current.opacity >= 0.1 && current.opacity <= 0.8 && ANGLES.includes(current.angle as 45 | 0 | -45);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    await guard(async () => {
      const response = await createWatermarkPreset(name.trim(), { text, opacity: Math.round(current.opacity * 100) / 100, angle: current.angle as 45 | 0 | -45, color_hex: current.colorHex });
      if (isCompletedResponse(response) && response.data) { setName(""); setDialog(null); setSelected(response.data.id); showToast("success", `Preset "${response.data.name}" disimpan.`); await load(); }
      else setError(mutationFailure(response));
    });
  }

  async function remove() {
    if (!preset) return;
    await guard(async () => {
      const response = await deletePreset(preset.id);
      if (isCompletedResponse(response)) { setSelected(""); setDialog(null); showToast("success", "Preset dihapus."); await load(); }
      else setError(mutationFailure(response));
    });
  }

  const locked = disabled || busy;
  function open(next: "save" | "remove") { setError(""); setDialog(next); }
  return <section className="stack stack--sm" aria-label="Preset watermark">
    <div className="preset-row">
      <label className="field">Preset<select className="input" value={selected} disabled={locked || !presets} onChange={(event) => {
        setSelected(event.target.value);
        const next = presets?.find((item) => item.id === event.target.value);
        if (next) onApply(next.settings);
      }}>
        <option value="">{presets === null ? "Memuat preset…" : presets.length ? "Atur sendiri" : "Belum ada preset"}</option>
        {presets?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      {preset && <button type="button" className="icon-btn icon-btn--light icon-btn--danger" disabled={locked} aria-label={`Hapus preset ${preset.name}`} onClick={() => open("remove")}><Trash2 size={19} aria-hidden="true" /></button>}
    </div>
    <button type="button" className="link" disabled={locked || !text} onClick={() => open("save")}>Simpan pengaturan ini sebagai preset</button>
    {!dialog && <ErrorText>{error}</ErrorText>}
    <Modal open={dialog === "save"} onClose={busy ? undefined : () => setDialog(null)} aria-labelledby="preset-title">
      <form className="dialog" onSubmit={(event) => { event.stopPropagation(); void save(event); }} aria-busy={busy}>
        <h2 id="preset-title">Simpan preset</h2>
        <p className="muted">Teks, warna, kepekatan, dan arah disimpan. Sandi PDF tidak ikut.</p>
        <label className="field">Nama preset<input className="input" data-modal-autofocus maxLength={50} required value={name} disabled={busy} onChange={(event) => setName(event.target.value)} /><small>Paling banyak 10 preset.</small></label>
        <ErrorText>{error}</ErrorText>
        <div className="dialog__actions"><button type="button" className="btn btn--soft" disabled={busy} onClick={() => setDialog(null)}>Batal</button><button type="submit" className="btn" disabled={busy || !canSave}>{busy ? "Menyimpan…" : "Simpan preset"}</button></div>
      </form>
    </Modal>
    <ConfirmDialog open={dialog === "remove"} title={`Hapus preset "${preset?.name ?? ""}"?`} confirmLabel="Hapus preset" busyLabel="Menghapus…" danger busy={busy} error={error} onConfirm={() => void remove()} onClose={() => setDialog(null)}>
      <p>Dokumen yang sudah diproses tidak terpengaruh.</p>
    </ConfirmDialog>
  </section>;
}
