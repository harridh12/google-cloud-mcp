import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import dotenv from "dotenv";
import { registerLoggingResources, registerLoggingTools } from "./services/logging/index.js";
import { registerSpannerResources, registerSpannerTools, registerSpannerQueryCountTool } from "./services/spanner/index.js";
import { registerMonitoringResources, registerMonitoringTools } from "./services/monitoring/index.js";
import { registerTraceService } from "./services/trace/index.js";
import { registerIamResources, registerIamTools } from "./services/iam/index.js";
import { registerErrorReportingResources, registerErrorReportingTools } from "./services/error-reporting/index.js";
import { registerProfilerResources, registerProfilerTools } from "./services/profiler/index.js";
import { registerBillingService } from "./services/billing/index.js";
import { registerPrompts } from "./prompts/index.js";
import { initGoogleAuth } from "./utils/auth.js";
import { registerResourceDiscovery } from "./utils/resource-discovery.js";
import { registerProjectTools } from "./utils/project-tools.js";
import { logger } from "./utils/logger.js";

dotenv.config();

async function main() {
  const server = new McpServer({
    name: "Google Cloud MCP",
    version: "0.1.0",
    description: "Google Cloud MCP Server on Cloud Run",
  }, {
    capabilities: { prompts: {}, resources: {}, tools: {} },
  });

  // Init Auth & Register Services
  logger.info("Starting Google Cloud MCP Server initialization...");
  
  try {
    await initGoogleAuth(false);
    logger.info("✅ Authentication initialized");
  } catch (err: any) {
    logger.warn(`⚠️ Auth Warning: ${err.message}`);
  }

  // Register all services
  registerLoggingResources(server);
  registerLoggingTools(server);
  registerSpannerResources(server);
  registerSpannerTools(server);
  registerSpannerQueryCountTool(server);
  registerMonitoringResources(server);
  await registerMonitoringTools(server);
  await registerTraceService(server);
  registerIamResources(server);
  registerIamTools(server);
  registerErrorReportingResources(server);
  registerErrorReportingTools(server);
  registerProfilerResources(server);
  registerProfilerTools(server);
  registerBillingService(server);
  registerProjectTools(server);
  registerPrompts(server);
  
  try {
    await registerResourceDiscovery(server);
    logger.info("✅ All services registered");
  } catch (err: any) {
    logger.warn(`⚠️ Resource discovery warning: ${err.message}`);
  }

  // --- EXPRESS SETUP FOR CLOUD RUN ---
  const app = express();
  app.use(express.json());

  // Health check endpoint (must respond quickly)
  app.get("/", (req, res) => {
    logger.info("Health check endpoint called");
    res.status(200).json({ 
      status: "healthy", 
      service: "Google Cloud MCP",
      version: "0.1.0" 
    });
  });

  app.get("/health", (req, res) => {
    logger.info("Health check endpoint called");
    res.status(200).json({ 
      status: "healthy", 
      service: "Google Cloud MCP",
      version: "0.1.0" 
    });
  });

  // SSE endpoint - creates a new transport for each connection
  app.get("/sse", async (req, res) => {
    logger.info("📡 New SSE connection established");
    
    try {
      const transport = new SSEServerTransport("/messages", res);
      await server.connect(transport);
      
      req.on("close", () => {
        logger.info("🔌 SSE connection closed");
      });
    } catch (error: any) {
      logger.error("❌ Error establishing SSE connection:", error);
      if (!res.headersSent) {
        res.status(500).send("Failed to establish SSE connection");
      }
    }
  });

  // Messages endpoint - handles incoming MCP messages
  // Note: The SSEServerTransport automatically handles POST to this endpoint
  app.post("/messages", async (req, res) => {
    logger.info("📨 Received message on /messages endpoint");
    // The SSE transport handles this internally
    // This endpoint just needs to exist
    res.status(200).end();
  });

  const PORT = parseInt(process.env.PORT || "8080", 10);
  
  app.listen(PORT, "0.0.0.0", () => {
    logger.info(`✅ Google Cloud MCP Server listening on port ${PORT}`);
    logger.info(`🌐 Health check: http://0.0.0.0:${PORT}/health`);
    logger.info(`📡 SSE endpoint: http://0.0.0.0:${PORT}/sse`);
    logger.info(`📨 Messages endpoint: http://0.0.0.0:${PORT}/messages`);
  });
}

main().catch((error) => {
  logger.error("❌ Fatal error starting server:", error);
  process.exit(1);
});