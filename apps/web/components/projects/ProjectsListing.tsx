"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Project, ProjectStatus } from "@/lib/data/types";
import { FilterBar } from "@/components/ui/FilterBar";
import { PagedListing } from "@/components/ui/PagedListing";
import { ProjectFeatureCard } from "./ProjectFeatureCard";
import { researchAxesApi, membersApi } from "@/lib/api";
import type { FilterOption } from "@/lib/filters/types";
import {
  PROJECT_STATUS_OPTIONS,
  buildProjectFacets,
  buildProjectSelects,
  emptyProjectFilterState,
  isProjectFilterDirty,
  matchesProjectFilters,
  type ProjectFilterRow,
  type ProjectFilterState,
} from "@/lib/filters/projects";

const STATUS_VALUES = PROJECT_STATUS_OPTIONS.map((opt) => opt.value);

function toRow(project: Project): ProjectFilterRow {
  return {
    title: project.title,
    summary: project.summary,
    description: project.description,
    status: project.status,
    category: project.category,
    axisId: project.axisId,
    startYear: project.startYear,
    memberIds: project.members.map((m) => m.id),
    tags: project.tags,
  };
}

export function ProjectsListing({ projects }: { projects: Project[] }) {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const seededStatus =
    statusParam && STATUS_VALUES.includes(statusParam) ? (statusParam as ProjectStatus) : null;

  const baseline = useMemo<ProjectFilterState>(
    () => emptyProjectFilterState({ status: seededStatus }),
    [seededStatus],
  );
  const [state, setState] = useState<ProjectFilterState>(baseline);
  const patch = (next: Partial<ProjectFilterState>) => setState((prev) => ({ ...prev, ...next }));

  const [axisOptions, setAxisOptions] = useState<FilterOption[]>([]);
  const [memberOptions, setMemberOptions] = useState<FilterOption[]>([]);

  // Populate the axis/member dropdowns once — filtering itself is client-side
  // (same as every other public listing), so no per-keystroke refetch.
  useEffect(() => {
    researchAxesApi
      .list()
      .then((axes) => setAxisOptions(axes.map((a) => ({ value: a.id, label: a.short_title ?? a.title }))));
    membersApi
      .list()
      .then((members) =>
        setMemberOptions(members.map((m) => ({ value: m.id, label: `${m.first_name} ${m.last_name}`.trim() }))),
      );
  }, []);

  const rows = useMemo(() => projects.map(toRow), [projects]);
  const facets = useMemo(
    () => buildProjectFacets(rows, axisOptions, memberOptions),
    [rows, axisOptions, memberOptions],
  );

  const filtered = useMemo(
    () => projects.filter((project) => matchesProjectFilters(toRow(project), state)),
    [projects, state],
  );

  return (
    <div>
      <FilterBar
        search={state.search}
        onSearchChange={(v) => patch({ search: v })}
        searchPlaceholder="Search by title or description..."
        selects={buildProjectSelects(state, patch, facets)}
        isDirty={isProjectFilterDirty(state, baseline)}
        onReset={() => setState(baseline)}
      />

      {filtered.length === 0 ? (
        <p className="mt-16 text-body text-muted-foreground">No projects match your search.</p>
      ) : (
        <div className="mt-8">
          <PagedListing
            items={filtered}
            itemNoun="projects"
            ariaLabel="Projects pages"
            getKey={(project) => project.id}
            renderItem={(project) => <ProjectFeatureCard project={project} />}
          />
        </div>
      )}
    </div>
  );
}
