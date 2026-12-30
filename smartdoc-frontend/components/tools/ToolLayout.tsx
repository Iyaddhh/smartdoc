import type { FormEvent, ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { ErrorText } from "@/components/ui/Notice";
import { toolGuides } from "@/lib/tool-guides";
import type { ToolId } from "@/lib/tools";

/** First step of a tool: the drop area, with the steps that follow beside it. */
export function EmptyTool({ tool, guest, children, error }: { tool: ToolId; guest: boolean; children: ReactNode; error?: string | null }) {
  return <div className="empty-tool">
    <div className="stack">{children}<ErrorText>{error}</ErrorText></div>
    <aside className="panel stack" aria-label="Cara pakai">
      <h2>Cara pakai</h2>
      <ol className="steps">{toolGuides[tool].steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <PrivacyLine guest={guest} />
    </aside>
  </div>;
}

function PrivacyLine({ guest }: { guest: boolean }) {
  return <p className="privacy hint"><ShieldCheck size={17} aria-hidden="true" />{guest ? "Salinan di server dihapus setelah hasil dikirim." : "Hanya Anda yang bisa membuka hasilnya."}</p>;
}

export function WorkForm({ label, stage, children, submitLabel, disabled, locked, error, guest, onSubmit }: {
  label: string; stage: ReactNode; children: ReactNode; submitLabel: string; disabled: boolean; locked: boolean; error?: string | null; guest: boolean; onSubmit: () => void;
}) {
  return <form className="workbench" aria-label={label} onSubmit={(event: FormEvent) => { event.preventDefault(); if (!disabled && !locked) onSubmit(); }}>
    {stage}
    <div className="panel stack">
      <fieldset className="stack" disabled={locked}>{children}</fieldset>
      <ErrorText>{error}</ErrorText>
      <div className="action-bar"><button type="submit" className="btn btn--lg btn--block" disabled={disabled || locked}>{submitLabel}</button></div>
      <PrivacyLine guest={guest} />
    </div>
  </form>;
}

export function Options<T extends string>({ name, legend, value, options, onChange }: {
  name: string; legend: string; value: T; options: readonly { value: T; label: string; hint?: string }[]; onChange: (value: T) => void;
}) {
  return <fieldset><legend className="legend">{legend}</legend><div className="options">
    {options.map((option) => <label key={option.value} className="option"><input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} /><span>{option.label}{option.hint && <small>{option.hint}</small>}</span></label>)}
  </div></fieldset>;
}
