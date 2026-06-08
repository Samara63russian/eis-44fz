import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isAuthContext } from "@/lib/auth/request";
import { getUserProfiles } from "@/lib/users/service";
import { searchForProfile, type UserProfile } from "@/lib/users/matcher";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!isAuthContext(auth)) return auth;

  const { searchParams } = new URL(request.url);
  const profileId = searchParams.get("profileId");
  const page = parseInt(searchParams.get("page") ?? "1", 10);

  const profiles = await getUserProfiles(auth.userId);
  const profile = profileId
    ? profiles.find((p) => (p as { id: string }).id === profileId)
    : profiles[0];

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const result = await searchForProfile(profile as unknown as UserProfile, page, 20);

  return NextResponse.json(result);
}
