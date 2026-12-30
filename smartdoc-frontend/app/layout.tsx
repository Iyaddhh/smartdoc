import type { Metadata, Viewport } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import "./tokens.css";
import "./base.css";
import "./components.css";
import "./layouts.css";
import "./pages.css";
import { AuthProvider } from "@/lib/AuthContext";
import ResultHost from "@/components/Result";
import ToastContainer from "@/components/Toast";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const outfit = Outfit({ subsets: ["latin"], weight: "600", variable: "--font-outfit", display: "swap" });

export const metadata: Metadata = {
  title: { default: "SmartDoc: olah dokumen langsung dari browser", template: "%s | SmartDoc" },
  description: "Ubah format, perkecil, gabung, pisah, atur, dan kunci dokumen langsung dari browser.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5, viewportFit: "cover", themeColor: "#d3e0ff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id" className={`${jakarta.variable} ${outfit.variable}`}>
    <body>
      <AuthProvider>
        {children}
        <ToastContainer />
        <ResultHost />
      </AuthProvider>
    </body>
  </html>;
}
