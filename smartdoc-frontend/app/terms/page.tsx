import type { Metadata } from "next";
import Link from "next/link";
import PublicShell from "@/components/layout/PublicShell";

export const metadata: Metadata = { title: "Ketentuan" };

/** Describes what the application really does. Legal wording still needs the owner's approval (T-202). */
export default function TermsPage() {
  return <PublicShell sky>
    <div className="wrap terms">
      <h1>Ketentuan</h1>
      <article className="panel stack stack--lg">
        <section><h2>Berkas Anda</h2><p>Berkas yang Anda unggah hanya dipakai untuk menjalankan alat yang Anda pilih. Unggah hanya berkas milik Anda, atau yang boleh Anda olah.</p></section>
        <section><h2>Tanpa akun</h2><p>Salinan berkas di server dihapus setelah hasilnya dikirim. Hasilnya tidak disimpan, jadi unduh sebelum meninggalkan halaman.</p></section>
        <section><h2>Dengan akun</h2><p>Hasil tersimpan sementara di riwayat dan bisa diunduh ulang sampai masa berlakunya habis. Setelah itu berkasnya dihapus, sedangkan catatannya tetap ada sampai Anda menghapusnya.</p></section>
        <section><h2>Data akun</h2><p>Kami menyimpan email, nama tampilan, catatan pemrosesan, dan tiket bantuan Anda. Admin tidak bisa membuka isi, nama, atau sandi berkas Anda.</p></section>
        <section><h2>Periksa hasilnya</h2><p>Konversi dan kompresi bisa sedikit mengubah tampilan dokumen. Simpan berkas aslinya, dan periksa hasil sebelum dipakai untuk hal penting.</p></section>
        <Link className="link" href="/register">Kembali ke pendaftaran</Link>
      </article>
    </div>
  </PublicShell>;
}
