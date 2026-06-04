/**
 * scripts/beezulbub-capability-list.ts
 *
 * beezulbub:capability-list — List capabilities from the registry.
 */

import path from "node:path";
import { loadRegistry, formatCapabilityList } from "../src/beezulbub/capability-registry.js";

const cwd = process.cwd();
const registryPath = process.env["BEEZULBUB_CAPABILITY_REGISTRY_PATH"]
  ?? path.join(cwd, "capabilities", "capability-registry.json");

const registry = await loadRegistry(registryPath).catch(() => ({ capabilities: {}, version: 1 as const, lastUpdated: "" }));
console.log(formatCapabilityList(registry));
