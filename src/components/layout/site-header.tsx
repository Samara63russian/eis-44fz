import Link from "next/link";
import { Search, Smartphone } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/80 bg-white/80 backdrop-blur-lg dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
            Е
          </div>
          <div>
            <span className="text-sm font-bold text-zinc-900 dark:text-white">ЕИС 44-ФЗ</span>
            <span className="hidden text-xs text-zinc-400 sm:block">Мониторинг закупок</span>
          </div>
        </Link>

        <nav className="flex items-center gap-1">
          <Link
            href="/#search"
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">Поиск</span>
          </Link>
          <Link
            href="/telegram"
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <Smartphone className="h-4 w-4" />
            <span className="hidden sm:inline">Telegram</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
