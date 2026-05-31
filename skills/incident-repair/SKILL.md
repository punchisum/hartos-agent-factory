---
name: incident-repair
description: Repair broken HartOS agents, workflows, jobs, integrations, or deployments. Use for incidents and regressions with a disciplined symptom-to-root-cause flow.
---

# Incident Repair

Follow the smallest safe path.

## Flow

1. Symptom.
2. Recent changes.
3. Failing boundary.
4. Smallest hypothesis.
5. Minimal patch.
6. Verify.
7. Root cause.

## Rules

- No random refactors during incident repair.
- No feature work during incident repair.
- Roll back if safer.
- Preserve evidence until the cause is understood.
