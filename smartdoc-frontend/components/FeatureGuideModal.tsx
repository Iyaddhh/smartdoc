"use client";

import { useId } from "react";
import Modal from "@/components/ui/Modal";
import { useClientReady } from "@/hooks/useClientReady";
import {
  X,
  HelpCircle,
  BookOpen,
  AlertTriangle,
  Lightbulb,
  FileText,
  Layers,
  Scissors,
  Minimize2,
  ShieldAlert,
} from "lucide-react";
import { uploadLimits, type UploadLimits } from "@/lib/file-validation";

export type FeatureType = "converter" | "compressor" | "splitter" | "merger" | "watermark";

interface FeatureGuideContent {
  title: string;
  badge: string;
  tagline: string;
  icon: typeof FileText;
  steps: { title: string; desc: string }[];
  limits: { label: string; value: string; note?: string }[];
  tips: string[];
}

const buildGuides = (l: UploadLimits): Record<FeatureType, FeatureGuideContent> => ({
  converter: {
    title: "Document Converter",
    badge: "Konversi Antar Format",
    tagline: "Konversi dokumen ke format yang Anda perlukan. Tata letak hasil dapat berbeda, terutama pada PDF ke Word.",
    icon: FileText,
    steps: [
      {
        title: "Unggah Dokumen",
        desc: "Pilih atau seret berkas sumber (PDF, Word .docx, Excel .xlsx, PowerPoint .pptx, atau Gambar JPG/PNG).",
      },
      {
        title: "Pilih Format Tujuan",
        desc: "Tentukan format output yang diinginkan dari daftar opsi yang otomatis disesuaikan.",
      },
      {
        title: "Konversi & Unduh",
        desc: "Klik tombol 'Konversi Sekarang'. Berkas hasil siap diunduh (atau dikemas dalam arsip ZIP jika PDF banyak halaman diubah ke gambar).",
      },
    ],
    limits: [
      { label: "Dokumen Office (.docx, .xlsx, .pptx)", value: `Maksimal ${l.doc} MB` },
      { label: "Dokumen PDF (.pdf)", value: `Maksimal ${l.doc} MB & Maks 50 Halaman` },
      { label: "Berkas Gambar (.jpg, .jpeg, .png)", value: `Maksimal ${l.image} MB & Maks 10000px` },
      { label: "Kualitas Render Gambar", value: "Lossless PNG / JPG High Resolution (160 DPI)" },
    ],
    tips: [
      "Konversi dari PDF ke Word (.docx) bekerja paling optimal pada PDF dokumen digital berbasis teks.",
      "PDF hasil scan kamera/fisik belum dapat diekstrak menjadi teks yang bisa diedit.",
    ],
  },
  compressor: {
    title: "Document Compressor",
    badge: "Optimasi Ukuran",
    tagline: "Kecilkan ukuran file secara cerdas dengan menjaga ketajaman teks dan gambar tetap prima.",
    icon: Minimize2,
    steps: [
      {
        title: "Pilih Berkas",
        desc: "Unggah berkas PDF, Gambar (JPG/PNG), atau Dokumen Office yang ukurannya terlalu besar.",
      },
      {
        title: "Proses Optimasi Otomatis",
        desc: "Sistem secara cerdas menjalankan kompresi Ghostscript, kuantisasi pngquant, atau Pillow optimize.",
      },
      {
        title: "Lihat Rasio & Unduh",
        desc: "Lihat perbandingan ukuran sebelum vs sesudah dan persentase hemat ukuran, lalu unduh berkas.",
      },
    ],
    limits: [
      { label: "PowerPoint (.pptx)", value: `Maksimal ${l.pptx} MB` },
      { label: "Word, Excel / PDF", value: `Maksimal ${l.doc} MB (PDF maks 50 halaman)` },
      { label: "Batas Ukuran Gambar", value: `Maksimal ${l.image} MB & Maks 10000px` },
      { label: "Smart Protection", value: "Jika file asli sudah optimal, sistem aman mengembalikan file asli tanpa merusak kualitas." },
    ],
    tips: [
      "Kompresi gambar PNG menggunakan kuantisasi palet warna untuk memangkas ukuran hingga 70% tanpa blur.",
      "Kompresi PDF menyeimbangkan kompresi font vektor dan resolusi gambar internal menjadi 150 DPI standar web/arsip.",
      "PPTX menggunakan kompresi Seimbang: gambar dioptimalkan dengan mempertahankan resolusi dan transparansi. Warna atau detail gambar dapat sedikit berubah. Semua slide, teks, catatan, dan objek tetap dipertahankan.",
    ],
  },
  splitter: {
    title: "Document Splitter",
    badge: "Pemisah Halaman",
    tagline: "Ekstrak rentang halaman penting atau pecah dokumen menjadi beberapa bagian terpisah.",
    icon: Scissors,
    steps: [
      {
        title: "Unggah Dokumen",
        desc: "Unggah berkas PDF atau Word (.docx). Sistem akan menampilkan thumbnail seluruh halaman.",
      },
      {
        title: "Tentukan Mode Pemisahan",
        desc: "Pilih 'Ekstrak Rentang' (cth: 1-3, 5, 8-10), 'Interval Tetap' (cth: per 2 hal), atau 'Pecah Semua Halaman'.",
      },
      {
        title: "Pilih Format & Unduh",
        desc: "Pilih output PDF atau Word (.docx), lalu unduh berkas hasil ekstrak atau arsip ZIP berisi semua pecahan.",
      },
    ],
    limits: [
      { label: "Batas Ukuran Berkas", value: `Maksimal ${l.doc} MB` },
      { label: "Batas Halaman", value: "Maksimal 50 Halaman per dokumen" },
      { label: "Format Rentang", value: "Angka dipisah koma atau strip (cth: 1-4, 7, 9-12)" },
    ],
    tips: [
      "Gunakan pratinjau thumbnail visual di layar untuk memastikan nomor halaman yang ingin diekstrak sudah tepat.",
      "Mode 'Pecah Semua Halaman' akan mengemas setiap halaman menjadi file 1-halaman mandiri dalam 1 berkas ZIP.",
    ],
  },
  merger: {
    title: "Document Merger",
    badge: "Penggabung Dokumen",
    tagline: "Satukan berbagai dokumen dan gambar menjadi satu berkas PDF yang rapi dan terstruktur.",
    icon: Layers,
    steps: [
      {
        title: "Pilih Mode Penggabungan",
        desc: "Pilih mode 'Susun Antrean (Sequence)' untuk banyak file berurutan, atau mode 'Sisip Dokumen (Insert)'.",
      },
      {
        title: "Unggah & Atur Posisi",
        desc: "Unggah minimal 2 berkas. Atur urutan berkas pada antrean atau tentukan posisi halaman sisipan.",
      },
      {
        title: "Beri Judul & Gabungkan",
        desc: "Ketikkan judul kustom untuk berkas PDF Anda, klik 'Gabungkan Dokumen Sekarang', lalu unduh hasilnya.",
      },
    ],
    limits: [
      { label: "Format yang Didukung", value: "PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), JPG, PNG" },
      { label: "Jumlah Berkas", value: "Minimal 2 berkas sekaligus" },
      { label: "Batas Ukuran per Berkas", value: `Dokumen maks ${l.doc} MB, Gambar maks ${l.image} MB; total ${l.total} MB per proses` },
    ],
    tips: [
      "Anda dapat mencampur format berbeda sekaligus (misal: 1 DOCX + 2 Gambar JPG + 1 PDF) menjadi 1 PDF utuh.",
      "Gunakan mode 'Sisip Dokumen' jika Anda hanya ingin menyisipkan 1 surat/lampiran tepat setelah Halaman X di dokumen utama.",
    ],
  },
  watermark: {
    title: "Watermark & Security",
    badge: "Cap Air & Enkripsi",
    tagline: "Lindungi hak cipta dengan cap air teks dan kunci akses berkas dengan kata sandi enkripsi tingkat tinggi.",
    icon: ShieldAlert,
    steps: [
      {
        title: "Unggah Dokumen",
        desc: "Unggah berkas PDF atau Word (.docx) yang ingin diberi cap air atau diproteksi kata sandi.",
      },
      {
        title: "Atur Cap Air Visual",
        desc: "Ketikkan teks watermark (cth: 'DRAF', 'RAHASIA'), atur transparansi, sudut rotasi, ukuran font, dan warna.",
      },
      {
        title: "Atur Kata Sandi (Opsional)",
        desc: "Masukkan kata sandi rahasia untuk mengunci dokumen PDF dengan enkripsi AES-128 bit.",
      },
      {
        title: "Terapkan & Unduh",
        desc: "Klik 'Terapkan Proteksi & Unduh'. Dokumen hasil siap didistribusikan dengan aman.",
      },
    ],
    limits: [
      { label: "Format yang Didukung", value: "PDF (.pdf) dan Word (.docx)" },
      { label: "Batas Ukuran Berkas", value: `Maksimal ${l.doc} MB & Maks 50 Halaman` },
      { label: "Standar Enkripsi", value: "AES-128 bit standard (kompatibel dengan semua pembaca PDF)" },
    ],
    tips: [
      "Watermark teks dirender secara semi-transparan di latar belakang sehingga teks isi dokumen tetap terbaca jelas.",
      "Harap catat dan simpan kata sandi Anda dengan baik; dokumen terenkripsi tidak dapat dipulihkan jika kata sandi hilang.",
    ],
  },
});

interface FeatureGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  feature: FeatureType;
  /** FR-12: tools Guest menampilkan batas Guest. */
  guest?: boolean;
}

export default function FeatureGuideModal({ isOpen, onClose, feature, guest = false }: FeatureGuideModalProps) {
  const mounted = useClientReady();


  const titleId = useId();
  const descriptionId = useId();

  if (!mounted || !isOpen) return null;

  const content = buildGuides(uploadLimits(guest))[feature];
  const IconComponent = content.icon;

  const modalElement = (
    <Modal open={isOpen} onClose={onClose}
      aria-labelledby={titleId} aria-describedby={descriptionId}
      className="guide-modal-backdrop"
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "var(--color-backdrop)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: "16px",
        animation: "fadeIn 0.2s ease-out",
      }}
    >
      <div
        className="guide-modal-card card"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--color-canvas-white)",
          border: "1px solid var(--color-ash)",
          borderRadius: "var(--radius-cards)",
          width: "100%",
          maxWidth: "640px",
          padding: 0,
          minWidth: 0,
          maxHeight: "min(88dvh, calc(100dvh - 32px))",
          display: "flex",
          flexDirection: "column",
          boxShadow: "none",
          overflow: "hidden",
          animation: "scaleUp 0.22s ease-out",
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: "var(--guide-header-padding, 20px 24px)",
            flexShrink: 0,
            borderBottom: "1px solid var(--color-ash)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            background: "var(--color-canvas-white)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "var(--radius-cardssmall)",
                background: "var(--color-active-blue)",
                color: "var(--color-electric-blue)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <IconComponent size={22} />
            </div>
            <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <h3 id={titleId} style={{ fontSize: "var(--text-body-lg)", fontWeight: 500, color: "var(--color-midnight-ink)", margin: 0 }}>
                  {content.title}
                </h3>
                <span
                  style={{
                    fontSize: "var(--text-caption)",
                    fontWeight: 500,
                    padding: "2px 8px",
                    borderRadius: "var(--radius-full)",
                    background: "var(--clr-info-bg)",
                    color: "var(--clr-info)",
                    border: "1px solid var(--clr-info-border)",
                  }}
                >
                  {content.badge}
                </span>
              </div>
              <p id={descriptionId} style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", marginTop: "3px", margin: 0 }}>
                {content.tagline}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Tutup Panduan"
            data-modal-autofocus
            style={{
              flexShrink: 0,
              minWidth: 44,
              minHeight: 44,
              background: "transparent",
              border: "none",
              color: "var(--color-graphite)",
              cursor: "pointer",
              padding: "8px",
              borderRadius: "var(--radius-cardssmall)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.15s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--color-midnight-ink)";
              e.currentTarget.style.background = "var(--color-ash)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--color-graphite)";
              e.currentTarget.style.background = "transparent";
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div
          style={{
            padding: "var(--guide-body-padding, 24px)",
            minHeight: 0,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "24px",
          }}
        >
          {/* Section 1: Cara Pakai (Step by Step) */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
              <BookOpen size={16} color="var(--color-electric-blue)" />
              <h4 style={{ fontSize: "var(--text-body)", fontWeight: 500, color: "var(--color-midnight-ink)", margin: 0 }}>
                Cara Penggunaan
              </h4>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {content.steps.map((step, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    background: "var(--color-canvas-white)",
                    padding: "12px 16px",
                    borderRadius: "var(--radius-cardssmall)",
                    border: "1px solid var(--color-ash)",
                  }}
                >
                  <div
                    style={{
                      width: "22px",
                      height: "22px",
                      borderRadius: "50%",
                      background: "var(--color-midnight-ink)",
                      color: "var(--color-canvas-white)",
                      fontSize: "var(--text-caption)",
                      fontWeight: 500,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      marginTop: "1px",
                    }}
                  >
                    {idx + 1}
                  </div>
                  <div>
                    <h5 style={{ fontSize: "var(--text-body-sm)", fontWeight: 500, color: "var(--color-midnight-ink)", margin: 0 }}>
                      {step.title}
                    </h5>
                    <p style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", marginTop: "2px", margin: 0, lineHeight: 1.45 }}>
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 2: Batasan & Aturan Sistem */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
              <AlertTriangle size={16} color="var(--clr-warning)" />
              <h4 style={{ fontSize: "var(--text-body)", fontWeight: 500, color: "var(--color-midnight-ink)", margin: 0 }}>
                Batasan & Kapasitas Berkas
              </h4>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))",
                gap: "12px",
              }}
            >
              {content.limits.map((limit, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: "12px 16px",
                    borderRadius: "var(--radius-cardssmall)",
                    border: "1px solid var(--color-ash)",
                    background: "var(--color-canvas-white)",
                    boxShadow: "none",
                  }}
                >
                  <span style={{ fontSize: "var(--text-caption)", color: "var(--color-graphite)", fontWeight: 500, display: "block" }}>
                    {limit.label}
                  </span>
                  <span style={{ fontSize: "var(--text-body-sm)", color: "var(--color-midnight-ink)", fontWeight: 500, marginTop: "2px", display: "block" }}>
                    {limit.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Tips Tambahan */}
          {content.tips && content.tips.length > 0 && (
            <div
              style={{
                background: "var(--clr-info-bg)",
                border: "1px solid var(--clr-info-border)",
                borderRadius: "var(--radius-cardssmall)",
                padding: "16px 16px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Lightbulb size={16} color="var(--clr-info)" />
                <span style={{ fontSize: "var(--text-body-sm)", fontWeight: 500, color: "var(--color-midnight-ink)" }}>
                  Tips & Rekomendasi
                </span>
              </div>
              <ul style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "4px" }}>
                {content.tips.map((tip, idx) => (
                  <li key={idx} style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", lineHeight: 1.5 }}>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: "var(--guide-footer-padding, 16px 24px)",
            flexShrink: 0,
            borderTop: "1px solid var(--color-ash)",
            background: "var(--color-canvas-white)",
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
          }}
        >
          <button
            onClick={onClose}
            className="btn btn-primary"
            style={{
              padding: "8px 20px",
              fontSize: "var(--text-body-sm)",
              fontWeight: 500,
              borderRadius: "var(--radius-cardssmall)",
            }}
          >
            Mengerti & Tutup
          </button>
        </div>
      </div>
    </Modal>
  );

  return modalElement;
}

export function GuideButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Panduan & Batasan"
      onClick={onClick}
      className="btn-guide-trigger"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        padding: "8px 16px",
        fontSize: "var(--text-body-sm)",
        fontWeight: 500,
        color: "var(--color-graphite)",
        background: "var(--color-canvas-white)",
        border: "1px solid var(--color-ash)",
        borderRadius: "var(--radius-buttons)",
        cursor: "pointer",
        transition: "all 0.15s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = "var(--color-electric-blue)";
        e.currentTarget.style.borderColor = "var(--color-electric-blue)";
        e.currentTarget.style.background = "var(--color-active-blue)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = "var(--color-graphite)";
        e.currentTarget.style.borderColor = "var(--color-ash)";
        e.currentTarget.style.background = "var(--color-canvas-white)";
      }}
    >
      <HelpCircle size={15} />
      <span>Panduan<span className="desktop-only"> & Batasan</span></span>
    </button>
  );
}
