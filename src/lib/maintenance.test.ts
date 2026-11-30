import { afterEach, describe, expect, it } from "vitest";

import { site } from "@/lib/site";

import { maintenanceMode, maintenancePage, openDuringMaintenance } from "./maintenance";

describe("maintenance mode", () => {
  const original = process.env.MAINTENANCE_MODE;
  afterEach(() => {
    process.env.MAINTENANCE_MODE = original;
  });

  it("turns on only with MAINTENANCE_MODE=true (or 1)", () => {
    process.env.MAINTENANCE_MODE = "true";
    expect(maintenanceMode()).toBe(true);
    process.env.MAINTENANCE_MODE = "1";
    expect(maintenanceMode()).toBe(true);
    process.env.MAINTENANCE_MODE = "";
    expect(maintenanceMode()).toBe(false);
    delete process.env.MAINTENANCE_MODE;
    expect(maintenanceMode()).toBe(false);
  });

  it("keeps the panel and the health check open, nothing public", () => {
    expect(openDuringMaintenance("/admin/posts")).toBe(true);
    expect(openDuringMaintenance("/api/health")).toBe(true);
    expect(openDuringMaintenance("/")).toBe(false);
    expect(openDuringMaintenance("/forum")).toBe(false);
    expect(openDuringMaintenance("/api/cron/publish-scheduled")).toBe(false);
  });

  it("the page carries the independence notice and stays out of search engines", () => {
    const html = maintenancePage();
    expect(html).toContain("Voltamos já");
    expect(html).toContain(site.independenceNotice.replace(/&/g, "&amp;"));
    expect(html).toContain('name="robots" content="noindex"');
  });
});
