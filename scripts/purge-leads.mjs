// Run with Node.js 24 and deployment environment; never reads an .env file.
// POSADMIN_DATA_DIR must be absolute. No records are touched without --apply.
import { registerHooks } from "node:module";
import { isAbsolute, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const args = process.argv.slice(2);
if (args.length !== 1 || args[0] !== "--apply") {
  console.log("Usage: POSADMIN_DATA_DIR=/absolute/private-directory node scripts/purge-leads.mjs --apply");
  process.exitCode = args.length === 0 || (args.length === 1 && args[0] === "--help") ? 0 : 1;
} else if (!process.env.POSADMIN_DATA_DIR || !isAbsolute(process.env.POSADMIN_DATA_DIR)) {
  console.error("An absolute POSADMIN_DATA_DIR is required; no records were changed.");
  process.exitCode = 1;
} else {
  const root = fileURLToPath(new URL("../", import.meta.url));
  registerHooks({
    resolve(specifier, context, nextResolve) {
      // This CLI is server-only and has no browser entry point.
      if (specifier === "server-only") return { url: "data:text/javascript,export {};", shortCircuit: true };
      if (specifier.startsWith("@/")) return nextResolve(pathToFileURL(resolve(root, `${specifier.slice(2)}.ts`)).href, context);
      if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
        return nextResolve(new URL(`${specifier}.ts`, context.parentURL).href, context);
      }
      return nextResolve(specifier, context);
    },
  });
  try {
    const { purgeExpiredLeadRecords } = await import("../lib/lead-records.ts");
    const count = purgeExpiredLeadRecords();
    console.log(`Expired lead records removed: ${count}.`);
  } catch {
    // Database errors and paths may contain private information.
    console.error("Lead retention maintenance failed. Check private storage permissions and configuration.");
    process.exitCode = 1;
  }
}
