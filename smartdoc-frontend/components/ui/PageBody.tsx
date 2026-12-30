import type { ReactNode } from "react";

/** Everything below the page heading: one white sheet, or `bare` for pages made of their own cards. */
export default function PageBody({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  return <div className={`page-body${bare ? " page-body--bare" : ""}`}>{children}</div>;
}
