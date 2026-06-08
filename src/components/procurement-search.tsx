"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Search, SlidersHorizontal } from "lucide-react";
import { ProcurementCard } from "@/components/procurement-card";
import { ProcurementCardSkeleton } from "@/components/ui/skeleton";
import type { SearchResponse } from "@/lib/eis/search";

interface Region {
  code: string;
  name: string;
}

interface SearchFilters {
  q: string;
  region: string;
  okpd2: string;
  minPrice: string;
  maxPrice: string;
  dateFrom: string;
  dateTo: string;
  customerInn: string;
  procedureType: string;
  include: string;
  exclude: string;
  sortBy: string;
  sortOrder: string;
}

const DEFAULT_FILTERS: SearchFilters = {
  q: "",
  region: "",
  okpd2: "",
  minPrice: "",
  maxPrice: "",
  dateFrom: "",
  dateTo: "",
  customerInn: "",
  procedureType: "",
  include: "",
  exclude: "",
  sortBy: "publish_date",
  sortOrder: "desc",
};

function buildParams(filters: SearchFilters, page: number) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.region) params.set("region", filters.region);
  if (filters.okpd2) params.set("okpd2", filters.okpd2);
  if (filters.minPrice) params.set("minPrice", filters.minPrice);
  if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.customerInn) params.set("customerInn", filters.customerInn);
  if (filters.procedureType) params.set("procedureType", filters.procedureType);
  if (filters.include) params.set("include", filters.include);
  if (filters.exclude) params.set("exclude", filters.exclude);
  params.set("sortBy", filters.sortBy);
  params.set("sortOrder", filters.sortOrder);
  params.set("page", String(page));
  params.set("pageSize", "20");
  return params;
}

export function ProcurementSearch() {
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(true);

  useEffect(() => {
    fetch("/api/v1/regions")
      .then((r) => r.json())
      .then(setRegions)
      .catch(() => {});
  }, []);

  const search = useCallback(
    async (pageNum: number) => {
      setLoading(true);
      setError(null);
      try {
        const params = buildParams(filters, pageNum);
        const res = await fetch(`/api/v1/procurements?${params}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Ошибка поиска");
        setResults(data);
        setPage(pageNum);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка поиска");
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  const exportCsv = () => {
    const params = buildParams(filters, 1);
    window.open(`/api/v1/procurements/export?${params}`, "_blank");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    search(1);
  };

  const updateFilter = (key: keyof SearchFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const inputClass =
    "w-full rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white";

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => updateFilter("q", e.target.value)}
              placeholder="Поиск по названию закупки..."
              className={`${inputClass} pl-10`}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-4 py-2.5 text-sm text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Фильтры
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "..." : "Найти"}
          </button>
        </div>

        {showFilters && (
          <div className="mt-4 grid gap-4 border-t border-zinc-100 pt-4 md:grid-cols-2 lg:grid-cols-3 dark:border-zinc-800">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">Регион</label>
              <select value={filters.region} onChange={(e) => updateFilter("region", e.target.value)} className={inputClass}>
                <option value="">Все регионы</option>
                {regions.map((r) => (
                  <option key={r.code} value={r.code}>{r.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">ОКПД2</label>
              <input value={filters.okpd2} onChange={(e) => updateFilter("okpd2", e.target.value)} placeholder="62.01" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">Тип процедуры</label>
              <select value={filters.procedureType} onChange={(e) => updateFilter("procedureType", e.target.value)} className={inputClass}>
                <option value="">Все типы</option>
                <option value="EA44">Электронный аукцион</option>
                <option value="EZK44">Запрос котировок</option>
                <option value="EOK44">Открытый конкурс</option>
                <option value="EZT44">Двухэтапный конкурс</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">Цена от (₽)</label>
              <input type="number" value={filters.minPrice} onChange={(e) => updateFilter("minPrice", e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">Цена до (₽)</label>
              <input type="number" value={filters.maxPrice} onChange={(e) => updateFilter("maxPrice", e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">ИНН заказчика</label>
              <input value={filters.customerInn} onChange={(e) => updateFilter("customerInn", e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">Включить слова</label>
              <input value={filters.include} onChange={(e) => updateFilter("include", e.target.value)} placeholder="строительство, IT" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-500">Исключить слова</label>
              <input value={filters.exclude} onChange={(e) => updateFilter("exclude", e.target.value)} placeholder="картридж" className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">Дата от</label>
                <input type="date" value={filters.dateFrom} onChange={(e) => updateFilter("dateFrom", e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">Дата до</label>
                <input type="date" value={filters.dateTo} onChange={(e) => updateFilter("dateTo", e.target.value)} className={inputClass} />
              </div>
            </div>
          </div>
        )}
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {loading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <ProcurementCardSkeleton key={i} />
          ))}
        </div>
      )}

      {!loading && results && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-zinc-500">
              Найдено: <strong className="text-zinc-900 dark:text-white">{results.total.toLocaleString("ru-RU")}</strong>
              {results.totalPages > 1 && <span> · стр. {results.page}/{results.totalPages}</span>}
            </p>
            {results.items.length > 0 && (
              <button
                onClick={exportCsv}
                className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            )}
          </div>

          <div className="space-y-3">
            {results.items.map((item) => (
              <ProcurementCard key={item.id} item={item} />
            ))}
          </div>

          {results.items.length === 0 && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <Search className="mx-auto h-10 w-10 text-zinc-300" />
              <p className="mt-4 text-zinc-500">Закупки не найдены</p>
              <p className="mt-1 text-sm text-zinc-400">Попробуйте изменить фильтры</p>
            </div>
          )}

          {results.totalPages > 1 && (
            <div className="flex justify-center gap-2 pt-2">
              <button
                disabled={page <= 1 || loading}
                onClick={() => search(page - 1)}
                className="rounded-lg border border-zinc-200 px-5 py-2 text-sm transition hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700"
              >
                ← Назад
              </button>
              <button
                disabled={page >= results.totalPages || loading}
                onClick={() => search(page + 1)}
                className="rounded-lg border border-zinc-200 px-5 py-2 text-sm transition hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700"
              >
                Вперёд →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
