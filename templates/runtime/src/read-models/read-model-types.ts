/**
 * src/read-models/read-model-types.ts
 *
 * Types for read-only real-data integration (Phase 11I). Read models surface
 * real structured data ONLY through explicitly configured, read-only Supabase
 * boundaries. Disabled by default. No mutation methods exist anywhere in this
 * subsystem.
 */

export type ReadModelType = "ops" | "fitness" | "other";
export type ReadModelMode = "supabase_readonly";
export type ReadModelStatus = "ok" | "degraded" | "missing" | "unconfigured" | "disabled" | "error";
export type ReadModelConfidence = "low" | "medium" | "high";

/** Operations that must NEVER be supported by the read client. */
export const FORBIDDEN_OPERATIONS = ["insert", "update", "delete", "upsert", "rpc_mutation"] as const;
export type ForbiddenOperation = (typeof FORBIDDEN_OPERATIONS)[number];

/** One read-model entry from read-models.local.json. */
export interface ReadModelConfig {
  id: string;
  type: ReadModelType;
  enabled: boolean;
  mode: ReadModelMode;
  supabaseUrlEnv: string;
  supabaseKeyEnv: string;
  allowedTables: string[];
  allowedRpcs: string[];
  forbiddenOperations: ForbiddenOperation[];
}

export interface ReadModelsFile {
  readModels: ReadModelConfig[];
}

/** Non-secret resolved view of a read-model entry's availability. */
export interface ReadModelAvailability {
  id: string;
  type: ReadModelType;
  enabled: boolean;
  /** True when both env vars resolve to non-empty values. */
  envPresent: boolean;
  /** Names of the env vars that are missing (never the values). */
  missingEnv: string[];
  allowedTables: string[];
  allowedRpcs: string[];
  forbiddenOperations: ForbiddenOperation[];
}

export interface ReadModelSummary {
  id: string;
  type: ReadModelType;
  status: ReadModelStatus;
  confidence: ReadModelConfidence;
  /** Human-readable summary lines. Never contains secrets. */
  lines: string[];
  metrics: Record<string, string | number>;
  recommendation: string;
  dataFreshness: string | null;
  degradedSources: string[];
}

export interface ReadModelRegistrySummary {
  generatedAt: string;
  configPresent: boolean;
  configPath: string | null;
  configuredReadModels: number;
  enabledReadModels: number;
  availability: ReadModelAvailability[];
  summaries: ReadModelSummary[];
  missingEnv: string[];
  nextRecommendedCommand: string;
}
