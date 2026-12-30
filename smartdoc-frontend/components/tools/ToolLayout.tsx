import type { FormEvent, ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { ErrorText } from "@/components/ui/Notice";

/** First step of a tool: only the drop area is shown until a file is chosen. */
export function EmptyTool({ guest, children, error }: { guest: boolean; children: ReactNode; error?: string | null }) {
  return <div className="stack">{children}<ErrorText>{error}</ErrorText><PrivacyLine guest={guest} center /></div>;
}

function PrivacyLine({ guest, center = false }: { guest: boolean; center?: boolean }) {
  return <p className={`privacy hint${center ? " privacy--center" : ""}`}><ShieldCheck size={17} aria-hidden="true" />{guest ? "Salinan di server dihapus setelah hasil dikirim." : "Hanya Anda yang bisa membuka hasilnya."}</p>;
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
