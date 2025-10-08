import { loadDotenv } from '../load-env';

// load .env as early as possible
loadDotenv();
// eslint-disable-next-line no-console
console.log('DEBUG: process.env.DATABASE_URL after loadDotenv =', process.env.DATABASE_URL);
import express, { type Request, Response, NextFunction } from "express";

const app = express();

// Minimal agent HTTP endpoint — registered early so it's available before dynamic imports
app.post('/agent/execute', async (req: Request, res: Response) => {
  try {
    const { instruction } = req.body;
    if (!instruction || typeof instruction !== 'string') {
      return res.status(400).json({ error: 'instruction string required' });
    }
    // require a simple header-based secret to avoid accidental abuse in public
    const apiKey = req.headers['x-agent-key'];
    if (process.env.AGENT_API_KEY && apiKey !== process.env.AGENT_API_KEY) {
      return res.status(403).json({ error: 'invalid agent api key' });
    }
    const agentMod = await import('./agent');
    const out = await agentMod.execute(instruction);
    res.json(out);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Agent endpoint error:', err);
    res.status(500).json({ error: String(err) });
  }
});

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}
app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      // Use console.log here to avoid referencing vite's log helper before it is imported
      // This keeps request logging safe before vite is initialized.
      // eslint-disable-next-line no-console
      console.log(logLine);
    }
  });

  next();
});

(async () => {
  // Dynamically import modules that read process.env at module-evaluation time
  const [{ registerRoutes }, { setupVite, serveStatic, log }] = await Promise.all([
    import("./routes"),
    import("./vite")
  ]);

  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  const listenOpts: any = { port, host: "0.0.0.0" };
  // reusePort is not supported on some platforms (notably Windows) and will cause ENOTSUP.
  if (process.platform !== 'win32') {
    listenOpts.reusePort = true;
  }

  server.listen(listenOpts, () => {
    log(`serving on port ${port}`);
  });
  // Demo: run the lightweight agent once on startup to show integration
  try {
    const agentMod = await import('./agent');
    const plan = await agentMod.runAgent('Copy this text: Hello Agent! and run a script');
    // eslint-disable-next-line no-console
    console.log('Agent plan at startup:', JSON.stringify(plan));
    for (const a of plan.actions) {
      const res = await agentMod.performAction(a);
      // eslint-disable-next-line no-console
      console.log('Agent action result:', a.type, res);
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('Agent integration demo failed:', err);
  }
})();
