import { ProcurementSearch } from "@/components/procurement-search";
import { StatsPanel } from "@/components/stats-panel";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                ЕИС 44-ФЗ
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                Поиск и мониторинг государственных закупок
              </p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/telegram"
                className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-300"
              >
                Telegram Mini App
              </a>
              <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-950 dark:text-green-300">
                SOAP getDocsIP
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <StatsPanel />
        </div>
        <ProcurementSearch />
      </main>

      <footer className="border-t border-zinc-200 py-6 dark:border-zinc-800">
        <div className="mx-auto max-w-7xl px-4 text-center text-xs text-zinc-400 sm:px-6">
          Данные из Единой информационной системы в сфере закупок (zakupki.gov.ru) · 44-ФЗ
        </div>
      </footer>
    </div>
  );
}
