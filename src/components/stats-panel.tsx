"use client";

import { useEffect, useState } from "react";
import { formatDateTime } from "@/lib/format";

interface Stats {
  total_procurements: string;
  total_organizations: string;
  total_contracts: string;
  latest_sync: string | null;
  regions_with_data: string;
}

export function StatsPanel() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/v1/stats")
      .then((r) => r.json())
      .then(setStats)
      .catch(() => {});
  }, []);

  if (!stats) return null;

  const cards = [
    {
      label: "Закупок 44-ФЗ",
      value: parseInt(stats.total_procurements, 10).toLocaleString("ru-RU"),
      color: "text-blue-600",
    },
    {
      label: "Заказчиков",
      value: parseInt(stats.total_organizations, 10).toLocaleString("ru-RU"),
      color: "text-emerald-600",
    },
    {
      label: "Контрактов",
      value: parseInt(stats.total_contracts, 10).toLocaleString("ru-RU"),
      color: "text-violet-600",
    },
    {
      label: "Регионов с данными",
      value: stats.regions_with_data,
      color: "text-orange-600",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <p className="text-sm text-zinc-500">{card.label}</p>
          <p className={`mt-1 text-2xl font-bold ${card.color}`}>{card.value}</p>
        </div>
      ))}
      {stats.latest_sync && (
        <p className="col-span-full text-xs text-zinc-400">
          Последняя синхронизация: {formatDateTime(stats.latest_sync)}
        </p>
      )}
    </div>
  );
}
