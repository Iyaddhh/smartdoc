import type { ComponentProps, ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import PageHeading from "@/components/ui/PageHeading";
import styles from "./tools.module.css";

export function ToolPage({ className = "", ...props }: ComponentProps<"div">) {
  return <div {...props} className={`animate-fade-in ${styles.page} ${className}`} />;
}

export function ToolHeader({ title, description, actions, align = "start" }: {
  title: string; description: string; actions?: ReactNode; align?: "start" | "end";
}) {
  return <div className={`page-header ${styles.header}`} data-align={align}>
    <PageHeading title={title} description={description} />
    {actions}
  </div>;
}

export function ToolStack({ gap = 16, className = "", ...props }: ComponentProps<"div"> & {
  gap?: 6 | 8 | 10 | 12 | 14 | 16 | 20 | 24 | 28 | 32;
}) {
  return <div {...props} data-gap={gap} className={`${styles.stack} ${className}`} />;
}

export function ToolResultHeader({ title, description, appearance = "round" }: {
  title: string; description: ReactNode; appearance?: "round" | "square";
}) {
  return <div className={styles.resultHeader} data-appearance={appearance}>
    <div className={styles.resultIcon}><CheckCircle2 size={appearance === "square" ? 24 : 22} aria-hidden="true" /></div>
    <div><h3>{title}</h3><p>{description}</p></div>
  </div>;
}
