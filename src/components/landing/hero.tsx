import Link from "next/link";
import { Search, Bell, Smartphone, MessageCircle, Shield, Zap } from "lucide-react";

export function Hero() {
  return (
    <section className="gradient-hero relative overflow-hidden px-4 py-20 sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiMwMDAiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggIGQ9Ik0zNiAxOGMwIDMuMzE0LTIuNjg2IDYtNiA2cy02LTIuNjg2LTYtNiAyLjY4Ni02IDYtNiA2IDIuNjg2IDYgNnoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-50" />

      <div className="relative mx-auto max-w-5xl text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300">
          <Zap className="h-4 w-4" />
          Официальный SOAP API ЕИС · 44-ФЗ
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl lg:text-6xl dark:text-white">
          Госзакупки
          <span className="block bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            под вашим контролем
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
          Мониторинг закупок 44-ФЗ из ЕИС с персональными фильтрами,
          уведомлениями в Telegram и VK Teams. Точечный поиск по регионам
          и ключевым словам для каждого пользователя.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <a
            href="#search"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700"
          >
            <Search className="h-4 w-4" />
            Найти закупки
          </a>
          <Link
            href="/telegram"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-8 py-3.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
          >
            <Smartphone className="h-4 w-4" />
            Telegram Mini App
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { icon: Search, label: "Поиск" },
            { icon: Bell, label: "Алерты" },
            { icon: MessageCircle, label: "Telegram" },
            { icon: Smartphone, label: "Mini App" },
            { icon: Shield, label: "44-ФЗ" },
            { icon: Zap, label: "Real-time" },
          ].map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex flex-col items-center gap-2 rounded-xl border border-zinc-200/60 bg-white/60 p-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60"
            >
              <Icon className="h-5 w-5 text-blue-600" />
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
