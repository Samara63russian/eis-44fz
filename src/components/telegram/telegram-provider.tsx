"use client";

import { createContext, useContext, useEffect, useState } from "react";

interface TelegramWebApp {
  ready: () => void;
  expand: () => void;
  close: () => void;
  initData: string;
  initDataUnsafe: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
    };
  };
  themeParams: Record<string, string>;
  colorScheme: "light" | "dark";
  HapticFeedback?: {
    impactOccurred: (style: string) => void;
    notificationOccurred: (type: string) => void;
  };
  MainButton: {
    text: string;
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
    setText: (text: string) => void;
    enable: () => void;
    disable: () => void;
    showProgress: (leaveActive?: boolean) => void;
    hideProgress: () => void;
    isVisible: boolean;
  };
  BackButton: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
    isVisible: boolean;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp };
  }
}

interface TelegramContextValue {
  webApp: TelegramWebApp | null;
  initData: string;
  user: TelegramWebApp["initDataUnsafe"]["user"] | null;
  isReady: boolean;
  haptic: (type?: "light" | "medium" | "success" | "error") => void;
}

const TelegramContext = createContext<TelegramContextValue>({
  webApp: null,
  initData: "",
  user: null,
  isReady: false,
  haptic: () => {},
});

export function useTelegram() {
  return useContext(TelegramContext);
}

function applyTelegramTheme(tg: TelegramWebApp) {
  const root = document.documentElement;
  const params = tg.themeParams;
  if (!params) return;

  const mapping: Record<string, string> = {
    "--tg-theme-bg-color": params.bg_color ?? "",
    "--tg-theme-text-color": params.text_color ?? "",
    "--tg-theme-hint-color": params.hint_color ?? "",
    "--tg-theme-button-color": params.button_color ?? "",
    "--tg-theme-button-text-color": params.button_text_color ?? "",
    "--tg-theme-secondary-bg-color": params.secondary_bg_color ?? "",
  };

  for (const [key, value] of Object.entries(mapping)) {
    if (value) root.style.setProperty(key, value);
  }
}

export function TelegramProvider({ children }: { children: React.ReactNode }) {
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      applyTelegramTheme(tg);
      queueMicrotask(() => setWebApp(tg));
    }
    queueMicrotask(() => setIsReady(true));
  }, []);

  const haptic = (type: "light" | "medium" | "success" | "error" = "light") => {
    const hf = webApp?.HapticFeedback;
    if (!hf) return;
    if (type === "success" || type === "error") {
      hf.notificationOccurred(type);
    } else {
      hf.impactOccurred(type);
    }
  };

  return (
    <TelegramContext.Provider
      value={{
        webApp,
        initData: webApp?.initData ?? "",
        user: webApp?.initDataUnsafe?.user ?? null,
        isReady,
        haptic,
      }}
    >
      <div className="tg-theme min-h-screen">{children}</div>
    </TelegramContext.Provider>
  );
}

export function getAuthHeaders(initData: string): HeadersInit {
  if (!initData) return {};
  return { Authorization: `tma ${initData}` };
}
