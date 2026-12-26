import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE,
  getAppBaseUrl,
  isGoogleOAuthConfigured,
} from "@/src/lib/auth";

export async function GET(request: Request) {
  const baseUrl = getAppBaseUrl(request.url);
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      `${baseUrl}/auth/login?error=google_not_configured`
    );
  }

  const reqUrl = new URL(request.url);
  const nextPath = reqUrl.searchParams.get("next") || "/dashboard";
  const safeNext = nextPath.startsWith("/") ? nextPath : "/dashboard";

  const stateToken = crypto.randomBytes(24).toString("hex");
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("access_type", "offline");
  googleAuthUrl.searchParams.set("prompt", "select_account");
  googleAuthUrl.searchParams.set("state", stateToken);

  const response = NextResponse.redirect(googleAuthUrl);
  response.cookies.set(
    OAUTH_STATE_COOKIE,
    JSON.stringify({ state: stateToken, next: safeNext }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    }
  );
  return response;
}
