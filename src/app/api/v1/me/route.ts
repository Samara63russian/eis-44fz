import { NextResponse } from "next/server";
import { authenticateRequest, isAuthContext } from "@/lib/auth/request";
import { getUserPlatformAccounts, getUserProfiles } from "@/lib/users/service";

export async function GET(request: Request) {
  const auth = await authenticateRequest(request);
  if (!isAuthContext(auth)) return auth;

  const [profiles, accounts] = await Promise.all([
    getUserProfiles(auth.userId),
    getUserPlatformAccounts(auth.userId),
  ]);

  return NextResponse.json({
    userId: auth.userId,
    platform: auth.platform,
    displayName: auth.displayName,
    profiles,
    accounts,
  });
}
