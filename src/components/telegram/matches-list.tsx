"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDate, formatPrice, getProcedureLabel } from "@/lib/format";
import type { ProcurementSearchResult } from "@/lib/eis/search";
import { getAuthHeaders, useTelegram } from "./telegram-provider";

export function MatchesList() {
  const { initData } = useTelegram();
  const [items, setItems] = useState<ProcurementSearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!initData) return;
    setLoading(true);
    try {
      const res = await fetch("/api/v1/me/matches?page=1", {
        headers: getAuthHeaders(initData),
      });
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [initData]);

  useEffect(() => {
    load();
  }, [load]);

  if (!initData) return null;

  if (loading) {
    return <div className="p-4 text-center text-sm text-zinc-500">Поиск...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="p-4 text-center text-sm text-zinc-500">
        Нет подходящих закупок. Настройте профиль поиска.
      </div>
    );
  }

  return (
    <div className="space-y-3 p-4">
      <p className="text-sm text-zinc-500">
        Найдено: <strong>{total}</strong> закупок по вашему профилю
      </p>
      {items.map((item) => (
        <a
          key={item.id}
          href={item.href ?? "#"}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-xl border border-zinc-200 p-3 transition hover:border-blue-300 dark:border-zinc-700"
        >
          <p className="text-sm font-medium leading-snug">{item.name}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-zinc-500">
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {formatPrice(item.maxPrice)}
            </span>
            <span>{item.regionName}</span>
            <span>{formatDate(item.publishDate)}</span>
            <span>{getProcedureLabel(item.procedureType)}</span>
          </div>
        </a>
      ))}
    </div>
  );
}
