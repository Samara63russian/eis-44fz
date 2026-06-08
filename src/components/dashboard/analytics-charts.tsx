"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getProcedureLabel } from "@/lib/format";

interface Analytics {
  stats: {
    total_procurements: string;
    total_organizations: string;
    total_contracts: string;
    total_value: string;
    avg_price: string;
    today_count: string;
    week_count: string;
  };
  byRegion: Array<{ region_name: string; count: string; total_price: string }>;
  byProcedure: Array<{ procedure_type: string; count: string }>;
  recentActivity: Array<{ date: string; count: string }>;
}

export function AnalyticsCharts() {
  const [data, setData] = useState<Analytics | null>(null);

  useEffect(() => {
    fetch("/api/v1/analytics")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const activityData = data.recentActivity.map((d) => ({
    date: d.date.slice(5),
    count: parseInt(d.count, 10),
  }));

  const regionData = data.byRegion.map((d) => ({
    name: d.region_name.length > 12 ? d.region_name.slice(0, 12) + "…" : d.region_name,
    count: parseInt(d.count, 10),
  }));

  const procedureData = data.byProcedure.map((d) => ({
    name: getProcedureLabel(d.procedure_type).slice(0, 16),
    count: parseInt(d.count, 10),
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Активность за 14 дней</CardTitle>
        </CardHeader>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={activityData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
              <YAxis tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                }}
              />
              <Line
                type="monotone"
                dataKey="count"
                stroke="#2563eb"
                strokeWidth={2}
                dot={{ fill: "#2563eb", r: 3 }}
                name="Закупок"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Топ регионов (30 дней)</CardTitle>
        </CardHeader>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={regionData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
              <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                }}
              />
              <Bar dataKey="count" fill="#6366f1" radius={[0, 4, 4, 0]} name="Закупок" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {procedureData.length > 0 && (
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Типы процедур (30 дней)</CardTitle>
          </CardHeader>
          <div className="flex flex-wrap gap-3">
            {procedureData.map((p) => (
              <div
                key={p.name}
                className="flex items-center gap-2 rounded-lg bg-zinc-50 px-4 py-2 dark:bg-zinc-800"
              >
                <span className="text-sm text-zinc-600 dark:text-zinc-400">{p.name}</span>
                <span className="text-sm font-bold text-blue-600">{p.count}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
