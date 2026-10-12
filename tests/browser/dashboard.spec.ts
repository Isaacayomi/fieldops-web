import { test, expect, type Page } from "@playwright/test";
async function login(page: Page, role = "dispatcher") {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(`${role}@fieldops.example`);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: /Delta Plant Services/ }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: role === "manager" ? "Attention queue" : "Operations overview",
    }),
  ).toBeVisible();
}
test("dispatcher creates, assigns, filters, switches and resets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page);
  await page.screenshot({ path: "/tmp/fieldops-overview.png", fullPage: true });
  await page.getByRole("link", { name: "New work order" }).click();
  await page.getByLabel("Job title").fill("Browser flow pump inspection");
  await page
    .getByLabel("Work instructions")
    .fill("Inspect and record condition.");
  await page.getByLabel("Site", { exact: true }).selectOption("site-north");
  await page.getByLabel("Asset at this site").selectOption("asset-pump");
  await page
    .getByLabel("Checklist", { exact: true })
    .selectOption("check-pump-v1");
  await page.getByLabel("Due date (optional)").fill("2026-10-12");
  await page.getByRole("button", { name: "Review draft" }).click();
  await page.getByRole("button", { name: "Create demo draft" }).click();
  await expect(
    page.getByRole("heading", { name: "Browser flow pump inspection" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Assign technician", exact: true })
    .click();
  await page
    .getByLabel("Technician", { exact: true })
    .selectOption("tech-funmi");
  await page.getByRole("button", { name: "Confirm demo assignment" }).click();
  await expect(page.getByText("Assigned", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Work orders", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Search work orders" })
    .fill("Browser flow");
  await expect(
    page.getByRole("link", { name: /^WO-1060 Browser flow/ }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: /Delta Plant Services Organization workspace/ })
    .click();
  await page.getByRole("button", { name: /Coast Facilities/ }).click();
  await expect(page.getByText("No work orders here")).toBeVisible();
  await page
    .getByRole("link", { name: /Coast Facilities Organization workspace/ })
    .click();
  await page.getByRole("button", { name: /Delta Plant Services/ }).click();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Settings", exact: true })
    .click();
  await page.getByRole("button", { name: "Reset all demo data" }).click();
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await expect(page.getByText("Sample data restored.")).toBeVisible();
});
test("manager inspects exceptions and reports, without mutation access", async ({
  page,
}) => {
  await login(page, "manager");
  await expect(
    page.getByRole("heading", { name: "Attention queue" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Blocked report/ }).click();
  await expect(
    page.getByRole("heading", {
      name: "Review plant-room electrical enclosure",
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Review record" }).click();
  await expect(page.getByText("On site", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Reports" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Operational reports" }),
  ).toBeVisible();
  await page.screenshot({ path: "/tmp/fieldops-reports.png", fullPage: true });
  await page.getByLabel("Report site").selectOption("site-north");
  await expect(
    page.getByRole("img", { name: /Work by lifecycle/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "New work order" })).toHaveCount(
    0,
  );
  await page.goto("/org/org-delta/work-orders/new");
  await expect(
    page.getByRole("heading", { name: "Sign in to your workspace" }),
  ).toBeVisible();
  await page.goto("/org/unavailable/work-orders");
  await expect(
    page.getByRole("heading", { name: "Sign in to your workspace" }),
  ).toBeVisible();
});
test("tablet directories and dialogs are navigable", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await login(page);
  for (const [label, title] of [
    ["Technicians", "Technicians"],
    ["Customers", "Customers"],
    ["Sites", "Sites"],
    ["Assets", "Assets"],
    ["Dispatch board", "Dispatch board"],
  ]) {
    await page
      .getByRole("navigation")
      .getByRole("link", { name: label, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Due-date schedule" }).click();
  await expect(page.getByText(/dates are deadlines/)).toBeVisible();
  await page.screenshot({ path: "/tmp/fieldops-tablet.png", fullPage: true });
});

test("failed demo save retains form and normal mode allows retry", async ({
  page,
}) => {
  await login(page);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Settings", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Offline preview", exact: true })
    .click();
  await expect(page.locator(".error-banner[role=alert]")).toContainText(
    "Offline preview",
  );
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Work orders", exact: true })
    .click();
  await page.getByRole("link", { name: "New work order" }).click();
  await page.getByLabel("Job title").fill("Offline retry inspection");
  await page
    .getByLabel("Work instructions")
    .fill("Retain this form when the demo service fails.");
  await page.getByLabel("Site", { exact: true }).selectOption("site-north");
  await page.getByLabel("Asset at this site").selectOption("asset-pump");
  await page
    .getByLabel("Checklist", { exact: true })
    .selectOption("check-pump-v1");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page
    .getByRole("link", { name: /Delta Plant Services Organization workspace/ })
    .click();
  await expect(page.getByLabel("Job title")).toHaveValue(
    "Offline retry inspection",
  );
  await page.getByRole("button", { name: "Review draft" }).click();
  await page.getByRole("button", { name: "Create demo draft" }).click();
  await expect(page.locator(".creation-form [role=alert]")).toContainText(
    "Offline preview",
  );
  await expect(
    page.getByText("Offline retry inspection", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Restore normal mode", exact: true })
    .click();
  await page.getByRole("button", { name: "Create demo draft" }).click();
  await expect(
    page.getByRole("heading", { name: "Offline retry inspection" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeFocused();
});
