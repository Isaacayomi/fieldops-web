import test from "node:test";
import assert from "node:assert/strict";
import { ApiClientError, BackendApiClient } from "../src/shared/api/backendClient";

test("BackendApiClient attaches Bearer token, X-Organization-Id, and Idempotency-Key", async () => {
  const calls: Array<{ url: string; headers: Record<string, string> }> = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    calls.push({
      url,
      headers: (init?.headers as Record<string, string>) ?? {},
    });

    return new Response(
      JSON.stringify({
        workOrder: {
          id: "wo-1",
          organizationId: "org-1",
          referenceNumber: "WO-ABC123",
          title: "Inspect Pump",
          instructions: null,
          priority: "MEDIUM",
          status: "DRAFT",
          dueDate: null,
          siteId: "site-1",
          assetId: null,
          createdById: "user-1",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      }),
      { status: 201, headers: { "Content-Type": "application/json" } },
    );
  };

  const client = new BackendApiClient({
    baseUrl: "http://localhost:4000",
    fetchFn: mockFetch,
  });

  client.setTokens({
    accessToken: "acc-123",
    refreshToken: "ref-123",
    expiresIn: 900,
  });
  client.setOrganizationId("org-1");

  const res = await client.createWorkOrder(
    { siteId: "site-1", title: "Inspect Pump" },
    "idem-key-1",
  );

  assert.equal(res.workOrder.id, "wo-1");
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.url, "http://localhost:4000/work-orders");
  assert.equal(calls[0]!.headers["Authorization"], "Bearer acc-123");
  assert.equal(calls[0]!.headers["X-Organization-Id"], "org-1");
  assert.equal(calls[0]!.headers["Idempotency-Key"], "idem-key-1");
});

test("BackendApiClient silently refreshes expired token on 401 and retries once", async () => {
  let attempt = 0;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.endsWith("/auth/refresh")) {
      return new Response(
        JSON.stringify({
          tokens: {
            accessToken: "acc-new",
            refreshToken: "ref-new",
            expiresIn: 900,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    attempt += 1;
    const headers = (init?.headers as Record<string, string>) ?? {};
    if (attempt === 1) {
      assert.equal(headers["Authorization"], "Bearer acc-old");
      return new Response(
        JSON.stringify({
          error: { code: "UNAUTHORIZED", message: "Expired" },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      );
    }

    assert.equal(headers["Authorization"], "Bearer acc-new");
    return new Response(
      JSON.stringify({ items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  const client = new BackendApiClient({
    baseUrl: "http://localhost:4000",
    fetchFn: mockFetch,
  });

  client.setTokens({
    accessToken: "acc-old",
    refreshToken: "ref-old",
    expiresIn: 900,
  });
  client.setOrganizationId("org-1");

  const list = await client.listCustomers();
  assert.equal(list.items.length, 0);
  assert.equal(attempt, 2);
});

test("BackendApiClient parses structured API error envelope into ApiClientError", async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        error: {
          code: "UNPROCESSABLE_ENTITY",
          message: "Invalid work order transition from DRAFT to CLOSED",
        },
      }),
      { status: 422, headers: { "Content-Type": "application/json" } },
    );

  const client = new BackendApiClient({
    baseUrl: "http://localhost:4000",
    fetchFn: mockFetch,
  });

  await assert.rejects(
    () => client.transitionWorkOrder("wo-1", "CLOSED"),
    (err: unknown) =>
      err instanceof ApiClientError &&
      err.statusCode === 422 &&
      err.code === "UNPROCESSABLE_ENTITY",
  );
});
