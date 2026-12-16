import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { SessionUser, UserRole } from "@/types/database";

const SESSION_COOKIE_NAME = "bloodsetu_session";

function getSecretKey(): Uint8Array {
  const secret =
    process.env.BLOODSETU_SESSION_SECRET ||
    "bloodsetu-local-dev-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
}

export interface TokenPayload {
  sub: string;
  roles: UserRole[];
  iat?: number;
  exp?: number;
}

export async function signSessionToken(userId: string, roles: UserRole[]): Promise<string> {
  return new SignJWT({ sub: userId, roles })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub) return null;
    return {
      sub: String(payload.sub),
      roles: Array.isArray(payload.roles) ? (payload.roles as UserRole[]) : [],
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionCookieToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export function maskPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return "Protected";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "Protected";
  return `${digits.slice(0, 2)}XXXXXX${digits.slice(-2)}`;
}

export function maskEmail(email: string | null | undefined): string {
  if (!email || !email.includes("@")) return "Protected";
  const [local, domain] = email.split("@");
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export function hasAnyRole(user: SessionUser | null, allowed: UserRole[]): boolean {
  if (!user) return false;
  return user.roles.some((r) => allowed.includes(r));
}
