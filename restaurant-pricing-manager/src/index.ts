import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { cookie } from "@elysiajs/cookie";
import { authRoutes } from "./routes/auth.routes";
import { dashboardRoutes } from "./routes/dashboard.routes";
import { competitorsRoutes } from "./routes/competitors.routes";
import { menuRoutes } from "./routes/menu.routes";
import { authMiddleware } from "./middleware/auth.middleware";

const PORT = process.env.PORT || 3000;

const app = new Elysia()
  .use(cors())
  .use(cookie())
  .get("/", () => ({
    message: "Restaurant Pricing Manager API",
    version: "1.0.0",
    status: "running",
  }))
  .get("/health", () => ({
    status: "healthy",
    timestamp: new Date().toISOString(),
  }))
  .use(authRoutes)
  .group("/api", (app) =>
    app
      .use(authMiddleware)
      .use(dashboardRoutes)
      .use(competitorsRoutes)
      .use(menuRoutes)
  )
  .onError(({ code, error, set }) => {
    console.error(`Error [${code}]:`, error);

    if (code === "VALIDATION") {
      set.status = 400;
      return {
        success: false,
        error: "Validation error",
        details: error.message,
      };
    }

    if (error.message === "Unauthorized" || error.message === "Invalid token") {
      set.status = 401;
      return {
        success: false,
        error: error.message,
      };
    }

    set.status = 500;
    return {
      success: false,
      error: "Internal server error",
      message: error.message,
    };
  })
  .listen(PORT);

console.log("=".repeat(60));
console.log("🚀 Restaurant Pricing Manager API");
console.log("=".repeat(60));
console.log(`📡 Server running at: http://localhost:${PORT}`);
console.log(`🏥 Health check: http://localhost:${PORT}/health`);
console.log(`📚 API Base: http://localhost:${PORT}/api`);
console.log("=".repeat(60));
console.log("\n✅ Server started successfully\n");

export type App = typeof app;
