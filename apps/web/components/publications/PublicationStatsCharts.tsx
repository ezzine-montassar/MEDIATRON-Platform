"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Publication } from "@/lib/data/types";
import { typeLabels } from "./PublicationRow";

const TYPE_COLORS: Record<Publication["type"], string> = {
  journal: "#0ea5b7",
  conference: "#6366f1",
  book_chapter: "#64748b",
  preprint: "#84cc16",
};

export function PublicationStatsCharts({ publications }: { publications: Publication[] }) {
  const byYear = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of publications) {
      if (p.year == null) continue;
      counts.set(p.year, (counts.get(p.year) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, count]) => ({ year: String(year), count }));
  }, [publications]);

  const byType = useMemo(() => {
    const counts = new Map<Publication["type"], number>();
    for (const p of publications) counts.set(p.type, (counts.get(p.type) ?? 0) + 1);
    return Array.from(counts.entries()).map(([type, count]) => ({
      type,
      name: typeLabels[type],
      count,
    }));
  }, [publications]);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-heading-3 text-card-foreground">Publications per Year</h2>
        <div className="mt-6 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byYear}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border" />
              <XAxis dataKey="year" tick={{ fontSize: 12 }} stroke="currentColor" className="text-muted-foreground" />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="currentColor" className="text-muted-foreground" />
              <Tooltip
                contentStyle={{ borderRadius: 8, fontSize: 13, border: "1px solid #e2e8f0" }}
                cursor={{ fill: "rgba(0,0,0,0.04)" }}
              />
              <Bar dataKey="count" name="Publications" fill="#0ea5b7" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-heading-3 text-card-foreground">Journal vs. Conference vs. Other</h2>
        <div className="mt-6 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={byType} dataKey="count" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={2}>
                {byType.map((entry) => (
                  <Cell key={entry.type} fill={TYPE_COLORS[entry.type]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 13, border: "1px solid #e2e8f0" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
