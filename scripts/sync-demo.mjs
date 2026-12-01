/**
 * Builds MiniMail's own web demo (the app's interface running on its invented demo mail, no accounts and no Electron)
 * into `public/demo/`, where the hero embeds it in a frame. Run it when the app changes: `npm run sync-demo`
 * (the app is expected at ../MiniMail, or MINIMAIL_DIR). The result is committed, since the site is built without the app.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const site = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = resolve(process.env.MINIMAIL_DIR ?? resolve(site, "../MiniMail"));
if (!existsSync(resolve(app, "vite.web.config.ts"))) {
  console.error(`MiniMail was not found at ${app}. Set MINIMAIL_DIR to its folder.`);
  process.exit(1);
}

const out = resolve(site, "public/demo");
// --base makes every file the page asks for start with /demo/; --emptyOutDir replaces the last build.
execFileSync("npx", ["vite", "build", "--config", "vite.web.config.ts", "--base", "/demo/", "--outDir", out, "--emptyOutDir", "--logLevel", "warn"], {
  cwd: app,
  stdio: "inherit",
});

const size = (dir) =>
  readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => {
    const path = resolve(dir, entry.name);
    return sum + (entry.isDirectory() ? size(path) : statSync(path).size);
  }, 0);

console.log(`Built the app's web demo into public/demo (${(size(out) / 1e6).toFixed(1)} MB).`);
