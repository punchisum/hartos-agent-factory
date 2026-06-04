/**
 * scripts/beezulbub-capability-list.ts
 *
 * beezulbub:capability-list — List capabilities from the registry.
 * (Factory-level script — wraps templates/runtime/src/beezulbub/capability-registry.ts)
 */

import path from "node:path";
import { loadRegistry, formatCapabilityList } from "../templates/runtime/src/beezulbub/capability-registry.js";

const cwd = process.cwd();
const registryPath = process.env["BEEZULBUB_CAPABILITY_REGISTRY_PATH"]
  ?? path.join(cwd, "capabilities", "capability-registry.json");

const registry = await loadRegistry(registryPath);
console.log(formatCapabilityList(registry));
