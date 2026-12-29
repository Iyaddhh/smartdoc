"use client";

import FilePreviewDialog from "@/components/tools/upload/FilePreviewDialog";
import uploadStyles from "@/components/tools/upload/upload.module.css";

import { uploadLimits, validateUpload } from "@/lib/file-validation";
import { formatBytes } from "@/lib/format";

import { useClientReady } from "@/hooks/useClientReady";
import { fetchFirstPagePreview } from "@/lib/api";
import type { FileSelectionResult, UploadPreview } from "@/lib/upload-preview";
import {
  AlertCircle,
  FileText,
  Loader2,
  Maximize2,
  Upload,
  X
} from "lucide-react";
import { DragEvent, useEffect, useRef, useState, type ReactNode } from "react";

interface FileUploadProps {
  accept?: string;
  label?: string;
  description?: ReactNode;
  maxSizeMB?: number;
  allowLargePptx?: boolean;
  /** FR-12: validasi memakai batas Guest. */
  guest?: boolean;
  onFileSelected?: (file: File) => FileSelectionResult | Promise<FileSelectionResult>;
  onFilesSelected?: (files: File[]) => void;
  onFileClear?: () => void;
  onLoadingChange?: (loading: boolean) => void;
  disabled?: boolean;
  multiple?: boolean;
  previewFile?: typeof fetchFirstPagePreview;
}


export default function FileUpload({
  accept,
  label = "Unggah Dokumen",
  description = <><span className="desktop-only">Seret & lepas berkas ke sini atau klik untuk memilih</span><span className="mobile-only">Ketuk untuk memilih berkas</span></>,
  maxSizeMB = 50,
  allowLargePptx = false,
  guest = false,
  onFileSelected,
  onFilesSelected,
  onFileClear,
  onLoadingChange,
  disabled = false,
  multiple = false,
  previewFile = fetchFirstPagePreview,
}: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [allThumbnails, setAllThumbnails] = useState<string[]>([]);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loadingThumbnail, setLoadingThumbnail] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const mounted = useClientReady();

  // Zoom Modal State
  const [isZoomed, setIsZoomed] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const selectionVersion = useRef(0);
  const objectUrls = useRef(new Set<string>());
  const loadingCallback = useRef(onLoadingChange);

  useEffect(() => { loadingCallback.current = onLoadingChange; }, [onLoadingChange]);

  useEffect(() => {
    const urls = objectUrls.current;
    const version = selectionVersion;
    return () => {
      version.current++;
      loadingCallback.current?.(false);
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);


  const loadThumbnail = async (file: File, version: number, supplied?: UploadPreview | null) => {
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current.clear();
    setThumbnailUrl(null);
    setAllThumbnails([]);
    setTotalPages(1);

    // 1. If PDF, create direct Blob URL for native vector view
    if (ext === "pdf") {
      const blobUrl = URL.createObjectURL(file);
      objectUrls.current.add(blobUrl);
      setPdfBlobUrl(blobUrl);
    } else {
      setPdfBlobUrl(null);
    }

    // PPTX compression keeps the original package; rendering a full presentation
    // for a thumbnail is unnecessary and may hit PDF page limits.
    if (allowLargePptx && ext === "pptx") {
      setLoadingThumbnail(false);
      return;
    }

    // 2. Direct object URL for local image formats
    if (["jpg", "jpeg", "png", "gif"].includes(ext)) {
      const objUrl = URL.createObjectURL(file);
      objectUrls.current.add(objUrl);
      setThumbnailUrl(objUrl);
      setAllThumbnails([objUrl]);
      setTotalPages(1);
      return;
    }

    // 3. Fetch document thumbnails from the configured preview service.
    setLoadingThumbnail(true);
    setThumbnailUrl(null);
    setAllThumbnails([]);
    try {
      const res = supplied === undefined ? await previewFile(file) : { success: supplied !== null, data: supplied };
      if (version !== selectionVersion.current) return;
      if (res.success && res.data) {
        if (res.data.thumbnail) setThumbnailUrl(res.data.thumbnail);
        if (res.data.thumbnails && res.data.thumbnails.length > 0) {
          setAllThumbnails(res.data.thumbnails);
          setTotalPages(res.data.total_pages || res.data.thumbnails.length);
        } else if (res.data.thumbnail) {
          setAllThumbnails([res.data.thumbnail]);
          setTotalPages(1);
        }
      }
    } catch {
      // Fallback silently
    } finally {
      if (version === selectionVersion.current) setLoadingThumbnail(false);
    }
  };

  const handleFile = async (file: File) => {
    const version = ++selectionVersion.current;
    setIsValidating(true);
    onLoadingChange?.(true);
    setValidationError(null);

    try {
      const validation = await validateUpload(file, { accept, maxSizeMB, allowLargePptx, guest });
      if (version !== selectionVersion.current) return;
      setValidationError(validation.error || null);
      if (validation.valid) {
        const accepted = await onFileSelected?.(file);
        if (accepted === false || version !== selectionVersion.current) return;
        setSelectedFile(file);
        await loadThumbnail(file, version, accepted && typeof accepted === "object" ? accepted.preview : undefined);
      }
    } catch {
      if (version === selectionVersion.current) setValidationError("Berkas gagal dipilih. Silakan coba lagi.");
    } finally {
      if (version === selectionVersion.current) {
        setIsValidating(false);
        if (inputRef.current) inputRef.current.value = "";
        onLoadingChange?.(false);
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || isValidating) return;
    const droppedFiles = Array.from(e.dataTransfer.files);
    if (droppedFiles.length > 1 && !multiple && !onFilesSelected) {
      setValidationError("Pilih satu berkas saja.");
      return;
    }
    if (droppedFiles.length > 1 && onFilesSelected) {
      onFilesSelected(droppedFiles);
    } else if (droppedFiles.length > 0) {
      if (onFilesSelected && !onFileSelected) {
        onFilesSelected(droppedFiles);
      } else {
        handleFile(droppedFiles[0]);
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled || isValidating) return;
    const selectedFiles = e.target.files ? Array.from(e.target.files) : [];
    if (selectedFiles.length > 1 && onFilesSelected) {
      onFilesSelected(selectedFiles);
      if (inputRef.current) inputRef.current.value = "";
    } else if (selectedFiles.length === 1) {
      if (onFilesSelected && !onFileSelected) {
        onFilesSelected(selectedFiles);
        if (inputRef.current) inputRef.current.value = "";
      } else {
        handleFile(selectedFiles[0]);
      }
    }
  };

  const clearFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    selectionVersion.current++;
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current.clear();
    setIsValidating(false);
    setLoadingThumbnail(false);
    setIsZoomed(false);
    setTotalPages(1);
    setSelectedFile(null);
    setThumbnailUrl(null);
    setAllThumbnails([]);
    setPdfBlobUrl(null);
    setValidationError(null);
    if (inputRef.current) inputRef.current.value = "";
    onLoadingChange?.(false);
    onFileClear?.();
  };

  const handleOpenModal = () => {
    if (allThumbnails.length > 0 || thumbnailUrl || pdfBlobUrl) {
      setIsZoomed(true);
    }
  };

  const displayPages = allThumbnails.length > 0 ? allThumbnails : thumbnailUrl ? [thumbnailUrl] : [];
  const isPdf = selectedFile?.name.toLowerCase().endsWith(".pdf");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {isValidating ? (
        <div
          className="card animate-fade-in"
          style={{
            padding: "var(--card-padding)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            background: "var(--color-canvas-white)",
            border: "1px solid var(--color-ash)",
            borderRadius: "var(--radius-cards)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "50%",
              background: "var(--color-active-blue)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--color-electric-blue)",
            }}
          >
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
          </div>
          <div>
            <p style={{ fontSize: "var(--text-body-sm)", fontWeight: 500, color: "var(--color-midnight-ink)", margin: 0 }}>
              Memeriksa & Menyiapkan Dokumen...
            </p>
            <p style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)", marginTop: "2px", margin: 0 }}>
              Memvalidasi struktur berkas dan memuat konfigurasi
            </p>
          </div>
        </div>
      ) : selectedFile ? (
        <div
          className="card animate-fade-in"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            padding: "var(--card-padding)",
            cursor: "default",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* Page 1 Visual Thumbnail Box */}
          <div
            style={{
              width: 58,
              height: 72,
              borderRadius: "var(--radius-cardssmall)",
              background: "var(--color-paper-mist)",
              border: "1px solid var(--color-ash)",
              boxShadow: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              flexShrink: 0,
              overflow: "hidden",
              cursor: (thumbnailUrl || pdfBlobUrl) ? "pointer" : "default",
            }}
            onClick={handleOpenModal}
            title={(thumbnailUrl || pdfBlobUrl) ? "Klik untuk melihat pratinjau dokumen" : undefined}
          >
            {thumbnailUrl ? (
              <>
                <img
                  src={thumbnailUrl}
                  alt={`Halaman 1 - ${selectedFile.name}`}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    padding: "2px",
                  }}
                />
                {/* Hal 1 Badge */}
                <span
                  style={{
                    position: "absolute",
                    top: 2,
                    left: 2,
                    background: "color-mix(in srgb, var(--color-midnight-ink) 80%, transparent)",
                    color: "var(--color-canvas-white)",
                    fontSize: "var(--text-caption)",
                    fontWeight: 500,
                    padding: "1px 4px",
                    borderRadius: "var(--radius-inputs)",
                    lineHeight: 1,
                  }}
                >
                  Hal 1
                </span>
                <div
                  style={{
                    position: "absolute",
                    bottom: 2,
                    right: 2,
                    background: "color-mix(in srgb, var(--color-midnight-ink) 65%, transparent)",
                    color: "var(--color-canvas-white)",
                    borderRadius: "var(--radius-inputs)",
                    padding: "2px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Maximize2 size={9} />
                </div>
              </>
            ) : loadingThumbnail ? (
              <div
                className="skeleton"
                style={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "var(--text-caption)",
                  color: "var(--color-graphite)",
                  textAlign: "center",
                  padding: "4px",
                }}
              >
                <Loader2 size={12} className="animate-spin" aria-hidden="true" />
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                <FileText size={20} strokeWidth={1.5} style={{ color: "var(--color-electric-blue)" }} />
                <span style={{ fontSize: "var(--text-caption)", color: "var(--color-graphite)", fontWeight: 500 }}>Hal 1</span>
              </div>
            )}
          </div>

          {/* File Name & Status */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <p
              style={{
                fontWeight: 500,
                fontSize: "var(--text-body-sm)",
                color: "var(--color-midnight-ink)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {selectedFile.name}
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "3px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)" }}>
                {formatBytes(selectedFile.size)}
              </span>
              <span style={{ color: "var(--color-smoke)" }}>•</span>
              <span style={{ fontSize: "var(--text-caption)", color: "var(--clr-success)", fontWeight: 500, display: "flex", alignItems: "center", gap: "4px" }}>
                {totalPages > 1 ? `${totalPages} Halaman tersedia` : (thumbnailUrl || pdfBlobUrl) ? "Pratinjau siap" : "Berkas siap"}
              </span>
              {(thumbnailUrl || pdfBlobUrl) && (
                <button
                  type="button"
                  onClick={handleOpenModal}
                  className={uploadStyles.textAction}
                >
                  Buka Pratinjau Dokumen →
                </button>
              )}
            </div>
          </div>

          {/* Remove / Change File Button */}
          {!disabled && (
            <button
              type="button"
              className={["btn btn-secondary btn-sm", uploadStyles.roundIconAction].join(" ")}
              onClick={clearFile}
              title="Ganti berkas"
              aria-label={`Ganti berkas ${selectedFile.name}`}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div
          className={`dropzone ${isDragging ? "dragging" : ""}`}
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
          aria-disabled={disabled}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(event) => {
            if (!disabled && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => { e.preventDefault(); if (!disabled) setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          style={{
            opacity: disabled ? 0.6 : 1,
            cursor: disabled ? "not-allowed" : "pointer",
            borderColor: validationError ? "var(--clr-error-border)" : undefined,
          }}
        >
          <div className="dropzone-icon">
            <Upload size={38} strokeWidth={1.5} />
          </div>
          <p style={{ fontWeight: 500, fontSize: "var(--text-body)", color: "var(--color-midnight-ink)", marginBottom: "4px" }}>
            {label}
          </p>
          <p style={{ fontSize: "var(--text-body-sm)", color: "var(--color-graphite)" }}>
            {description}
          </p>
          {accept && (
            <p style={{ fontSize: "var(--text-caption)", color: "var(--color-graphite)", marginTop: "8px" }}>
              {allowLargePptx
                ? `PPTX maksimal ${Math.min(maxSizeMB, uploadLimits(guest).pptx)} MB; dokumen lain ${Math.min(maxSizeMB, uploadLimits(guest).doc)} MB; gambar ${Math.min(maxSizeMB, uploadLimits(guest).image)} MB`
                : `Maksimum ${maxSizeMB} MB`} · Format: {accept.replace(/\./g, "").replace(/,\s*/g, ", ").toUpperCase()}
            </p>
          )}
        </div>
      )}

      {validationError && (
        <div role="alert" className="alert alert-error animate-fade-in" style={{ padding: "12px 16px" }}>
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span>{validationError}</span>
        </div>
      )}

      <input
        ref={inputRef}
        aria-label={label}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        style={{ display: "none" }}
        disabled={disabled || isValidating}
      />

      {/* =========================================================================
          FULL-SCREEN PORTAL MODAL (Crisp Vector / Ultra-HD Lossless Preview)
          ========================================================================= */}
      {mounted && isZoomed && (displayPages.length > 0 || pdfBlobUrl) && (
        <FilePreviewDialog
          onClose={() => setIsZoomed(false)}
          selectedFile={selectedFile}
          isPdf={isPdf}
          pdfBlobUrl={pdfBlobUrl}
          displayPages={displayPages}
          loadingThumbnail={loadingThumbnail}
          onRefresh={() => { if (selectedFile) void loadThumbnail(selectedFile, selectionVersion.current); }}
        />
      )}
    </div>
  );
}
