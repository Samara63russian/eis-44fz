import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { SiteHeader } from "@/components/layout/site-header";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { AnalyticsCharts } from "@/components/dashboard/analytics-charts";
import { ProcurementSearch } from "@/components/procurement-search";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <SiteHeader />
      <Hero />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <KpiGrid />
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <AnalyticsCharts />
      </section>

      <section id="search" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Поиск закупок</h2>
          <p className="mt-1 text-zinc-500">
            Полнотекстовый поиск с фильтрами по региону, ОКПД2, цене и ключевым словам
          </p>
        </div>
        <ProcurementSearch />
      </section>

      <Features />

      <footer className="border-t border-zinc-200 py-8 dark:border-zinc-800">
        <div className="mx-auto max-w-7xl px-4 text-center text-sm text-zinc-400 sm:px-6">
          Данные из Единой информационной системы в сфере закупок (zakupki.gov.ru) · 44-ФЗ
        </div>
      </footer>
    </div>
  );
}
