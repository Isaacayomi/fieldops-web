import { queryWork } from "../src/domain/queryWork";
import { test } from "node:test";
import assert from "node:assert/strict";
import { MockFieldOpsService } from "../src/services/mock/MockFieldOpsService";
import { createSeed } from "../src/services/mock/fixtures";
import { attention, isOverdue, type Scope } from "../src/domain/model";
async function setup() {
  const service = new MockFieldOpsService();
  const session = await service.signIn(
    "dispatcher@fieldops.example",
    "fieldops-demo",
  );
  const scope: Scope = { session, organizationId: "org-delta" };
  return { service, scope };
}
const input = {
  title: "Inspect sample pump",
  instructions: "Record the pump condition.",
  siteId: "site-north",
  assetId: "asset-pump",
  checklistId: "check-pump-v1",
  dueAt: "2026-10-12",
  operationId: "create-1",
};
test("fixture graph is tenant-consistent and preserves original mobile records", () => {
  const d = createSeed();
  for (const w of d.workOrders) {
    const s = d.sites.find((s) => s.id === w.siteId)!;
    const a = d.assets.find((a) => a.id === w.assetId)!;
    assert.equal(w.organizationId, s.organizationId);
    assert.equal(a.siteId, s.id);
    assert.ok(
      d.checklists.some(
        (c) => c.id === w.checklistId && c.organizationId === w.organizationId,
      ),
    );
    if (w.technicianId)
      assert.ok(
        d.technicians.some(
          (t) =>
            t.id === w.technicianId && t.organizationId === w.organizationId,
        ),
      );
    assert.ok(d.customers.some((c) => c.id === s.customerId));
  }
  assert.equal(
    d.workOrders.find((w) => w.id === "wo-1048")?.status,
    "Assigned",
  );
  assert.equal(
    new Set(d.workOrders.map((w) => w.reference)).size,
    d.workOrders.length,
  );
  assert.equal(
    d.workOrders.find((w) => w.id === "wo-1056")?.responses["pump-leak"],
    false,
  );
});
test("sign-in rejects unknown credentials and does not elevate a technician", async () => {
  const { service } = await setup();
  await assert.rejects(
    service.signIn("amina@fieldops.example", "fieldops-demo"),
  );
  await assert.rejects(service.signIn("manager@fieldops.example", "wrong"));
});
test("scoping, detached reads and pagination do not expose another tenant", async () => {
  const { service, scope } = await setup();
  const d = await service.getWorkspace(scope);
  d.workOrders[0].title = "tampered";
  assert.notEqual(
    (await service.getWorkspace(scope)).workOrders[0].title,
    "tampered",
  );
  assert.equal(
    (await service.getWorkspace({ ...scope, organizationId: "org-coast" }))
      .workOrders.length,
    0,
  );
  await assert.rejects(
    service.getWorkspace({ ...scope, organizationId: "unauthorized" }),
  );
  const one = await service.listWorkOrders(scope, { pageSize: 2, page: 1 });
  const two = await service.listWorkOrders(scope, { pageSize: 2, page: 2 });
  assert.equal(one.total, 12);
  assert.ok(!one.items.some((w) => two.items.some((x) => x.id === w.id)));
});
test("draft creation validates relationships and dates, deduplicates, and manager cannot write", async () => {
  const { service, scope } = await setup();
  await assert.rejects(
    service.createDraft(scope, { ...input, assetId: "asset-compressor" }),
  );
  await assert.rejects(
    service.createDraft(scope, { ...input, dueAt: "2026-02-31" }),
  );
  const manager = await service.signIn(
    "manager@fieldops.example",
    "fieldops-demo",
  );
  await assert.rejects(
    service.createDraft({ ...scope, session: manager }, input),
  );
  const w = await service.createDraft(scope, input);
  assert.equal(w.status, "Draft");
  assert.equal(w.technicianId, null);
  assert.equal(w.dueAt, "2026-10-12");
  assert.equal((await service.createDraft(scope, input)).id, w.id);
  assert.equal((await service.getWorkspace(scope)).workOrders.length, 13);
  await assert.rejects(
    service.createDraft(scope, { ...input, title: "Different request" }),
  );
});
test("assignment is atomic, version checked, idempotent, and linked", async () => {
  const { service, scope } = await setup();
  const w = await service.createDraft(scope, input);
  await assert.rejects(
    service.assign(scope, w.id, "bad-tech", 1, "assign-invalid"),
  );
  assert.equal(
    (await service.getWorkspace(scope)).workOrders.find((x) => x.id === w.id)
      ?.status,
    "Draft",
  );
  await assert.rejects(service.assign(scope, w.id, "tech-amina", 99, "stale"));
  await service.assign(scope, w.id, "tech-amina", 1, "assign-1");
  await service.assign(scope, w.id, "tech-amina", 1, "assign-1");
  const d = await service.getWorkspace(scope);
  const assigned = d.workOrders.find((x) => x.id === w.id)!;
  assert.equal(assigned.status, "Assigned");
  assert.equal(assigned.version, 2);
  assert.equal(d.assignments.filter((a) => a.workOrderId === w.id).length, 1);
  assert.equal(assigned.activity.length, 2);
  await assert.rejects(
    service.assign(scope, w.id, "tech-chidi", 2, "reassign"),
  );
  await assert.rejects(
    service.assign(
      { ...scope, organizationId: "org-coast" },
      w.id,
      "tech-amina",
      2,
      "cross-tenant",
    ),
  );
});
test("reset, unavailable mode, filters, and attention predicates agree", async () => {
  const { service, scope } = await setup();
  await service.createDraft(scope, input);
  service.setMode("offline");
  await assert.rejects(service.getWorkspace(scope));
  await assert.rejects(
    service.createDraft(scope, { ...input, operationId: "offline" }),
  );
  service.reset();
  const d = await service.getWorkspace(scope);
  assert.equal(d.workOrders.length, 12);
  assert.equal(
    queryWork(d, { due: "overdue" }).items.length,
    d.workOrders.filter(isOverdue).length,
  );
  const blocked = d.workOrders.find(
    (w) => w.exception?.kind === "Blocked report",
  )!;
  assert.equal(blocked.status, "On site");
  assert.ok(attention(blocked).includes("Blocked report"));
  assert.equal(queryWork(d, { search: "WO-1048" }).total, 1);
  assert.equal(queryWork(d, { technician: "unassigned" }).total, 2);
});
