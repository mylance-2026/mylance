"use client";

import { useEffect, useMemo, useState } from "react";
import { Users } from "lucide-react";
import { scores } from "@/lib/domain/ratings";
import { useDb } from "@/lib/demo/store";
import { EmptyState, PageHeader } from "@/components/ui";
import { FreelancerCard } from "@/components/cards";
import { Loading } from "@/components/guards";
import { Pager, pageCount, paginate, usePage } from "@/components/pager";

export default function Freelancers() {
  const db = useDb();
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [sort, setSort] = useState("name");
  const [page, setPage] = usePage(`${qd}|${sort}`);
  useEffect(() => { const t = setTimeout(() => setQd(q), 250); return () => clearTimeout(t); }, [q]);
  const rows = useMemo(() => {
    const k = qd.trim().toLowerCase();
    const score = scores(db.reviews);
    return db.users
      .filter((u) => u.isFreelancer && !u.suspended && u.headline && (!k || [u.name, u.headline, ...u.skills].join(" ").toLowerCase().includes(k)))
      .sort((a, b) => (sort === "rating" ? score(b.id) - score(a.id) : 0) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  }, [db, qd, sort]);
  return (
    <>
      <PageHeader eyebrow="Talent" icon={Users} title="Find freelancers" subtitle="Browse profiles by skill and experience. Profiles with a headline are listed." />
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 py-10">
        <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-6 flex flex-col gap-3 sm:flex-row"><label className="sr-only" htmlFor="fq">Search freelancers</label><input id="fq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, headline or skill" className="input sm:flex-1" /><label className="sr-only" htmlFor="fsort">Sort freelancers</label><select id="fsort" value={sort} onChange={(e) => setSort(e.target.value)} className="input sm:!w-44"><option value="name">Name: A to Z</option><option value="rating">Top rated</option></select></form>
        {!db.ready ? <Loading /> : rows.length === 0 ? (
          <EmptyState icon={Users} title="Our first freelancers are joining now" body="Profiles appear here as hand-picked freelancers complete them. Need someone now? Post your project and we will match you personally." action={{ href: "/projects/new", label: "Post your project" }} />
        ) : (
          <><ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{paginate(rows, page).map((f) => <li key={f.id}><FreelancerCard f={f} /></li>)}</ul><Pager page={page} pages={pageCount(rows.length)} onPage={setPage} /></>
        )}
      </div>
    </>
  );
}
