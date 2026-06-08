import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, isAuthContext } from "@/lib/auth/request";
import {
  createProfile,
  getUserProfiles,
  updateProfile,
  deleteProfile,
} from "@/lib/users/service";

const profileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  includeKeywords: z.array(z.string()).optional(),
  excludeKeywords: z.array(z.string()).optional(),
  regionCodes: z.array(z.string().length(2)).optional(),
  okpd2Codes: z.array(z.string()).optional(),
  minPrice: z.number().min(0).nullable().optional(),
  maxPrice: z.number().min(0).nullable().optional(),
  procedureTypes: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  notifyTelegram: z.boolean().optional(),
  notifyVkteams: z.boolean().optional(),
});

export async function GET(request: Request) {
  const auth = await authenticateRequest(request);
  if (!isAuthContext(auth)) return auth;

  const profiles = await getUserProfiles(auth.userId);
  return NextResponse.json(profiles);
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!isAuthContext(auth)) return auth;

  const body = await request.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const id = await createProfile(auth.userId, parsed.data);
  return NextResponse.json({ id }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!isAuthContext(auth)) return auth;

  const body = await request.json();
  const { id, ...data } = body;
  if (!id) {
    return NextResponse.json({ error: "Profile id required" }, { status: 400 });
  }

  const parsed = profileSchema.safeParse(data);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updated = await updateProfile(id, auth.userId, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!isAuthContext(auth)) return auth;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Profile id required" }, { status: 400 });
  }

  const deleted = await deleteProfile(id, auth.userId);
  if (!deleted) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
