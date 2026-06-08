import type { Metadata } from "next";
import Script from "next/script";

export const metadata: Metadata = {
  title: "ЕИС 44-ФЗ — Telegram",
  description: "Мониторинг госзакупок 44-ФЗ",
};

export default function TelegramLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Script
        src="https://telegram.org/js/telegram-web-app.js"
        strategy="beforeInteractive"
      />
      {children}
    </>
  );
}
