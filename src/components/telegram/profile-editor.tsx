"use client";

import { useCallback, useEffect, useState } from "react";
import { getAuthHeaders, useTelegram } from "./telegram-provider";

interface Profile {
  id: string;
  name: string;
  include_keywords: string[];
  exclude_keywords: string[];
  region_codes: string[];
  okpd2_codes: string[];
  min_price: string | null;
  max_price: string | null;
  procedure_types: string[];
  is_active: boolean;
  notify_telegram: boolean;
  notify_vkteams: boolean;
}

interface Region {
  code: string;
  name: string;
}

export function ProfileEditor() {
  const { initData, haptic, webApp } = useTelegram();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [includeInput, setIncludeInput] = useState("");
  const [excludeInput, setExcludeInput] = useState("");
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const load = useCallback(async () => {
    const headers = getAuthHeaders(initData);
    setLoading(true);
    try {
      const [profilesRes, regionsRes] = await Promise.all([
        fetch("/api/v1/me/profiles", { headers }),
        fetch("/api/v1/regions"),
      ]);

      const profiles = await profilesRes.json();
      const regionsData = await regionsRes.json();

      setRegions(regionsData);

      if (profiles.length > 0) {
        const p = profiles[0] as Profile;
        setProfile(p);
        setIncludeInput(p.include_keywords.join(", "));
        setExcludeInput(p.exclude_keywords.join(", "));
        setSelectedRegions(p.region_codes);
        setMinPrice(p.min_price ?? "");
        setMaxPrice(p.max_price ?? "");
      }
    } catch {
      setMessage("Ошибка загрузки профиля");
    } finally {
      setLoading(false);
    }
  }, [initData]);

  useEffect(() => {
    if (initData) load();
  }, [initData, load]);

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    setMessage(null);

    try {
      const headers = getAuthHeaders(initData);
      const res = await fetch("/api/v1/me/profiles", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          id: profile.id,
          includeKeywords: includeInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          excludeKeywords: excludeInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          regionCodes: selectedRegions,
          minPrice: minPrice ? parseFloat(minPrice) : null,
          maxPrice: maxPrice ? parseFloat(maxPrice) : null,
          notifyTelegram: true,
          notifyVkteams: true,
          isActive: true,
        }),
      });

      if (!res.ok) throw new Error("Save failed");
      haptic("success");
      setMessage("✅ Профиль сохранён");
      await load();
    } catch {
      setMessage("❌ Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const toggleRegion = (code: string) => {
    haptic("light");
    setSelectedRegions((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  useEffect(() => {
    if (!webApp) return;
    const btn = webApp.MainButton;
    const onSave = () => { save(); };
    btn.setText("💾 Сохранить профиль");
    btn.show();
    btn.onClick(onSave);
    return () => {
      btn.offClick(onSave);
      btn.hide();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webApp]);

  if (loading) {
    return <div className="p-4 text-center text-zinc-500">Загрузка...</div>;
  }

  if (!initData) {
    return (
      <div className="p-4 text-center text-zinc-500">
        Откройте через Telegram Mini App
      </div>
    );
  }

  return (
    <div className="space-y-5 p-4">
      <div>
        <h2 className="text-lg font-semibold">⚙️ Профиль поиска</h2>
        <p className="text-sm text-zinc-500">
          Настройте регионы и ключевые слова для точечного мониторинга
        </p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">🔑 Искать слова</label>
        <input
          value={includeInput}
          onChange={(e) => setIncludeInput(e.target.value)}
          placeholder="строительство, ремонт, IT"
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
        />
        <p className="mt-1 text-xs text-zinc-400">Через запятую. Все слова должны быть в названии.</p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">🚫 Исключить слова</label>
        <input
          value={excludeInput}
          onChange={(e) => setExcludeInput(e.target.value)}
          placeholder="картридж, бумага"
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium">💰 Цена от</label>
          <input
            type="number"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="0"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">💰 Цена до</label>
          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="10000000"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
          />
        </div>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          📍 Регионы ({selectedRegions.length} выбрано)
        </label>
        <div className="max-h-48 overflow-y-auto rounded-lg border border-zinc-200 p-2 dark:border-zinc-700">
          <div className="flex flex-wrap gap-1.5">
            {regions.map((r) => (
              <button
                key={r.code}
                type="button"
                onClick={() => toggleRegion(r.code)}
                className={`rounded-full px-2.5 py-1 text-xs transition ${
                  selectedRegions.includes(r.code)
                    ? "bg-blue-600 text-white"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {message && (
        <p className="text-center text-sm">{message}</p>
      )}

      <button
        onClick={save}
        disabled={saving}
        className="w-full rounded-xl bg-blue-600 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        {saving ? "Сохранение..." : "💾 Сохранить профиль"}
      </button>
    </div>
  );
}
