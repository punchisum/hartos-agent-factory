---
name: trigger-job-builder
description: Build Trigger.dev scheduled jobs and background workflows for HartOS agents. Use when defining triggers, payloads, idempotency, retry behavior, timeout behavior, logs, and failure handling.
---

# Trigger Job Builder

Build small jobs with durable state in Supabase.

## Every Job Needs

- Trigger.
- Payload schema.
- Idempotency key.
- Retry behavior.
- Timeout behavior.
- Structured logs without sensitive data.
- Failure handling and recovery path.

## Rules

- Store durable state in Supabase.
- Avoid giant jobs.
- Make external side effects idempotent.
- Put human approval before risky actions.
- Log identifiers and status, not secrets or private payloads.
