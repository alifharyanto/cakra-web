import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE,
  attachSessionCookie,
  createSession,
  getAppBaseUrl,
  isGoogleOAuthConfigured,
} from "@/src/lib/auth";
import { isDatabaseConfigured, prisma } from "@/src/lib/prisma";
import { extractClientIp, generateClientCode } from "@/src/lib/security";

interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
}

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(request: Request) {
  const baseUrl = getAppBaseUrl(request.url);
  if (!isGoogleOAuthConfigured() || !isDatabaseConfigured()) {
    return NextResponse.redirect(
      `${baseUrl}/auth/login?error=google_not_configured`
    );
  }

  const reqUrl = new URL(request.url);
  const code = reqUrl.searchParams.get("code");
  const state = reqUrl.searchParams.get("state");
  const oauthError = reqUrl.searchParams.get("error");

  if (oauthError || !code || !state) {
    return NextResponse.redirect(`${baseUrl}/auth/login?error=google_cancelled`);
  }

  const cookieStore = await cookies();
  const stateCookieRaw = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  let storedState: { state: string; next: string } | null = null;
  try {
    storedState = stateCookieRaw ? JSON.parse(stateCookieRaw) : null;
  } catch {
    storedState = null;
  }

  if (!storedState || storedState.state !== state) {
    return NextResponse.redirect(
      `${baseUrl}/auth/login?error=google_invalid_state`
    );
  }

  try {
    const redirectUri = `${baseUrl}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokens = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokens.access_token) {
      return NextResponse.redirect(
        `${baseUrl}/auth/login?error=google_token_failed`
      );
    }

    const userInfoRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      }
    );

    const profile = (await userInfoRes.json()) as GoogleUserInfo;
    if (!userInfoRes.ok || !profile.sub || !profile.email) {
      return NextResponse.redirect(
        `${baseUrl}/auth/login?error=google_profile_failed`
      );
    }

    const email = profile.email.toLowerCase();
    const ipAddress = extractClientIp(request);

    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId: profile.sub }, { email }],
      },
    });

    let needsFormDetail = false;

    if (!user) {
      needsFormDetail = true;
      user = await prisma.user.create({
        data: {
          clientCode: generateClientCode(),
          name: profile.name || email.split("@")[0],
          email,
          googleId: profile.sub,
          avatarUrl: profile.picture ?? null,
          authProvider: "GOOGLE",
          role: "USER",
          profileCompleted: false,
          emailVerified: profile.email_verified ? new Date() : null,
          lastLoginAt: new Date(),
          lastIpAddress: ipAddress,
        },
      });
    } else {
      const nextProvider = user.passwordHash ? "BOTH" : "GOOGLE";
      needsFormDetail = !user.profileCompleted || !user.phone;
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          clientCode: user.clientCode || generateClientCode(),
          googleId: user.googleId || profile.sub,
          avatarUrl: user.avatarUrl || profile.picture || null,
          authProvider: nextProvider,
          profileCompleted: !needsFormDetail,
          emailVerified:
            user.emailVerified ?? (profile.email_verified ? new Date() : null),
          lastLoginAt: new Date(),
          lastIpAddress: ipAddress,
        },
      });
    }

    await prisma.account.upsert({
      where: {
        provider_providerAccountId: {
          provider: "google",
          providerAccountId: profile.sub,
        },
      },
      update: {
        accessToken: tokens.access_token ?? null,
        refreshToken: tokens.refresh_token ?? undefined,
        idToken: tokens.id_token ?? null,
        tokenType: tokens.token_type ?? null,
        scope: tokens.scope ?? null,
        expiresAt: tokens.expires_in
          ? Math.floor(Date.now() / 1000) + tokens.expires_in
          : null,
      },
      create: {
        userId: user.id,
        provider: "google",
        providerAccountId: profile.sub,
        accessToken: tokens.access_token ?? null,
        refreshToken: tokens.refresh_token ?? null,
        idToken: tokens.id_token ?? null,
        tokenType: tokens.token_type ?? null,
        scope: tokens.scope ?? null,
        expiresAt: tokens.expires_in
          ? Math.floor(Date.now() / 1000) + tokens.expires_in
          : null,
      },
    });

    await prisma.order.updateMany({
      where: { customerEmail: email, userId: null },
      data: { userId: user.id },
    });

    const { rawToken, expiresAt } = await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
      ipAddress,
    });

    const fallbackDest =
      user.role === "ADMIN" && storedState.next === "/dashboard"
        ? "/admin"
        : storedState.next;

    const destination = needsFormDetail
      ? `/auth/register/form-detail?next=${encodeURIComponent(fallbackDest)}`
      : fallbackDest;

    const response = NextResponse.redirect(`${baseUrl}${destination}`);
    attachSessionCookie(response, rawToken, expiresAt);
    response.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(
      `${baseUrl}/auth/login?error=google_server_error`
    );
  }
}
