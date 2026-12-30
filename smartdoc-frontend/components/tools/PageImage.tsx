import type { ReactNode } from "react";

/** One page thumbnail. Pages beyond the preview limit show an empty sheet instead of a broken image. */
export default function PageImage({ src, label, rotation = 0, children }: { src?: string; label: string; rotation?: number; children?: ReactNode }) {
  const style = rotation ? { transform: `rotate(${rotation}deg) scale(${rotation % 180 ? .74 : 1})` } : undefined;
  // Data and blob URLs from the preview service; next/image cannot optimise them.
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="thumb">{src ? <img src={src} alt={label} style={style} draggable={false} /> : <span className="thumb__blank" role="img" aria-label={`${label}, tanpa pratinjau`} />}{children}</span>;
}
