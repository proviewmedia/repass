import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";

const PROTECTED_PREFIXES = ["/dashboard", "/onboarding", "/admin"];
// Pages for signed out owners. Someone already signed in goes straight to
// their dashboard instead of seeing a log in form again.
const SIGNED_OUT_ONLY = ["/login", "/signup", "/forgot-password"];

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // If Supabase can't use the return address an auth email asked for, it
  // falls back to the home page with ?code= or ?error_code=. Hand those to
  // the callback so the owner still lands somewhere that makes sense.
  if (pathname === "/") {
    if (searchParams.has("code") || searchParams.has("error_code")) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/callback";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // Vercel preview builds don't carry the Supabase settings (they're set for
  // Production only), so there is no session to check there.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  let user: User | null = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    // Supabase unreachable: treat as signed out. Protected pages send them to
    // log in, where the form explains if the outage continues.
  }

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(url);
  }

  if (user && SIGNED_OUT_ONLY.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/", "/login", "/signup", "/forgot-password", "/dashboard/:path*", "/onboarding/:path*", "/admin/:path*"],
};
