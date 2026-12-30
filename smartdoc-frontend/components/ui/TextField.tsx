"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";

/** Text input with an optional leading icon; passwords get a show/hide control. */
export default function TextField({ type = "text", className = "", disabled, icon: Icon, ...props }: ComponentProps<"input"> & { icon?: LucideIcon }) {
  const [visible, setVisible] = useState(false);
  const mark = Icon && <Icon className="input-mark" size={20} aria-hidden="true" />;
  if (type !== "password") {
    const input = <input {...props} type={type} disabled={disabled} className={`input ${className}`} />;
    return mark ? <span className="input-marked">{mark}{input}</span> : input;
  }
  return <span className={`input-reveal${mark ? " input-marked" : ""}`}>
    {mark}
    <input {...props} type={visible ? "text" : "password"} disabled={disabled} className={`input ${className}`} />
    <button type="button" disabled={disabled} aria-label={visible ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>
      {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
    </button>
  </span>;
}
