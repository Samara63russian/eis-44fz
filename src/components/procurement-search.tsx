"use client";

import { useCallback, useEffect, useState } from "react";
import {
  formatDate,
  formatPrice,
  getProcedureLabel,
} from "@/lib/format";
import type { ProcurementSearchResult, SearchResponse } from "@/lib/eis/search";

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

export function ProcurementSearch() {
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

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
      params.set("page", String(pageNum));
      params.set("pageSize", "20");

      try {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    search(1);
  };

  const updateFilter = (key: keyof SearchFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="lg:col-span-3">
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Поиск по названию
            </label>
            <input
              type="text"
              value={filters.q}
              onChange={(e) => updateFilter("q", e.target.value)}
              placeholder="Ключевые слова, полнотекстовый поиск..."
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Регион
            </label>
            <select
              value={filters.region}
              onChange={(e) => updateFilter("region", e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            >
              <option value="">Все регионы</option>
              {regions.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              ОКПД2
            </label>
            <input
              type="text"
              value={filters.okpd2}
              onChange={(e) => updateFilter("okpd2", e.target.value)}
              placeholder="62.01"
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Тип процедуры
            </label>
            <select
              value={filters.procedureType}
              onChange={(e) => updateFilter("procedureType", e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            >
              <option value="">Все типы</option>
              <option value="EA44">Электронный аукцион</option>
              <option value="EZK44">Запрос котировок</option>
              <option value="EOK44">Открытый конкурс</option>
              <option value="EZT44">Двухэтапный конкурс</option>
              <option value="EOKOU44">Конкурс с ограниченным участием</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Цена от (₽)
            </label>
            <input
              type="number"
              value={filters.minPrice}
              onChange={(e) => updateFilter("minPrice", e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Цена до (₽)
            </label>
            <input
              type="number"
              value={filters.maxPrice}
              onChange={(e) => updateFilter("maxPrice", e.target.value)}
              placeholder="10000000"
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Дата от
            </label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => updateFilter("dateFrom", e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Дата до
            </label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => updateFilter("dateTo", e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              ИНН заказчика
            </label>
            <input
              type="text"
              value={filters.customerInn}
              onChange={(e) => updateFilter("customerInn", e.target.value)}
              placeholder="7707083893"
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Включить слова (через запятую)
            </label>
            <input
              type="text"
              value={filters.include}
              onChange={(e) => updateFilter("include", e.target.value)}
              placeholder="программное обеспечение, разработка"
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Исключить слова (через запятую)
            </label>
            <input
              type="text"
              value={filters.exclude}
              onChange={(e) => updateFilter("exclude", e.target.value)}
              placeholder="картридж, бумага"
              className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Поиск..." : "Найти закупки"}
          </button>
          <button
            type="button"
            onClick={() => {
              setFilters(DEFAULT_FILTERS);
              setResults(null);
            }}
            className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            Сбросить
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {results && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Найдено: <strong>{results.total.toLocaleString("ru-RU")}</strong> закупок
              {results.totalPages > 1 && (
                <span> · Страница {results.page} из {results.totalPages}</span>
              )}
            </p>
          </div>

          <div className="space-y-3">
            {results.items.map((item) => (
              <ProcurementCard key={item.id} item={item} />
            ))}
          </div>

          {results.items.length === 0 && (
            <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-zinc-500">Закупки не найдены. Попробуйте изменить фильтры.</p>
            </div>
          )}

          {results.totalPages > 1 && (
            <div className="flex justify-center gap-2">
              <button
                disabled={page <= 1 || loading}
                onClick={() => search(page - 1)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-zinc-700"
              >
                ← Назад
              </button>
              <button
                disabled={page >= results.totalPages || loading}
                onClick={() => search(page + 1)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-zinc-700"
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

function ProcurementCard({ item }: { item: ProcurementSearchResult }) {
  return (
    <article className="rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-700">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              44-ФЗ
            </span>
            {item.procedureType && (
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                {getProcedureLabel(item.procedureType)}
              </span>
            )}
            {item.regionName && (
              <span className="text-xs text-zinc-500">{item.regionName}</span>
            )}
          </div>

          <h3 className="mb-1 text-base font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
            {item.href ? (
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-blue-600 dark:hover:text-blue-400"
              >
                {item.name}
              </a>
            ) : (
              item.name
            )}
          </h3>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-500">
            <span>№ {item.regNumber}</span>
            {item.customerName && <span>{item.customerName}</span>}
            {item.customerInn && <span>ИНН {item.customerInn}</span>}
            {item.okpd2Codes.length > 0 && (
              <span>ОКПД2: {item.okpd2Codes.join(", ")}</span>
            )}
          </div>
        </div>

        <div className="shrink-0 text-right">
          <div className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            {formatPrice(item.maxPrice)}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {formatDate(item.publishDate)}
          </div>
          {item.endDate && (
            <div className="text-xs text-orange-600 dark:text-orange-400">
              до {formatDate(item.endDate)}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
