type JobPayload = {
  idempotencyKey: string;
};

export async function runExampleJob(payload: JobPayload) {
  if (!payload.idempotencyKey) {
    throw new Error("Missing idempotency key");
  }

  // Store durable state in Supabase before external side effects.
  return {
    status: "ok",
    idempotencyKey: payload.idempotencyKey
  };
}
