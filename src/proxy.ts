/**
 * Runs before every page:
 *
 * - Staging password (D-12): with STAGING_PASSWORD set, the whole site asks for
 *   it (Basic Auth). The cron route keeps its own CRON_SECRET check.
 * - Supabase Auth session: refreshed on the admin panel, the account area and
 *   any page a signed-in visitor opens (Server Components cannot write cookies).
 *   Authorization itself happens in every page and Server Action, never here.
 * - Admin panel and account area: kept out of search engines.
 * - Maintenance mode (MAINTENANCE_MODE=true, Phase 9): the public site answers
 *   503 with a short page; the panel and the health check stay open.
 */
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { stagingAuthorized } from "@/lib/admin/access";
import { maintenanceMode, maintenancePage, openDuringMaintenance } from "@/lib/maintenance";

export async function proxy(request: NextRequest) {
  const password = process.env.STAGING_PASSWORD?.trim();
  const path = request.nextUrl.pathname;
  if (
    password &&
    !path.startsWith("/api/cron/") &&
    !stagingAuthorized(request.headers.get("authorization"), password)
  ) {
    return new NextResponse("Ambiente de testes do Made by Sweden: peça a senha ao Rafa.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Made by Sweden (staging)", charset="UTF-8"' },
    });
  }

  if (maintenanceMode() && !openDuringMaintenance(path)) {
    return new NextResponse(maintenancePage(), {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Retry-After": "1800",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  }

  const privateArea = path.startsWith("/admin") || path.startsWith("/conta");
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!privateArea && !hasSession) return NextResponse.next();

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet)
            response.cookies.set(name, value, options);
          for (const [header, value] of Object.entries(headers))
            response.headers.set(header, value);
        },
      },
    });
    try {
      await supabase.auth.getUser();
    } catch {
      // Auth server unreachable: pages treat the visitor as signed out.
    }
  }
  if (privateArea) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
