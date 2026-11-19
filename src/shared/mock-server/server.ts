import http, { IncomingMessage, ServerResponse } from "node:http";
import { URL } from "node:url";
import { MockDataStore } from "./store";
import type { WorkOrder } from "../index";

export interface MockServerOptions {
  port?: number;
  host?: string;
  store?: MockDataStore;
}

export function createMockServer(options?: MockServerOptions) {
  const store = options?.store ?? new MockDataStore();

  const parseBody = async (req: IncomingMessage): Promise<any> => {
    return new Promise((resolve, reject) => {
      let body = "";
      req.on("data", (chunk) => {
        body += chunk;
      });
      req.on("end", () => {
        if (!body.trim()) {
          resolve({});
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch {
          reject(new Error("Invalid JSON payload"));
        }
      });
      req.on("error", reject);
    });
  };

  const sendJson = (res: ServerResponse, statusCode: number, data: any) => {
    const payload = JSON.stringify(data);
    res.writeHead(statusCode, {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(payload),
    });
    res.end(payload);
  };

  const sendError = (
    res: ServerResponse,
    statusCode: number,
    message: string,
  ) => {
    sendJson(res, statusCode, { error: message });
  };

  const verifyTechnicianWorkOrderAccess = (
    wo: WorkOrder | null,
    actor: { id: string; role: any },
    orgId: string,
  ): { allowed: boolean; status: number; message: string } => {
    if (!wo) {
      return { allowed: false, status: 404, message: "Work order not found" };
    }
    if (actor.role === "technician") {
      const techId = store.resolveTechnicianId(actor.id, orgId);
      if (!wo.assignedTechnicianId || wo.assignedTechnicianId !== techId) {
        return {
          allowed: false,
          status: 403,
          message:
            "Forbidden: You do not have permission to access this work order",
        };
      }
    }
    return { allowed: true, status: 200, message: "" };
  };

  const server = http.createServer(async (req, res) => {
    // CORS headers
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, x-organization-id, x-actor-id, x-actor-name, x-actor-role",
    );

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const host = req.headers.host || "localhost";
    const parsedUrl = new URL(req.url ?? "/", `http://${host}`);
    const pathname = parsedUrl.pathname;
    const method = req.method ?? "GET";

    // Extract actor context from headers or default to session
    const activeMembership = store.session.memberships.find(
      (m) => m.organizationId === store.session.activeOrganizationId,
    );
    const actor = {
      id: (req.headers["x-actor-id"] as string) || store.session.user.id,
      name: (req.headers["x-actor-name"] as string) || store.session.user.name,
      role:
        (req.headers["x-actor-role"] as any) ||
        activeMembership?.role ||
        "unknown",
    };
    const orgId =
      (req.headers["x-organization-id"] as string) ||
      store.session.activeOrganizationId ||
      "org-delta";

    try {
      // 1. Health check
      if (pathname === "/health" && method === "GET") {
        return sendJson(res, 200, {
          status: "ok",
          service: "FieldOps Dev Mock API",
          timestamp: new Date().toISOString(),
        });
      }

      // 2. Dev Reset
      if (pathname === "/api/dev/reset" && method === "POST") {
        store.reset();
        return sendJson(res, 200, {
          status: "reset",
          message: "Mock data store reset to initial seed state",
        });
      }

      // 3. Session info
      if (pathname === "/api/v1/session" && method === "GET") {
        return sendJson(res, 200, store.session);
      }

      // 4. Facilities & Metadata
      if (pathname === "/api/v1/technicians" && method === "GET") {
        const org = parsedUrl.searchParams.get("organizationId") ?? orgId;
        const techs = store.technicians.filter(
          (t) => !org || t.organizationId === org,
        );
        return sendJson(res, 200, techs);
      }

      if (pathname === "/api/v1/facilities/customers" && method === "GET") {
        const org = parsedUrl.searchParams.get("organizationId") ?? orgId;
        const customers = store.customers.filter(
          (c) => !org || c.organizationId === org,
        );
        return sendJson(res, 200, customers);
      }

      if (pathname === "/api/v1/facilities/sites" && method === "GET") {
        const org = parsedUrl.searchParams.get("organizationId") ?? orgId;
        const customerId = parsedUrl.searchParams.get("customerId");
        let sites = store.sites.filter((s) => !org || s.organizationId === org);
        if (customerId) {
          sites = sites.filter((s) => s.customerId === customerId);
        }
        return sendJson(res, 200, sites);
      }

      if (pathname === "/api/v1/facilities/assets" && method === "GET") {
        const org = parsedUrl.searchParams.get("organizationId") ?? orgId;
        const siteId = parsedUrl.searchParams.get("siteId");
        let assets = store.assets.filter(
          (a) => !org || a.organizationId === org,
        );
        if (siteId) {
          assets = assets.filter((a) => a.siteId === siteId);
        }
        return sendJson(res, 200, assets);
      }

      // 5. Checklist Templates
      if (pathname === "/api/v1/checklist-templates" && method === "GET") {
        const org = parsedUrl.searchParams.get("organizationId") ?? orgId;
        const templates = store.checklistTemplates.filter(
          (t) => !org || t.organizationId === org,
        );
        return sendJson(res, 200, templates);
      }

      const templateMatch = pathname.match(
        /^\/api\/v1\/checklist-templates\/([a-zA-Z0-9_-]+)$/,
      );
      if (templateMatch && templateMatch[1] && method === "GET") {
        const templateId = templateMatch[1];
        const template = store.checklistTemplates.find(
          (t) => t.id === templateId,
        );
        if (!template) {
          return sendError(
            res,
            404,
            `Checklist template ${templateId} not found`,
          );
        }
        return sendJson(res, 200, template);
      }

      // 6. Work Orders List & Creation
      if (pathname === "/api/v1/work-orders" && method === "GET") {
        const filterOrg = parsedUrl.searchParams.get("organizationId") ?? orgId;
        const filterTech =
          parsedUrl.searchParams.get("assignedTechnicianId") ??
          parsedUrl.searchParams.get("assignedTo");
        const filterStatus = parsedUrl.searchParams.get("status");
        const filterPriority = parsedUrl.searchParams.get("priority");

        let list = store.workOrders.filter(
          (wo) => !filterOrg || wo.organizationId === filterOrg,
        );

        // Role-based visibility enforcement
        if (actor.role === "technician") {
          const techId = store.resolveTechnicianId(actor.id, filterOrg);
          list = list.filter(
            (wo) => wo.assignedTechnicianId === techId && wo.status !== "Draft",
          );
        } else if (filterTech) {
          list = list.filter((wo) => wo.assignedTechnicianId === filterTech);
        }

        if (filterStatus) {
          list = list.filter((wo) => wo.status === filterStatus);
        }
        if (filterPriority) {
          list = list.filter((wo) => wo.priority === filterPriority);
        }

        return sendJson(res, 200, list);
      }

      const isOfficeRole =
        actor.role === "dispatcher" ||
        actor.role === "manager" ||
        actor.role === "owner";

      if (pathname === "/api/v1/work-orders" && method === "POST") {
        if (actor.role === "technician") {
          return sendError(
            res,
            403,
            "Forbidden: Technicians are not permitted to create work orders",
          );
        }
        if (!isOfficeRole) {
          return sendError(
            res,
            403,
            "Forbidden: Insufficient permissions to create work orders",
          );
        }

        const body = await parseBody(req);
        if (!body.title || !body.customerId || !body.siteId || !body.priority) {
          return sendError(
            res,
            400,
            "Missing required fields: title, customerId, siteId, priority",
          );
        }
        const created = store.createWorkOrder(body, orgId, actor);
        return sendJson(res, 201, created);
      }

      // 7. Work Order Specific Endpoints
      const woDetailMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)$/,
      );
      if (woDetailMatch && woDetailMatch[1] && method === "GET") {
        const woId = woDetailMatch[1];
        const wo = store.getWorkOrder(woId);
        const check = verifyTechnicianWorkOrderAccess(wo, actor, orgId);
        if (!check.allowed) {
          return sendError(res, check.status, check.message);
        }
        return sendJson(res, 200, {
          ...wo,
          evidence: store.getEvidence(woId),
        });
      }

      const woAssignMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)\/assign$/,
      );
      if (woAssignMatch && woAssignMatch[1] && method === "PATCH") {
        if (actor.role === "technician") {
          return sendError(
            res,
            403,
            "Forbidden: Technicians are not permitted to assign or reassign work orders",
          );
        }
        if (!isOfficeRole) {
          return sendError(
            res,
            403,
            "Forbidden: Insufficient permissions to assign or reassign work orders",
          );
        }

        const woId = woAssignMatch[1];
        const body = await parseBody(req);
        try {
          const updated = store.assignWorkOrder(woId, body, actor);
          return sendJson(res, 200, updated);
        } catch (err: any) {
          const code = err.message.startsWith("Forbidden") ? 403 : 400;
          return sendError(res, code, err.message);
        }
      }

      const woStatusMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)\/status$/,
      );
      if (woStatusMatch && woStatusMatch[1] && method === "PATCH") {
        const woId = woStatusMatch[1];
        const wo = store.getWorkOrder(woId);
        const check = verifyTechnicianWorkOrderAccess(wo, actor, orgId);
        if (!check.allowed) {
          return sendError(res, check.status, check.message);
        }

        const body = await parseBody(req);
        if (!body.status) {
          return sendError(res, 400, "Missing status in payload");
        }

        // Technicians and unauthorized roles cannot transition directly to Customer confirmed
        if (body.status === "Customer confirmed") {
          if (actor.role === "technician") {
            return sendError(
              res,
              403,
              "Forbidden: Technicians are not permitted to transition work orders to Customer confirmed",
            );
          }
          // Anti-spoofing check: if actor claims to be a customer, verify they are not actually a registered technician
          if (actor.role === "customer") {
            const isRegisteredTechnician = Boolean(
              store.resolveTechnicianId(actor.id, orgId),
            );
            if (isRegisteredTechnician) {
              return sendError(
                res,
                403,
                "Forbidden: Technicians are not permitted to transition work orders to Customer confirmed",
              );
            }
          }
          if (!isOfficeRole && actor.role !== "customer") {
            return sendError(
              res,
              403,
              "Forbidden: Insufficient permissions to transition work orders to Customer confirmed",
            );
          }
        }

        // Direct closure is restricted to operations managers and owners
        if (
          body.status === "Closed" &&
          actor.role !== "manager" &&
          actor.role !== "owner"
        ) {
          return sendError(
            res,
            403,
            "Forbidden: Only operations managers and owners may close a work order",
          );
        }

        try {
          const updated = store.updateStatus(woId, body, actor);
          return sendJson(res, 200, updated);
        } catch (err: any) {
          const code = err.message.startsWith("Forbidden") ? 403 : 400;
          return sendError(res, code, err.message);
        }
      }

      const woBlockedMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)\/blocked$/,
      );
      if (woBlockedMatch && woBlockedMatch[1]) {
        const woId = woBlockedMatch[1];
        const wo = store.getWorkOrder(woId);
        const check = verifyTechnicianWorkOrderAccess(wo, actor, orgId);
        if (!check.allowed) {
          return sendError(res, check.status, check.message);
        }

        if (method === "POST") {
          const body = await parseBody(req);
          if (!body.category || !body.notes) {
            return sendError(res, 400, "Missing category or notes");
          }
          try {
            const updated = store.reportBlocked(woId, body, actor);
            return sendJson(res, 200, updated);
          } catch (err: any) {
            const code = err.message.startsWith("Forbidden") ? 403 : 400;
            return sendError(res, code, err.message);
          }
        }
        if (method === "DELETE") {
          // Only dispatchers/managers/owners can clear operational blocks
          if (!isOfficeRole) {
            return sendError(
              res,
              403,
              "Forbidden: Only dispatchers and managers may clear operational blocks",
            );
          }
          try {
            const updated = store.clearBlocked(woId, actor);
            return sendJson(res, 200, updated);
          } catch (err: any) {
            const code = err.message.startsWith("Forbidden") ? 403 : 400;
            return sendError(res, code, err.message);
          }
        }
      }

      const woCancelMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)\/cancel$/,
      );
      if (woCancelMatch && woCancelMatch[1] && method === "POST") {
        if (actor.role === "technician") {
          return sendError(
            res,
            403,
            "Forbidden: Technicians are not permitted to cancel work orders",
          );
        }
        if (!isOfficeRole) {
          return sendError(
            res,
            403,
            "Forbidden: Insufficient permissions to cancel work orders",
          );
        }

        const woId = woCancelMatch[1];
        const body = await parseBody(req);
        if (!body.cancellationReason) {
          return sendError(res, 400, "Missing cancellationReason");
        }
        try {
          const updated = store.cancelWorkOrder(woId, body, actor);
          return sendJson(res, 200, updated);
        } catch (err: any) {
          const code = err.message.startsWith("Forbidden") ? 403 : 400;
          return sendError(res, code, err.message);
        }
      }

      // 8. Checklist Responses
      const woChecklistMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)\/checklist$/,
      );
      if (woChecklistMatch && woChecklistMatch[1]) {
        const woId = woChecklistMatch[1];
        const wo = store.getWorkOrder(woId);
        const check = verifyTechnicianWorkOrderAccess(wo, actor, orgId);
        if (!check.allowed) {
          return sendError(res, check.status, check.message);
        }

        if (method === "GET") {
          const responses = store.getChecklistResponses(woId);
          return sendJson(res, 200, responses);
        }
        if (method === "POST") {
          const body = await parseBody(req);
          try {
            store.submitChecklistResponses(woId, body.responses ?? body, actor);
            return sendJson(res, 200, { status: "ok", workOrderId: woId });
          } catch (err: any) {
            const code = err.message.startsWith("Forbidden") ? 403 : 400;
            return sendError(res, code, err.message);
          }
        }
      }

      // 9. Photo Evidence
      const woEvidenceMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)\/evidence$/,
      );
      if (woEvidenceMatch && woEvidenceMatch[1]) {
        const woId = woEvidenceMatch[1];
        const wo = store.getWorkOrder(woId);
        const check = verifyTechnicianWorkOrderAccess(wo, actor, orgId);
        if (!check.allowed) {
          return sendError(res, check.status, check.message);
        }

        if (method === "GET") {
          const evList = store.getEvidence(woId);
          return sendJson(res, 200, evList);
        }
        if (method === "POST") {
          const body = await parseBody(req);
          if (!body.context || !body.fileUri) {
            return sendError(
              res,
              400,
              "Missing context or fileUri for evidence item",
            );
          }

          // Validate MIME types and file size if supplied
          const ALLOWED_MIME_TYPES = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "application/pdf",
          ];
          if (
            body.mimeType &&
            !ALLOWED_MIME_TYPES.includes(body.mimeType.toLowerCase())
          ) {
            return sendError(
              res,
              400,
              `Unsupported file format: ${body.mimeType}. Allowed formats: JPEG, PNG, WebP, PDF.`,
            );
          }

          if (
            body.type === "document" &&
            body.mimeType &&
            body.mimeType.toLowerCase() !== "application/pdf"
          ) {
            return sendError(
              res,
              400,
              `Document evidence must be in PDF format (got ${body.mimeType}).`,
            );
          }

          const MAX_SIZE = 10 * 1024 * 1024; // 10MB
          let declaredOrComputedSize = body.fileSizeBytes;
          if (typeof declaredOrComputedSize !== "number") {
            if (body.fileData) {
              declaredOrComputedSize = Buffer.from(
                body.fileData,
                "base64",
              ).length;
            } else if (body.fileUri && body.fileUri.startsWith("data:")) {
              const raw = body.fileUri.split(",")[1] || "";
              declaredOrComputedSize = Buffer.from(raw, "base64").length;
            }
          }

          if (
            typeof declaredOrComputedSize === "number" &&
            declaredOrComputedSize > MAX_SIZE
          ) {
            return sendError(
              res,
              400,
              `File exceeds maximum limit of 10MB (got ${(declaredOrComputedSize / (1024 * 1024)).toFixed(1)}MB).`,
            );
          }

          try {
            const added = store.addEvidence(woId, body, actor);
            return sendJson(res, 201, added);
          } catch (err: any) {
            const code = err.message.startsWith("Forbidden") ? 403 : 400;
            return sendError(res, code, err.message);
          }
        }
      }

      // 10. Customer Signature
      const woSignatureMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)\/signature$/,
      );
      if (woSignatureMatch && woSignatureMatch[1]) {
        const woId = woSignatureMatch[1];
        const wo = store.getWorkOrder(woId);
        const check = verifyTechnicianWorkOrderAccess(wo, actor, orgId);
        if (!check.allowed) {
          return sendError(res, check.status, check.message);
        }

        if (method === "GET") {
          const sig = store.getSignature(woId);
          return sendJson(res, 200, sig);
        }
        if (method === "POST") {
          const body = await parseBody(req);
          if (
            !body.signerName ||
            !body.signerRoleOrTitle ||
            !body.signatureVectorSvg
          ) {
            return sendError(
              res,
              400,
              "Missing required fields: signerName, signerRoleOrTitle, signatureVectorSvg",
            );
          }
          try {
            const sig = store.submitSignature(woId, body, actor);
            return sendJson(res, 201, sig);
          } catch (err: any) {
            const code = err.message.startsWith("Forbidden") ? 403 : 400;
            return sendError(res, code, err.message);
          }
        }
      }

      // 11. Audit Events
      const woAuditMatch = pathname.match(
        /^\/api\/v1\/work-orders\/([a-zA-Z0-9_-]+)\/audit$/,
      );
      if (woAuditMatch && woAuditMatch[1] && method === "GET") {
        const woId = woAuditMatch[1];
        const wo = store.getWorkOrder(woId);
        const check = verifyTechnicianWorkOrderAccess(wo, actor, orgId);
        if (!check.allowed) {
          return sendError(res, check.status, check.message);
        }

        const events = store.getAuditEvents(woId);
        return sendJson(res, 200, events);
      }

      // 12. Organization Activity Feed
      const orgActivityMatch = pathname.match(
        /^\/api\/v1\/organizations\/([a-zA-Z0-9_-]+)\/activity$/,
      );
      if (
        (orgActivityMatch && method === "GET") ||
        (pathname === "/api/v1/activity" && method === "GET")
      ) {
        const targetOrgId =
          (orgActivityMatch && orgActivityMatch[1]
            ? orgActivityMatch[1]
            : orgId) || "org-delta";
        const events = store.getOrganizationAuditEvents(targetOrgId);
        return sendJson(res, 200, events);
      }

      // 13. Mobile Sign-In Activity Recording
      if (pathname === "/api/v1/auth/sign-in" && method === "POST") {
        const body = await parseBody(req);
        const userId = body.userId || actor.id;
        const targetOrgId = body.organizationId || orgId;

        // Validation guard: organization must exist
        const orgExists =
          store.session.memberships.some(
            (m) => m.organizationId === targetOrgId,
          ) || store.technicians.some((t) => t.organizationId === targetOrgId);
        if (!orgExists) {
          return sendError(
            res,
            400,
            `Organization ${targetOrgId} does not exist`,
          );
        }

        // Dedup guard: check if identical sign-in event occurred within last 5 seconds
        const recent = store
          .getOrganizationAuditEvents(targetOrgId)
          .filter(
            (e) => e.action === "user_signed_in" && e.actor.id === userId,
          );
        const lastEvent = recent[recent.length - 1];
        if (
          lastEvent &&
          Date.now() - new Date(lastEvent.timestamp).getTime() < 5000
        ) {
          return sendJson(res, 200, {
            success: true,
            event: lastEvent,
            deduplicated: true,
          });
        }

        const event = store.logSignIn(userId, targetOrgId);
        return sendJson(res, 201, { success: true, event });
      }

      // 14. File Retrieval Endpoint (Binary streaming for documents and images)
      // Note: Mock storage retains binary files in memory for the lifetime of the running mock server process.
      // It does not claim persistent disk/cloud storage across process restarts.
      const fileMatch = pathname.match(
        /^\/api\/v1\/files\/([a-zA-Z0-9_-]+)(?:\/download)?$/,
      );
      if (fileMatch && fileMatch[1] && method === "GET") {
        const fileId = fileMatch[1];
        const file = store.getFile(fileId);
        if (!file) {
          return sendError(res, 404, `File ${fileId} not found`);
        }

        // Tenant boundary validation: if request specifies an organization context, enforce matching
        if (file.organizationId && orgId && file.organizationId !== orgId) {
          return sendError(
            res,
            403,
            `Forbidden: File ${fileId} belongs to organization ${file.organizationId}, but request was made under ${orgId}`,
          );
        }

        const buffer = Buffer.from(file.dataBase64, "base64");
        res.writeHead(200, {
          "Content-Type": file.mimeType,
          "Content-Length": buffer.length,
          "Content-Disposition": `inline; filename="${file.fileName}"`,
          "Cache-Control": "public, max-age=3600",
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "*",
        });
        res.end(buffer);
        return;
      }

      // Not Found
      return sendError(res, 404, `Route ${method} ${pathname} not found`);
    } catch (err: any) {
      return sendError(res, 500, err.message || "Internal server error");
    }
  });

  return {
    server,
    store,
    listen: (port = 4001, host = "0.0.0.0") => {
      return new Promise<number>((resolve) => {
        server.listen(port, host, () => {
          const addr = server.address();
          const actualPort =
            typeof addr === "object" && addr ? addr.port : port;
          resolve(actualPort);
        });
      });
    },
    close: () => {
      return new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    },
  };
}
