import { describe, expect, it } from "vitest";

import { fingerprint, toReport } from "./errors";

describe("server errors", () => {
  it("keeps route, method and path without the query string or personal data", () => {
    const r = toReport(
      new Error("Falhou para maria@example.com no pedido 123456789"),
      { path: "/conta/confirmar?token=segredo", method: "GET" },
      { routePath: "/conta/confirmar", routeType: "route" },
    )!;
    expect(r).toMatchObject({
      message: "Falhou para [e-mail] no pedido [número]",
      path: "/conta/confirmar",
      method: "GET",
      routeType: "route",
    });
    expect(JSON.stringify(r)).not.toContain("segredo");
  });

  it("ignores notFound and redirect, and groups the same error on the same route", () => {
    expect(
      toReport(
        Object.assign(new Error("x"), { digest: "NEXT_REDIRECT;replace;/x;307;" }),
        null,
        null,
      ),
    ).toBeNull();
    expect(toReport(new Error("NEXT_HTTP_ERROR_FALLBACK;404"), null, null)).toBeNull();
    const a = toReport(new Error("Timeout após 5000 ms"), null, {
      routePath: "/forum",
      routeType: "render",
    })!;
    const b = toReport(new Error("Timeout após 3000 ms"), null, {
      routePath: "/forum",
      routeType: "render",
    })!;
    const c = toReport(new Error("Timeout após 5000 ms"), null, {
      routePath: "/pecas",
      routeType: "render",
    })!;
    expect(fingerprint(a)).toBe(fingerprint(b));
    expect(fingerprint(a)).not.toBe(fingerprint(c));
  });
});
