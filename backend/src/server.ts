// Starts the application: configuration, data directory, database migrations
// (sw-architecture.md 23.5: migrations run on startup; if they fail, the app
// does not start), then the HTTP server.
import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { dataPaths, ensureDataDirs } from "./data-dir.ts";
import { startHeartbeat } from "./database/backup.ts";
import { openDatabase, runMigrations } from "./database/database.ts";
import { ensureEvent, EventService } from "./event/service.ts";
import { createAuth, startHousekeeping } from "./auth/setup.ts";
import { createMailer } from "./mail/mailer.ts";
import { resolveVersion } from "./version.ts";

async function main(): Promise<void> {
  const config = loadConfig();
  const version = resolveVersion(config);
  const paths = dataPaths(config.DATA_DIR);
  ensureDataDirs(paths);

  const database = openDatabase(paths.database);
  const applied = runMigrations(database);
  // A fresh database gets its event without name; the admin completes the setup (CFG-02).
  ensureEvent(database);

  const event = EventService.forInstallation(database);
  const auth = createAuth(database, event, config, createMailer(config), paths.events);
  const app = await buildApp({
    database,
    event,
    auth,
    eventsDir: paths.events,
    trustProxy: config.TRUST_PROXY,
    version,
    frontendDir: config.FRONTEND_DIR,
    logger: { level: config.APP_ENV === "test" ? "warn" : "info" },
  });
  app.log.info(
    {
      version,
      dataDir: paths.root,
      migrationsApplied: applied,
      event: event.eventId,
    },
    "starting",
  );

  // Every collectible set that was an achievement becomes an achievement of its own, once (story 6.4d.1).
  if (auth.world.migrateSetAchievements()) app.log.info("made the achievements of the sets");

  // Imports made before the atlases existed get them before the first request (MAP-30). A failed build is logged and
  // does not stop the server: the rest of the platform keeps working.
  const atlases = await auth.world.ensureAtlases();
  if (atlases.built.length > 0) app.log.info({ imports: atlases.built }, "built world atlases");
  for (const { importId, error } of atlases.failed) {
    app.log.error({ importId, err: error }, "could not build the atlases of a world");
  }

  // Lets `zappaloo restore` see that the database is in use.
  const stopHeartbeat = startHeartbeat(paths);
  const stopHousekeeping = startHousekeeping(auth, (deleted) => {
    app.log.info(deleted, "deleted expired sessions and links");
  });

  const shutdown = (signal: string) => {
    app.log.info(`${signal} received, shutting down`);
    void app.close().then(() => {
      stopHeartbeat();
      stopHousekeeping();
      database.close();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  await app.listen({ host: config.HOST, port: config.PORT });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : error);
  process.exit(1);
});
