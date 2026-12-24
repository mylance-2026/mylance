"use client";

import { useEffect, useMemo, useState } from "react";
import { FolderSearch, Briefcase } from "lucide-react";
import { CATEGORIES } from "@/lib/site";
import { useDb } from "@/lib/demo/store";
import { SearchBox } from "@/components/search-box";
import { EmptyState, PageHeader } from "@/components/ui";
import { ProjectCard } from "@/components/cards";
import { Loading } from "@/components/guards";
import { Pager, pageCount, paginate, usePage } from "@/components/pager";

export default function Projects() {
  const db = useDb();
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [cat, setCat] = useState("");
  const [page, setPage] = usePage(`${qd}|${cat}`);
  useEffect(() => { const t = setTimeout(() => setQd(q), 250); return () => clearTimeout(t); }, [q]);
  const rows = useMemo(() => {
    const k = qd.trim().toLowerCase();
    return db.projects
      .filter((p) => p.status === "published" && (cat ? p.categorySlug === cat : true) && (!k || [p.title, p.description, ...p.skills].join(" ").toLowerCase().includes(k)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  }, [db, qd, cat]);
  const open = db.projects.filter((p) => p.status === "published");
  return (
    <>
      <PageHeader eyebrow="Open briefs" icon={Briefcase} title="Browse projects" subtitle="Open briefs from clients. Submit a proposal to get hired." />
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 py-5 md:py-10">
        <form role="search" onSubmit={(e) => e.preventDefault()} autoComplete="off" className="relative z-10 mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <label className="sr-only" htmlFor="pq">Search projects</label>
          <SearchBox id="pq" value={q} onChange={setQ} items={open.map((p) => ({ label: p.title, href: `/projects/${p.id}`, text: [p.title, p.description, ...p.skills].join(" ") }))} skills={open.flatMap((p) => p.skills)} ready={db.ready} placeholder="Search projects or skills" />
          <label className="sr-only" htmlFor="pc">Category</label>
          <select id="pc" value={cat} onChange={(e) => setCat(e.target.value)} className="input"><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
        </form>
        {!db.ready ? <Loading /> : rows.length === 0 ? (
          <EmptyState icon={FolderSearch} title={qd.trim() ? "We don't have that yet" : "No open projects"} body={qd.trim() ? `No open project matches "${qd.trim()}" right now.` : "Public projects posted by clients appear here for freelancers to bid on."} action={{ href: "/projects/new", label: "Post a project" }} />
        ) : (
          <>
            <ul className="grid gap-4 md:grid-cols-2">{paginate(rows, page).map((p) => <li key={p.id}><ProjectCard p={p} /></li>)}</ul>
            <Pager page={page} pages={pageCount(rows.length)} onPage={setPage} />
          </>
        )}
      </div>
    </>
  );
}
