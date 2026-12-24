import Link from "next/link";
import { verifyAdminSession } from "@/lib/server/dal";
import { listPortfolioProjects } from "@/lib/server/db";
import MobileSearchBar from "@/components/admin/MobileSearchBar";
import DesktopSearch from "@/components/admin/DesktopSearch";
import SortableProjects from "./SortableProjects";

export default async function AdminPortfolioPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; state?: string }>;
}) {
  await verifyAdminSession();
  const { q = "", state: rawState = "all" } = await searchParams;
  const state = rawState === "active" || rawState === "inactive" ? rawState : "all";
  const needle = q.trim().toLowerCase();
  const allProjects = await listPortfolioProjects();
  const searched = needle
    ? allProjects.filter(
        (p) => p.title.toLowerCase().includes(needle) || (p.client ?? "").toLowerCase().includes(needle)
      )
    : allProjects;
  const projects = searched.filter((p) =>
    state === "active" ? p.isEnabled : state === "inactive" ? !p.isEnabled : true
  );
  const counts = {
    all: searched.length,
    active: searched.filter((p) => p.isEnabled).length,
    inactive: searched.filter((p) => !p.isEnabled).length,
  };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 md:mb-8">
        <h1 className="font-display text-[22px] font-black tracking-tight md:text-2xl md:font-semibold">Portfolio</h1>
        <Link
          href="/admin/portfolio/new"
          className="whitespace-nowrap rounded-full bg-signal px-4 py-2.5 font-mono text-xs font-semibold tracking-[0.06em] text-ink transition-transform hover:scale-[1.02] md:px-5"
        >
          <span className="md:hidden">+ Add</span>
          <span className="hidden md:inline">+ Add project</span>
        </Link>
      </div>

      <div className="mb-4 md:hidden">
        <MobileSearchBar searchHref="/admin/portfolio/search" placeholder="Search by project or client" q={q} keep={{ state: state === "all" ? "" : state }} filter={{ state, counts }} />
      </div>

      <DesktopSearch
        placeholder="Search by project or client name"
        q={q}
        hidden={{ state: state === "all" ? "" : state }}
        clearHref={state === "all" ? "/admin/portfolio" : `/admin/portfolio?state=${state}`}
      />

      {projects.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center shadow-sm shadow-ink/5">
          <p className="font-mono text-xs text-ash">No portfolio projects found.</p>
        </div>
      ) : (
        <SortableProjects projects={projects} sortable={!needle && state === "all"} />
      )}
    </div>
  );
}
