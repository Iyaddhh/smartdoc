import type { ReactNode } from "react";
import FileSheet from "@/components/ui/FileSheet";

export default function FileLine({ name, detail, children, width = 36, type }: { name: string; type?: string; detail?: ReactNode; children?: ReactNode; width?: number }) {
  return <div className="file">
    <FileSheet name={type || name} width={width} />
    <div className="file__text"><strong title={name}>{name}</strong>{detail && <small>{detail}</small>}</div>
    {children}
  </div>;
}
