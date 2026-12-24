"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import type { PortfolioProject } from "@/lib/server/db";
import {
  deletePortfolioProjectAction,
  reorderPortfolioProjectsAction,
  togglePortfolioEnabledAction,
} from "@/lib/server/actions";
import DeleteButton from "@/components/admin/DeleteButton";
import { MobileCardList } from "@/components/admin/MobileCards";
import MobileProductCard from "@/components/admin/MobileProductCard";
import ClickableRow from "@/components/admin/ClickableRow";
import StopClick from "@/components/admin/StopClick";
import ToggleSwitch from "@/components/admin/ToggleSwitch";

const EDGE = 80; // px from the top/bottom of the screen where dragging starts to scroll the page

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Portfolio list whose order (= order on the Our Work page) can be dragged by the grip handle. */
export default function SortableProjects({
  projects,
  sortable,
}: {
  projects: PortfolioProject[];
  /** false while a search or status filter is on: a partial list can't be reordered meaningfully */
  sortable: boolean;
}) {
  const serverKey = projects.map((p) => p.id).join("|");
  const [local, setLocal] = useState({ key: serverKey, ids: projects.map((p) => p.id) });
  const [dragId, setDragId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [isSaving, startTransition] = useTransition();
  const idsRef = useRef<string[]>([]);

  // The server list changed (saved order, delete, filter): take its order again
  if (local.key !== serverKey) setLocal({ key: serverKey, ids: projects.map((p) => p.id) });

  const byId = new Map(projects.map((p) => [p.id, p]));
  const ordered = local.ids.map((id) => byId.get(id)).filter((p): p is PortfolioProject => !!p);

  const apply = (ids: string[]) => {
    idsRef.current = ids;
    setLocal({ key: serverKey, ids });
  };

  const save = (ids: string[], previous: string[]) => {
    setError(false);
    startTransition(async () => {
      try {
        await reorderPortfolioProjectsAction(ids);
      } catch {
        apply(previous);
        setError(true);
      }
    });
  };

  const startDrag = (e: React.PointerEvent, id: string) => {
    if (!sortable || isSaving || e.button !== 0) return;
    e.preventDefault();
    const start = local.ids;
    idsRef.current = start;
    setDragId(id);
    let x = e.clientX;
    let y = e.clientY;
    let frame = 0;

    const reorder = () => {
      const target = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-sort-id]");
      const overId = target?.dataset.sortId;
      if (!target || !overId || overId === id) return;
      const from = idsRef.current.indexOf(id);
      const to = idsRef.current.indexOf(overId);
      const { top, height } = target.getBoundingClientRect();
      // Only swap once the pointer passes the middle, so tall and short rows don't flicker
      if (from < 0 || to < 0 || (from < to ? y < top + height / 2 : y > top + height / 2)) return;
      apply(move(idsRef.current, from, to));
    };
    const tick = () => {
      const speed = y < EDGE ? y - EDGE : y > window.innerHeight - EDGE ? y - (window.innerHeight - EDGE) : 0;
      if (speed) {
        window.scrollBy(0, speed / 4);
        reorder();
      }
      frame = requestAnimationFrame(tick);
    };
    const onMove = (ev: PointerEvent) => {
      x = ev.clientX;
      y = ev.clientY;
      reorder();
    };
    const onEnd = (ev: PointerEvent) => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      setDragId(null);
      // Releasing after a drag must not count as a click on the row (which opens the editor)
      const swallow = (c: MouseEvent) => {
        c.stopPropagation();
        c.preventDefault();
      };
      window.addEventListener("click", swallow, true);
      setTimeout(() => window.removeEventListener("click", swallow, true), 0);
      if (ev.type === "pointercancel") apply(start);
      else if (idsRef.current.join("|") !== start.join("|")) save(idsRef.current, start);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    frame = requestAnimationFrame(tick);
  };

  const onKey = (e: React.KeyboardEvent, id: string) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    if (!sortable || isSaving) return;
    const from = local.ids.indexOf(id);
    const to = from + (e.key === "ArrowUp" ? -1 : 1);
    if (to < 0 || to >= local.ids.length) return;
    const next = move(local.ids, from, to);
    apply(next);
    save(next, local.ids);
  };

  const handle = (p: PortfolioProject) => (
    <button
      type="button"
      aria-label={`Reorder ${p.title}: drag, or press the up and down arrow keys`}
      title={sortable ? "Drag to reorder" : "Clear search and filters to reorder"}
      disabled={!sortable}
      onPointerDown={(e) => startDrag(e, p.id)}
      onKeyDown={(e) => onKey(e, p.id)}
      onClick={(e) => e.stopPropagation()}
      className="flex h-9 w-9 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-full text-ash transition-colors hover:bg-smoke hover:text-ink active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-30"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        {[5, 12, 19].map((cy) => (
          <g key={cy}>
            <circle cx="9" cy={cy} r="1.8" />
            <circle cx="15" cy={cy} r="1.8" />
          </g>
        ))}
      </svg>
    </button>
  );

  return (
    <div className={dragId ? "select-none" : undefined}>
      <p className="mb-3 text-xs text-ash" role="status">
        {error
          ? "Couldn't save the new order. Please try again."
          : isSaving
            ? "Saving order…"
            : sortable
              ? "Drag the ⠿ handle to change the order on the Our Work page."
              : "Clear search and filters to change the order."}
      </p>

      <MobileCardList>
        {ordered.map((project) => (
          <MobileProductCard
            key={project.id}
            id={project.id}
            name={project.title}
            image={project.image}
            editHref={`/admin/portfolio/${project.id}/edit`}
            subtitle={[project.client, project.year].filter(Boolean).join(" · ") || undefined}
            tags={project.tags.length > 0 ? project.tags.join(", ") : undefined}
            enabled={project.isEnabled}
            toggleAction={togglePortfolioEnabledAction}
            deleteAction={deletePortfolioProjectAction}
            noun="project"
            sortId={project.id}
            dragging={dragId === project.id}
            dragHandle={handle(project)}
          />
        ))}
      </MobileCardList>

      <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-sm shadow-ink/5 md:block">
        <table className="w-full min-w-[800px] text-left">
          <thead>
            <tr className="border-b border-ash/15 font-mono text-[10px] tracking-[0.08em] text-ash">
              <th className="w-12 px-2 py-3">
                <span className="sr-only">Order</span>
              </th>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Tags</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Year</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((project) => (
              <ClickableRow
                key={project.id}
                href={`/admin/portfolio/${project.id}/edit`}
                off={!project.isEnabled}
                sortId={project.id}
                className={dragId === project.id ? "!bg-signal/20" : ""}
              >
                <td className="px-2 py-3">{handle(project)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-smoke">
                      <Image src={project.image} alt={project.title} fill className="object-cover" />
                    </div>
                    <span className="font-mono text-xs font-semibold">{project.title}</span>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-ash">{project.tags.join(", ")}</td>
                <td className="px-4 py-3 font-mono text-xs text-ash">{project.client || "—"}</td>
                <td className="px-4 py-3 font-mono text-xs text-ash">{project.year || "—"}</td>
                <td className="px-4 py-3">
                  <ToggleSwitch
                    id={project.id}
                    initialEnabled={project.isEnabled}
                    action={togglePortfolioEnabledAction}
                  />
                </td>
                <td className="px-4 py-3">
                  <StopClick>
                    <div className="flex items-center justify-end gap-4">
                      <Link
                        href={`/admin/portfolio/${project.id}/edit`}
                        className="font-mono text-[11px] text-ink underline underline-offset-2 hover:text-signal"
                      >
                        Edit
                      </Link>
                      <DeleteButton
                        action={deletePortfolioProjectAction}
                        id={project.id}
                        confirmMessage={`Delete "${project.title}"? This can't be undone.`}
                      />
                    </div>
                  </StopClick>
                </td>
              </ClickableRow>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
