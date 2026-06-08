"use client";

import { useState } from "react";
import { Bell, Search, Settings, Sparkles } from "lucide-react";
import { TelegramProvider, useTelegram } from "@/components/telegram/telegram-provider";
import { ProfileEditor } from "@/components/telegram/profile-editor";
import { MatchesList } from "@/components/telegram/matches-list";

type Tab = "matches" | "profile";

function Onboarding({ onComplete }: { onComplete: () => void }) {
  const { haptic } = useTelegram();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-600 text-3xl text-white shadow-lg shadow-blue-600/30">
        <Sparkles className="h-10 w-10" />
      </div>
      <h1 className="text-2xl font-bold">ЕИС 44-ФЗ</h1>
      <p className="tg-hint mt-2 max-w-xs text-sm">
        Мониторинг госзакупок с персональными фильтрами и уведомлениями
      </p>

      <div className="mt-8 w-full max-w-xs space-y-3 text-left">
        {[
          { icon: Settings, text: "Настройте регионы и ключевые слова" },
          { icon: Search, text: "Получайте подходящие закупки" },
          { icon: Bell, text: "Уведомления о новых тендерах" },
        ].map(({ icon: Icon, text }) => (
          <div key={text} className="tg-secondary-bg flex items-center gap-3 rounded-xl p-3">
            <Icon className="h-5 w-5 text-blue-600" />
            <span className="text-sm">{text}</span>
          </div>
        ))}
      </div>

      <button
        onClick={() => {
          haptic("medium");
          onComplete();
        }}
        className="tg-button mt-8 w-full max-w-xs rounded-xl py-3.5 text-sm font-semibold"
      >
        Начать настройку
      </button>
    </div>
  );
}

function TelegramApp() {
  const { user, initData, isReady, webApp } = useTelegram();
  const [tab, setTab] = useState<Tab>("matches");
  const [showOnboarding, setShowOnboarding] = useState(
    () => typeof window !== "undefined" && !localStorage.getItem("eis_onboarding_done")
  );

  const completeOnboarding = () => {
    localStorage.setItem("eis_onboarding_done", "1");
    setShowOnboarding(false);
    setTab("profile");
  };

  const isTelegramEnv = !!initData || !webApp;

  if (!isTelegramEnv && isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <p className="tg-hint text-sm">Откройте через Telegram Mini App</p>
      </div>
    );
  }

  if (showOnboarding) {
    return <Onboarding onComplete={completeOnboarding} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="tg-secondary-bg border-b border-black/5 px-4 py-3 dark:border-white/5">
        <h1 className="text-base font-bold">ЕИС 44-ФЗ</h1>
        {user && (
          <p className="tg-hint text-xs">
            {user.first_name} {user.last_name ?? ""}
          </p>
        )}
      </header>

      <main className="flex-1 overflow-y-auto">
        {tab === "matches" ? <MatchesList /> : <ProfileEditor />}
      </main>

      <nav className="tg-secondary-bg flex border-t border-black/5 dark:border-white/5">
        {([
          { id: "matches" as const, label: "Закупки", icon: Search },
          { id: "profile" as const, label: "Профиль", icon: Settings },
        ]).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 flex-col items-center gap-1 py-3 text-xs transition ${
              tab === id ? "text-blue-600" : "tg-hint"
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function TelegramPage() {
  return (
    <TelegramProvider>
      <TelegramApp />
    </TelegramProvider>
  );
}
