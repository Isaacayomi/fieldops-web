import { createMockServer } from "../src/shared/mock-server/server";

const port = Number(process.env.PORT || 4001);
const host = process.env.HOST || "0.0.0.0";

const { server, listen } = createMockServer();

listen(port, host).then((actualPort) => {
  console.log(`\n==================================================`);
  console.log(
    `🚀 FieldOps Dev Mock API running at http://${host}:${actualPort}`,
  );
  console.log(`==================================================`);
  console.log(`\nEndpoints:`);
  console.log(
    `  - Health Check:       GET  http://localhost:${actualPort}/health`,
  );
  console.log(
    `  - Reset Store:        POST http://localhost:${actualPort}/api/dev/reset`,
  );
  console.log(
    `  - Session:            GET  http://localhost:${actualPort}/api/v1/session`,
  );
  console.log(
    `  - Work Orders:        GET  http://localhost:${actualPort}/api/v1/work-orders`,
  );
  console.log(
    `  - Technicians:        GET  http://localhost:${actualPort}/api/v1/technicians`,
  );
  console.log(
    `  - Facilities:         GET  http://localhost:${actualPort}/api/v1/facilities/customers`,
  );
  console.log(`\nUsage:`);
  console.log(
    `  - Web app (Next.js):   NEXT_PUBLIC_API_URL=http://localhost:${actualPort}`,
  );
  console.log(`\nPress Ctrl+C to terminate the mock server.\n`);
});

const shutdown = () => {
  console.log("\nStopping FieldOps Dev Mock Server...");
  server.close(() => {
    console.log("FieldOps Dev Mock Server stopped.");
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
