---
name: security-review
description: Review HartOS agent changes involving auth, credentials, tokens, webhooks, databases, user data, business data, external APIs, permissions, RLS, and logs.
---

# Security Review

Use this whenever touching sensitive boundaries.

## Rules

- Never hardcode secrets.
- Never print secrets.
- Never log sensitive data.
- Check blast radius.
- Check RLS and permission boundaries.
- Verify webhook authenticity where possible.
- Keep production credentials in platform dashboards.

## Output

- Sensitive surfaces touched.
- Secret handling.
- Permission model.
- Logging risk.
- Blast radius.
- Required follow-up.
