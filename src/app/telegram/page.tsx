"use client";

import { useState } from "react";
import { TelegramProvider, useTelegram } from "@/components/telegram/telegram-provider";
import { ProfileEditor } from "@/components/telegram/profile-editor";
import { MatchesList } from "@/components/telegram/matches-list";

type Tab = "matches" | "profile";

function TelegramApp() {
  const { user } = useTelegram();
  const [tab, setTab] = useState<Tab>("matches");

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-base font-bold">ЕИС 44-ФЗ</h1>
        {user && (
          <p className="text-xs text-zinc-500">
            {user.first_name} {user.last_name ?? ""}
          </p>
        )}
      </header>

      <nav className="flex border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <button
          onClick={() => setTab("matches")}
          className={`flex-1 py-2.5 text-sm font-medium ${
            tab === "matches"
              ? "border-b-2 border-blue-600 text-blue-600"
              : "text-zinc-500"
          }`}
        >
          🔍 Мои закупки
        </button>
        <button
          onClick={() => setTab("profile")}
          className={`flex-1 py-2.5 text-sm font-medium ${
            tab === "profile"
              ? "border-b-2 border-blue-600 text-blue-600"
              : "text-zinc-500"
          }`}
        >
          ⚙️ Профиль
        </button>
      </nav>

      <main>
        {tab === "matches" ? <MatchesList /> : <ProfileEditor />}
      </main>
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
