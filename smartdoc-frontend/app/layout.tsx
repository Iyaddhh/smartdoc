import type { Metadata, Viewport } from "next";
import "./tokens.css";
import "./globals.css";
import "./workspace.css";
import "./fields.css";
import "./page-layouts.css";
import "./mobile.css";
import { AuthProvider } from "@/lib/AuthContext";
import ToastContainer from "@/components/Toast";

export const metadata: Metadata = {
  title: "SmartDoc — Document Management System",
  description: "Platform terpadu untuk konversi, kompresi, pemisahan halaman, dan pengamanan dokumen berstandar profesional.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap"
        />
      </head>
      <body>
        <AuthProvider>
          {children}
          <ToastContainer />
        </AuthProvider>
      </body>
    </html>
  );
}
