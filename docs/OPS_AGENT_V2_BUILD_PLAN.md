# Ops Agent v2 Build Plan

This file is only a future build outline. It does not implement Ops Agent v2.

## Purpose

Coordinate operational reminders, follow-ups, status checks, and human-approved actions for HartOS.

## Source of Truth

Supabase stores tasks, users, approvals, runs, messages, and audit events.

## Commands

- `/today`
- `/followups`
- `/approve`
- `/snooze`
- `/done`
- `/status`

## Supabase Tables

- `ops_tasks`
- `ops_followups`
- `ops_approvals`
- `ops_job_runs`
- `telegram_messages`
- `audit_events`

## Trigger Jobs

- Daily planning digest.
- Follow-up scheduler.
- Stale approval reminder.
- Task state reconciler.

## Security Boundaries

- Human approval required before external side effects.
- Telegram user IDs must map to authorized users.
- Webhooks must verify signatures or shared secrets.
- Logs must not include tokens, private user data, or raw credentials.

## MVP Scope

Build read, remind, approve, snooze, and mark-done flows. Do not automate financial, legal, or irreversible actions in v1.
