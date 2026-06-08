import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export type Platform = "telegram" | "vkteams" | "web";

export interface PlatformAccountInput {
  platform: Platform;
  externalId: string;
  displayName?: string;
  username?: string;
  metadata?: Record<string, unknown>;
}

export interface SearchProfileInput {
  name?: string;
  includeKeywords?: string[];
  excludeKeywords?: string[];
  regionCodes?: string[];
  okpd2Codes?: string[];
  minPrice?: number | null;
  maxPrice?: number | null;
  procedureTypes?: string[];
  isActive?: boolean;
  notifyTelegram?: boolean;
  notifyVkteams?: boolean;
}

export async function findOrCreateUser(account: PlatformAccountInput): Promise<string> {
  const existing = await db.execute<{ user_id: string }>(sql`
    SELECT user_id FROM platform_accounts
    WHERE platform = ${account.platform} AND external_id = ${account.externalId}
    LIMIT 1
  `);

  if (existing[0]) {
    await db.execute(sql`
      UPDATE platform_accounts SET
        display_name = COALESCE(${account.displayName ?? null}, display_name),
        username = COALESCE(${account.username ?? null}, username),
        metadata = COALESCE(${JSON.stringify(account.metadata ?? {})}::jsonb, metadata),
        updated_at = NOW()
      WHERE platform = ${account.platform} AND external_id = ${account.externalId}
    `);
    return existing[0].user_id;
  }

  const userResult = await db.execute<{ id: string }>(sql`
    INSERT INTO users DEFAULT VALUES RETURNING id
  `);
  const userId = userResult[0].id;

  await db.execute(sql`
    INSERT INTO platform_accounts (user_id, platform, external_id, display_name, username, metadata)
    VALUES (
      ${userId},
      ${account.platform},
      ${account.externalId},
      ${account.displayName ?? null},
      ${account.username ?? null},
      ${JSON.stringify(account.metadata ?? {})}::jsonb
    )
  `);

  await db.execute(sql`
    INSERT INTO user_search_profiles (user_id, name)
    VALUES (${userId}, 'Мой профиль')
  `);

  return userId;
}

export async function linkPlatformAccount(
  userId: string,
  account: PlatformAccountInput
): Promise<void> {
  await db.execute(sql`
    INSERT INTO platform_accounts (user_id, platform, external_id, display_name, username, metadata)
    VALUES (
      ${userId},
      ${account.platform},
      ${account.externalId},
      ${account.displayName ?? null},
      ${account.username ?? null},
      ${JSON.stringify(account.metadata ?? {})}::jsonb
    )
    ON CONFLICT (platform, external_id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      display_name = EXCLUDED.display_name,
      username = EXCLUDED.username,
      updated_at = NOW()
  `);
}

export async function getUserByPlatform(
  platform: Platform,
  externalId: string
): Promise<{ userId: string; displayName: string | null } | null> {
  const rows = await db.execute<{ user_id: string; display_name: string | null }>(sql`
    SELECT user_id, display_name FROM platform_accounts
    WHERE platform = ${platform} AND external_id = ${externalId} AND is_active = TRUE
    LIMIT 1
  `);
  if (!rows[0]) return null;
  return { userId: rows[0].user_id, displayName: rows[0].display_name };
}

export async function getUserProfiles(userId: string) {
  return db.execute(sql`
    SELECT id, name,
           include_keywords, exclude_keywords, region_codes, okpd2_codes,
           min_price::text, max_price::text, procedure_types,
           is_active, notify_telegram, notify_vkteams,
           created_at::text, updated_at::text
    FROM user_search_profiles
    WHERE user_id = ${userId}
    ORDER BY created_at ASC
  `);
}

export async function getProfile(profileId: string, userId: string) {
  const rows = await db.execute(sql`
    SELECT id, name,
           include_keywords, exclude_keywords, region_codes, okpd2_codes,
           min_price::text, max_price::text, procedure_types,
           is_active, notify_telegram, notify_vkteams,
           created_at::text, updated_at::text
    FROM user_search_profiles
    WHERE id = ${profileId} AND user_id = ${userId}
    LIMIT 1
  `);
  return rows[0] ?? null;
}

export async function createProfile(userId: string, input: SearchProfileInput) {
  const rows = await db.execute<{ id: string }>(sql`
    INSERT INTO user_search_profiles (
      user_id, name, include_keywords, exclude_keywords,
      region_codes, okpd2_codes, min_price, max_price,
      procedure_types, is_active, notify_telegram, notify_vkteams
    ) VALUES (
      ${userId},
      ${input.name ?? "Новый профиль"},
      ${input.includeKeywords ?? []},
      ${input.excludeKeywords ?? []},
      ${input.regionCodes ?? []},
      ${input.okpd2Codes ?? []},
      ${input.minPrice ?? null},
      ${input.maxPrice ?? null},
      ${input.procedureTypes ?? []},
      ${input.isActive ?? true},
      ${input.notifyTelegram ?? true},
      ${input.notifyVkteams ?? true}
    )
    RETURNING id
  `);
  return rows[0].id;
}

export async function updateProfile(
  profileId: string,
  userId: string,
  input: SearchProfileInput
) {
  const current = await getProfile(profileId, userId);
  if (!current) return false;

  const rows = await db.execute(sql`
    UPDATE user_search_profiles SET
      name = ${input.name ?? (current as { name: string }).name},
      include_keywords = ${input.includeKeywords ?? (current as { include_keywords: string[] }).include_keywords},
      exclude_keywords = ${input.excludeKeywords ?? (current as { exclude_keywords: string[] }).exclude_keywords},
      region_codes = ${input.regionCodes ?? (current as { region_codes: string[] }).region_codes},
      okpd2_codes = ${input.okpd2Codes ?? (current as { okpd2_codes: string[] }).okpd2_codes},
      min_price = ${input.minPrice !== undefined ? input.minPrice : (current as { min_price: string | null }).min_price},
      max_price = ${input.maxPrice !== undefined ? input.maxPrice : (current as { max_price: string | null }).max_price},
      procedure_types = ${input.procedureTypes ?? (current as { procedure_types: string[] }).procedure_types},
      is_active = ${input.isActive ?? (current as { is_active: boolean }).is_active},
      notify_telegram = ${input.notifyTelegram ?? (current as { notify_telegram: boolean }).notify_telegram},
      notify_vkteams = ${input.notifyVkteams ?? (current as { notify_vkteams: boolean }).notify_vkteams},
      updated_at = NOW()
    WHERE id = ${profileId} AND user_id = ${userId}
    RETURNING id
  `);
  return rows.length > 0;
}

export async function deleteProfile(profileId: string, userId: string) {
  const rows = await db.execute(sql`
    DELETE FROM user_search_profiles
    WHERE id = ${profileId} AND user_id = ${userId}
    RETURNING id
  `);
  return rows.length > 0;
}

export async function getUserPlatformAccounts(userId: string) {
  return db.execute(sql`
    SELECT platform, external_id, display_name, username, is_active
    FROM platform_accounts
    WHERE user_id = ${userId}
  `);
}
