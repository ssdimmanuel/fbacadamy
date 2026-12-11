import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function academyApiPlugin(): Plugin {
  const attachMiddleware = (middlewares: {
    use: (path: string, fn: (req: any, res: any, next: () => void) => void) => void;
  }) => {
    middlewares.use("/api", (req, res, next) => {
      import("./server/api.ts")
        .then(({ handleApiRequest }) => handleApiRequest(req, res))
        .catch((err) => {
          console.error("API middleware error:", err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Internal server error" }));
          } else {
            next();
          }
        });
    });
  };

  return {
    name: "pitchside-academy-api",
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), academyApiPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
  },
});
