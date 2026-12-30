"use client";

import "./tokens.css";
import "./base.css";
import "./components.css";
import "./layouts.css";
import "./pages.css";
import ErrorScreen from "@/components/errors/ErrorScreen";
import type { PageErrorBoundaryProps } from "@/lib/page-errors";

export default function GlobalError({ retry, reset }: PageErrorBoundaryProps) {
  return <html lang="id"><head><title>Ada yang salah di sisi kami | SmartDoc</title></head><body>
    <ErrorScreen status={500} onRetry={retry ?? reset ?? (() => window.location.reload())} />
  </body></html>;
}
