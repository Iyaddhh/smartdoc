import { useId } from "react";

/** Sheet-shaped D with a folded corner. The same drawing is used by app/icon.svg. */
export function LogoMark({ size = 32 }: { size?: number }) {
  const id = useId();
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3f74ff" /><stop offset="1" stopColor="#1b34b0" /></linearGradient></defs>
    <path d="M22 5h11a27 27 0 0 1 0 54H14a6 6 0 0 1-6-6V19z" fill={`url(#${id})`} />
    <path d="M22 5v10a4 4 0 0 1-4 4H8z" fill="#8fd0fb" />
    <path d="M21 30h23M21 40h17" stroke="#fff" strokeWidth="5.500" strokeLinecap="round" />
  </svg>;
}

export default function Logo({ size = 32 }: { size?: number }) {
  return <><LogoMark size={size} />SmartDoc</>;
}
