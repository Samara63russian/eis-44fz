import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { searchProcurements } from "@/lib/eis/search";

export interface UserProfile extends Record<string, unknown> {
  id: string;
  user_id: string;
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

export async function getActiveProfiles(): Promise<UserProfile[]> {
  return db.execute<UserProfile>(sql`
    SELECT id, user_id, name,
           include_keywords, exclude_keywords, region_codes, okpd2_codes,
           min_price::text, max_price::text, procedure_types,
           is_active, notify_telegram, notify_vkteams
    FROM user_search_profiles
    WHERE is_active = TRUE
  `);
}

export async function searchForProfile(
  profile: UserProfile,
  page = 1,
  pageSize = 20
) {
  return searchProcurements({
    regionCodes: profile.region_codes.length > 0 ? profile.region_codes : undefined,
    okpd2Code: profile.okpd2_codes[0] ?? undefined,
    minPrice: profile.min_price ? parseFloat(profile.min_price) : undefined,
    maxPrice: profile.max_price ? parseFloat(profile.max_price) : undefined,
    includeKeywords: profile.include_keywords.length > 0 ? profile.include_keywords : undefined,
    excludeKeywords: profile.exclude_keywords.length > 0 ? profile.exclude_keywords : undefined,
    procedureType: profile.procedure_types[0] ?? undefined,
    page,
    pageSize,
    sortBy: "publish_date",
    sortOrder: "desc",
  });
}

async function getProcurementOkpd2Codes(procurementId: string): Promise<string[]> {
  const rows = await db.execute<{ okpd2_code: string }>(sql`
    SELECT DISTINCT okpd2_code FROM procurement_lots
    WHERE procurement_id = ${procurementId} AND okpd2_code IS NOT NULL
  `);
  return rows.map((r) => r.okpd2_code);
}

export async function matchProcurementToProfiles(procurementId: string): Promise<
  Array<{ userId: string; profileId: string; notifyTelegram: boolean; notifyVkteams: boolean }>
> {
  const procurement = await db.execute<{
    id: string;
    name: string;
    region_code: string | null;
    max_price: string | null;
    procedure_type: string | null;
  }>(sql`
    SELECT id, name, region_code, max_price::text, procedure_type
    FROM procurements WHERE id = ${procurementId} LIMIT 1
  `);

  if (!procurement[0]) return [];

  const p = procurement[0];
  const nameLower = p.name.toLowerCase();
  const okpd2Codes = await getProcurementOkpd2Codes(procurementId);

  const profiles = await getActiveProfiles();
  const matches: Array<{
    userId: string;
    profileId: string;
    notifyTelegram: boolean;
    notifyVkteams: boolean;
  }> = [];

  for (const profile of profiles) {
    if (!matchesProfile(p, nameLower, okpd2Codes, profile)) continue;
    matches.push({
      userId: profile.user_id,
      profileId: profile.id,
      notifyTelegram: profile.notify_telegram,
      notifyVkteams: profile.notify_vkteams,
    });
  }

  return matches;
}

function matchesProfile(
  procurement: {
    region_code: string | null;
    max_price: string | null;
    procedure_type: string | null;
  },
  nameLower: string,
  okpd2Codes: string[],
  profile: UserProfile
): boolean {
  const hasFilters =
    profile.region_codes.length > 0 ||
    profile.include_keywords.length > 0 ||
    profile.okpd2_codes.length > 0 ||
    profile.procedure_types.length > 0 ||
    profile.min_price !== null ||
    profile.max_price !== null;

  if (!hasFilters) return false;

  if (profile.region_codes.length > 0) {
    if (!procurement.region_code || !profile.region_codes.includes(procurement.region_code)) {
      return false;
    }
  }

  if (profile.procedure_types.length > 0) {
    if (
      !procurement.procedure_type ||
      !profile.procedure_types.includes(procurement.procedure_type)
    ) {
      return false;
    }
  }

  if (profile.okpd2_codes.length > 0) {
    const hasOkpd2Match = profile.okpd2_codes.some((code) =>
      okpd2Codes.some((pCode) => pCode.startsWith(code) || code.startsWith(pCode))
    );
    if (!hasOkpd2Match && okpd2Codes.length > 0) return false;
  }

  if (profile.min_price) {
    const price = procurement.max_price ? parseFloat(procurement.max_price) : 0;
    if (price < parseFloat(profile.min_price)) return false;
  }

  if (profile.max_price) {
    const price = procurement.max_price ? parseFloat(procurement.max_price) : Infinity;
    if (price > parseFloat(profile.max_price)) return false;
  }

  for (const kw of profile.include_keywords) {
    if (!nameLower.includes(kw.toLowerCase())) return false;
  }

  for (const kw of profile.exclude_keywords) {
    if (nameLower.includes(kw.toLowerCase())) return false;
  }

  return true;
}

export async function queueNotificationsForProcurement(procurementId: string) {
  const matches = await matchProcurementToProfiles(procurementId);
  let queued = 0;

  for (const match of matches) {
    const platforms: Array<"telegram" | "vkteams"> = [];
    if (match.notifyTelegram) platforms.push("telegram");
    if (match.notifyVkteams) platforms.push("vkteams");

    for (const platform of platforms) {
      const result = await db.execute(sql`
        INSERT INTO user_notifications (user_id, profile_id, procurement_id, platform, status)
        VALUES (${match.userId}, ${match.profileId}, ${procurementId}, ${platform}, 'pending')
        ON CONFLICT (user_id, profile_id, procurement_id, platform) DO NOTHING
        RETURNING id
      `);
      if (result.length > 0) queued++;
    }
  }

  return queued;
}

export async function getPendingNotifications(limit = 50) {
  return db.execute<{
    notification_id: string;
    user_id: string;
    platform: string;
    reg_number: string;
    name: string;
    max_price: string | null;
    region_name: string | null;
    href: string | null;
    profile_name: string;
    external_id: string;
  }>(sql`
    SELECT
      n.id AS notification_id,
      n.user_id,
      n.platform,
      p.reg_number,
      p.name,
      p.max_price::text,
      r.name AS region_name,
      p.href,
      sp.name AS profile_name,
      pa.external_id
    FROM user_notifications n
    JOIN procurements p ON p.id = n.procurement_id
    LEFT JOIN regions r ON r.code = p.region_code
    JOIN user_search_profiles sp ON sp.id = n.profile_id
    JOIN platform_accounts pa ON pa.user_id = n.user_id AND pa.platform = n.platform
    WHERE n.status = 'pending' AND pa.is_active = TRUE
    ORDER BY n.created_at ASC
    LIMIT ${limit}
  `);
}

export async function markNotificationSent(notificationId: string, error?: string) {
  await db.execute(sql`
    UPDATE user_notifications SET
      status = ${error ? "failed" : "sent"},
      sent_at = NOW(),
      error_message = ${error ?? null}
    WHERE id = ${notificationId}
  `);
}
