import { ShieldCheck } from "lucide-react";

export default function GuestPrivacyNote({ result = false }: { result?: boolean }) {
  return <p className="guest-privacy-note"><ShieldCheck size={16} aria-hidden="true" />
    <span>Tanpa login atau riwayat. Salinan berkas di server dihapus setelah hasil dikirim.
      {result && " Unduh hasil sebelum mengosongkan atau meninggalkan halaman."}</span>
  </p>;
}
