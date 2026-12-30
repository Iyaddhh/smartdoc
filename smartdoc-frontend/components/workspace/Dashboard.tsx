"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import DownloadLink from "@/components/DownloadLink";
import { Availability, documentFile, documentName, Quota, RowsSkeleton } from "@/components/history/HistoryParts";
import FileSheet from "@/components/ui/FileSheet";
import PageBody from "@/components/ui/PageBody";
import StatePanel from "@/components/ui/StatePanel";
import ToolArt from "@/components/ui/ToolArt";
import { getDownloadUrl, listDocuments } from "@/lib/api/documents";
import { useAuth } from "@/lib/AuthContext";
import { formatBytes } from "@/lib/format";
import { toolName, tools } from "@/lib/tools";

type Recent = NonNullable<Awaited<ReturnType<typeof listDocuments>>["data"]>;

/** First page after login: every tool, then the four latest results. */
export default function Dashboard() {
  const { user } = useAuth();
  const [recent, setRecent] = useState<Recent | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => listDocuments({ page: 1, limit: 4 }).then((response) => {
    if (response.success && response.data) { setRecent(response.data); setFailed(false); } else setFailed(true);
  }), []);
  useEffect(() => { void load(); }, [load]);
  return <>
    <header className="page-head"><div><h1>Halo{user?.display_name ? `, ${user.display_name}` : ""}. Mau mengerjakan apa?</h1></div></header>
    <nav className="tool-strip" aria-label="Alat dokumen">{tools.map((tool) => <Link key={tool.id} href={tool.accountHref}><ToolArt tool={tool.id} />{tool.name}</Link>)}</nav>
    <PageBody><section aria-labelledby="recent-title">
      <div className="row row--between"><h2 id="recent-title">Hasil terakhir</h2>{recent && recent.items.length > 0 && <Link className="link" href="/riwayat-dokumen">Lihat semua riwayat</Link>}</div>
      {failed ? <StatePanel kind="failed" title="Riwayat belum bisa dimuat" role="alert" actions={<button type="button" className="btn" onClick={() => { setFailed(false); void load(); }}>Muat ulang</button>}><p>Hasil Anda tidak hilang. Koneksi ke server sedang bermasalah.</p></StatePanel>
        : !recent ? <RowsSkeleton />
          : !recent.items.length ? <div className="recent-empty">
              <div><h3>Belum ada hasil</h3><p>Berkas yang selesai diproses muncul di sini dan bisa diunduh ulang selama masih berlaku.</p><Link className="btn" href="/alat">Pilih alat</Link></div>
              <div className="recent-empty__art" aria-hidden="true"><FileSheet name="docx" width={76} /><FileSheet name="pdf" width={92} /><FileSheet name="xlsx" width={76} /></div>
            </div>
            : <ul className="recent-cards">{recent.items.map((document) => <li key={document.id}>
              <div className="recent-cards__art" aria-hidden="true"><FileSheet name={documentFile(document)} width={70} /></div>
              <div className="file__text"><strong title={documentName(document)}>{documentName(document)}</strong><small>{toolName(document.feature)}{document.output_size ? `, ${formatBytes(document.output_size)}` : ""}</small></div>
              <div className="row row--between"><Availability document={document} />
                {document.download_available && <DownloadLink className="btn btn--round" href={getDownloadUrl(document.id)} download={documentName(document)} aria-label={`Unduh ${documentName(document)}`} title="Unduh"><Download size={20} aria-hidden="true" /></DownloadLink>}</div>
            </li>)}</ul>}
      {recent?.history_quota && recent.items.length > 0 && <Quota used={recent.history_quota.used_bytes} limit={recent.history_quota.limit_bytes} />}
    </section></PageBody>
  </>;
}
