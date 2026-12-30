"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import StatePanel from "@/components/ui/StatePanel";
import { listAccounts } from "@/lib/api/admin";
import type { AccountGroup } from "@/lib/api/admin-types";
import { dateOnly } from "@/lib/format";
import { AdminPage, useAdminResource } from "./shared";

const groups: [AccountGroup | "", string][] = [["", "Semua"], ["inactive", "Nonaktif"], ["unverified", "Belum verifikasi"]];

export default function AdminUsers() {
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<AccountGroup | "">("");
  const [page, setPage] = useState(1);
  // Search while typing, once the typing pauses.
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(draft.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [draft]);
  const loader = useCallback(() => listAccounts(search, group, page), [search, group, page]);
  const resource = useAdminResource(loader);
  const { data, loading } = resource;
  const reset = () => { setDraft(""); setSearch(""); setGroup(""); setPage(1); };
  return <AdminPage title="Pengguna" resource={resource}>
    <div className="people-tools">
      <label className="input-search"><span className="sr-only">Cari nama atau email</span><Search size={19} aria-hidden="true" /><input className="input" type="search" name="search" maxLength={255} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Cari nama atau email" /></label>
      {data?.counts && <div className="chips" role="group" aria-label="Filter akun">{groups.map(([id, label]) => <button key={id || "all"} type="button" className="chip" aria-pressed={group === id} onClick={() => { setGroup(id); setPage(1); }}>{label} {data.counts![id || "all"].toLocaleString("id-ID")}</button>)}</div>}
    </div>
    {data && !data.items.length ? <StatePanel kind="lost" title="Tidak ada yang cocok" actions={<button type="button" className="btn btn--soft" onClick={reset}>Tampilkan semua</button>}><p>{search ? <>Tidak ada akun dengan nama atau email &ldquo;{search}&rdquo; di kelompok ini.</> : "Tidak ada akun di kelompok ini."}</p></StatePanel> : <>
      <ul className="people">{data?.items.map((account) => {
        const name = account.display_name?.trim();
        return <li key={account.id}><Link href={`/administration/users/${account.id}`}>
          <span className="people__initial" aria-hidden="true">{(name || account.email)[0].toUpperCase()}</span>
          <span className="file__text"><strong>{name || account.email}</strong>{name ? <small>{account.email}</small> : account.display_name !== undefined && <small>Nama belum diisi</small>}</span>
          <span className="people__badges">
            {account.role === "admin" && <span className="badge badge--blue">Admin</span>}
            {!account.email_verified && <span className="badge badge--amber">Belum verifikasi</span>}
            {!account.is_active && <span className="badge badge--red">Nonaktif</span>}
          </span>
          {account.created_at && <span className="people__date"><span>Daftar</span> {dateOnly(account.created_at)}</span>}
          <ChevronRight size={20} aria-hidden="true" />
        </Link></li>;
      })}</ul>
      {data && data.total > data.page_size && <Pagination page={page} totalItems={data.total} pageSize={data.page_size} noun="pengguna" loading={loading} onPageChange={setPage} />}
    </>}
  </AdminPage>;
}
