"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import StatePanel from "@/components/ui/StatePanel";
import { listAccounts } from "@/lib/api/admin";
import { AdminPage, useAdminResource } from "./shared";

export default function AdminUsers() {
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [page, setPage] = useState(1);
  const loader = useCallback(() => listAccounts(search, page), [search, page]);
  const resource = useAdminResource(loader);
  const { data, loading } = resource;
  return <AdminPage title="Pengguna" resource={resource}>
    <form className="filters" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(draft.trim()); }}>
      <label className="input-search"><span className="sr-only">Cari email</span><Search size={19} aria-hidden="true" /><input className="input" type="search" name="search" maxLength={255} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Cari email" /></label>
      <button type="submit" className="btn btn--soft" disabled={loading}>Cari</button>
    </form>
    {data && !data.items.length ? <StatePanel kind="lost" title="Tidak ada yang cocok"><p>Tidak ada pengguna dengan email &ldquo;{search}&rdquo;.</p></StatePanel> : <>
      <table className="table table--cards"><caption className="sr-only">Daftar pengguna</caption><thead><tr><th>Email</th><th>Peran</th><th>Akun</th><th>Verifikasi email</th><th><span className="sr-only">Tindakan</span></th></tr></thead>
        <tbody>{data?.items.map((account) => <tr key={account.id}>
          <td className="cell-main"><strong>{account.email}</strong></td>
          <td>{account.role === "admin" ? "Admin" : "Pengguna"}</td>
          <td><span className={`badge${account.is_active ? " badge--green" : ""}`}>{account.is_active ? "Aktif" : "Nonaktif"}</span></td>
          <td>{account.email_verified ? "Terverifikasi" : "Belum terverifikasi"}</td>
          <td className="right"><Link className="btn btn--soft btn--sm" href={`/administration/users/${account.id}`} aria-label={`Kelola ${account.email}`}>Kelola</Link></td>
        </tr>)}</tbody></table>
      {data && <Pagination page={page} totalItems={data.total} pageSize={data.page_size} noun="pengguna" loading={loading} onPageChange={setPage} />}
    </>}
  </AdminPage>;
}
