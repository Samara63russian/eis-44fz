"use client";

import { useEffect, useState } from "react";
import { FileText, Users, Calendar, Banknote } from "lucide-react";
import { StatsSkeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/format";

interface Stats {
  total_procurements: string;
  total_organizations: string;
  total_contracts: string;
  total_value: string;
  avg_price: string;
  today_count: string;
  week_count: string;
}

export function KpiGrid() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/v1/analytics")
      .then((r) => r.json())
      .then((d) => setStats(d.stats))
      .catch(() => {});
  }, []);

  if (!stats) return <StatsSkeleton />;

  const cards = [
    {
      label: "Закупок 44-ФЗ",
      value: parseInt(stats.total_procurements, 10).toLocaleString("ru-RU"),
      sub: `+${stats.today_count} сегодня`,
      icon: FileText,
      color: "text-blue-600 bg-blue-50 dark:bg-blue-950",
    },
    {
      label: "За неделю",
      value: parseInt(stats.week_count, 10).toLocaleString("ru-RU"),
      sub: "новых извещений",
      icon: Calendar,
      color: "text-violet-600 bg-violet-50 dark:bg-violet-950",
    },
    {
      label: "Объём НМЦК",
      value: formatPrice(stats.total_value),
      sub: `средняя ${formatPrice(stats.avg_price)}`,
      icon: Banknote,
      color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950",
    },
    {
      label: "Заказчиков",
      value: parseInt(stats.total_organizations, 10).toLocaleString("ru-RU"),
      sub: `${parseInt(stats.total_contracts, 10).toLocaleString("ru-RU")} контрактов`,
      icon: Users,
      color: "text-orange-600 bg-orange-50 dark:bg-orange-950",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="group animate-fade-in rounded-xl border border-zinc-200/80 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-zinc-500">{card.label}</p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-zinc-400">{card.sub}</p>
            </div>
            <div className={`rounded-lg p-2.5 ${card.color}`}>
              <card.icon className="h-5 w-5" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
