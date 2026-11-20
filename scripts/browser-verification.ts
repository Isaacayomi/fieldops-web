import { chromium } from "@playwright/test";
import path from "path";

const ARTIFACT_DIR =
  "/home/prime/.gemini/antigravity/brain/5c277954-7dae-4596-88a7-80d11b9d815d";

async function runBrowserVerification() {
  console.log("Starting Playwright Chromium browser verification...");
  const browser = await chromium.launch({
    headless: true,
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  const page = await context.newPage();

  const results: Record<string, boolean | string> = {};

  try {
    // 1. Main Dashboard
    console.log("Navigating to http://localhost:3001/ ...");
    await page.goto("http://localhost:3001/", {
      waitUntil: "networkidle",
      timeout: 30000,
    });

    // Wait for work order rows
    await page.waitForSelector("table tbody tr", { timeout: 15000 });
    const rowCount = await page.locator("table tbody tr").count();
    console.log(`Found ${rowCount} work order rows on the dashboard.`);
    results.dashboardLoaded = rowCount > 0;

    // Check organization dropdown
    const orgSelector = await page
      .locator('button:has-text("Delta Plant Services")')
      .first();
    const hasOrg = await orgSelector.isVisible();
    console.log(`Organization selector visible: ${hasOrg}`);
    results.orgSelectorVisible = hasOrg;

    // Check triage tabs
    const triageRibbon = await page
      .locator('button:has-text("All Orders")')
      .first();
    const hasTriage = await triageRibbon.isVisible();
    console.log(`Triage ribbon visible: ${hasTriage}`);
    results.triageRibbonVisible = hasTriage;

    // Screenshot 1: Dashboard list view
    const screen1 = path.join(ARTIFACT_DIR, "browser-1-dashboard-list.png");
    await page.screenshot({ path: screen1 });
    console.log(`Saved screenshot 1: ${screen1}`);

    // 2. Map View Toggle
    console.log("Testing Map View toggle...");
    const mapToggleBtn = page.locator('button:has-text("Map")').first();
    if (await mapToggleBtn.isVisible()) {
      await mapToggleBtn.click();
      await page.waitForTimeout(1500); // Wait for leaflet init
      const mapContainer = page.locator(
        '.leaflet-container, [data-testid="map-view"]',
      );
      const hasMap = (await mapContainer.count()) > 0;
      console.log(`Map view rendered: ${hasMap}`);
      results.mapViewRendered = hasMap;

      const screen2 = path.join(ARTIFACT_DIR, "browser-2-map-view.png");
      await page.screenshot({ path: screen2 });
      console.log(`Saved screenshot 2: ${screen2}`);

      // Switch back to list view
      const listToggleBtn = page.locator('button:has-text("List")').first();
      await listToggleBtn.click();
      await page.waitForTimeout(500);
      console.log("Switched back to List view.");
    } else {
      console.warn("Map toggle button not found.");
      results.mapViewRendered = false;
    }

    // 3. Work Order Inspector Drawer
    console.log("Testing Work Order Inspector drawer...");
    const firstRow = page.locator("table tbody tr").first();
    await firstRow.click();
    await page.waitForTimeout(1000);

    // Check drawer visibility
    const drawer = page
      .locator(
        '[role="dialog"], [aria-label*="Inspector"], aside, div:has-text("Work Order Details")',
      )
      .first();
    const hasDrawer = await drawer.isVisible();
    console.log(`Inspector drawer visible: ${hasDrawer}`);
    results.inspectorDrawerOpened = hasDrawer;

    // Click Activity tab inside the inspector drawer
    const activityTab = page.locator("#inspector-tab-activity");
    if (await activityTab.isVisible()) {
      await activityTab.click();
      await page.waitForTimeout(1000);
      console.log("Clicked Activity tab inside inspector drawer.");
      results.activityTabAccessible = true;
    } else {
      results.activityTabAccessible = false;
    }

    const screen3 = path.join(ARTIFACT_DIR, "browser-3-inspector-activity.png");
    await page.screenshot({ path: screen3 });
    console.log(`Saved screenshot 3: ${screen3}`);

    // Close drawer
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);

    // 4. Create Work Order Modal
    console.log("Testing Create Work Order modal...");
    const createBtn = page
      .locator(
        'button:has-text("New Work Order"), button:has-text("+ New Order"), button:has-text("Create Work Order")',
      )
      .first();
    if (await createBtn.isVisible()) {
      await createBtn.click();
      await page.waitForTimeout(1000);

      const modalTitle = page
        .locator(
          'h2:has-text("Create Work Order"), h3:has-text("Create Work Order"), [role="dialog"]:has-text("Create")',
        )
        .first();
      const hasModal = await modalTitle.isVisible();
      console.log(`Create modal opened: ${hasModal}`);
      results.createModalOpened = hasModal;

      const screen4 = path.join(ARTIFACT_DIR, "browser-4-create-modal.png");
      await page.screenshot({ path: screen4 });
      console.log(`Saved screenshot 4: ${screen4}`);

      // Close modal
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
    } else {
      results.createModalOpened = false;
    }

    // 5. Landing Page
    console.log("Testing Landing Page at http://localhost:3001/landing ...");
    await page.goto("http://localhost:3001/landing", {
      waitUntil: "networkidle",
      timeout: 15000,
    });
    const heroTitle = page.locator("h1, h2").first();
    const hasHero = await heroTitle.isVisible();
    console.log(`Landing page loaded with hero: ${hasHero}`);
    results.landingPageLoaded = hasHero;

    const screen5 = path.join(ARTIFACT_DIR, "browser-5-landing.png");
    await page.screenshot({ path: screen5, fullPage: true });
    console.log(`Saved screenshot 5: ${screen5}`);

    console.log("\n--- VERIFICATION SUMMARY ---");
    console.log(JSON.stringify(results, null, 2));
  } catch (err: any) {
    console.error("Browser verification encountered an error:", err.message);
    throw err;
  } finally {
    await browser.close();
  }
}

runBrowserVerification().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
