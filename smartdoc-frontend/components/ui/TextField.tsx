"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Text input; passwords get a show/hide control. */
export default function TextField({ type = "text", className = "", disabled, ...props }: ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  if (type !== "password") return <input {...props} type={type} disabled={disabled} className={`input ${className}`} />;
  return <span className="input-reveal">
    <input {...props} type={visible ? "text" : "password"} disabled={disabled} className={`input ${className}`} />
    <button type="button" disabled={disabled} aria-label={visible ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>
      {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
    </button>
  </span>;
}
