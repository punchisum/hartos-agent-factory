---
name: telegram-command-builder
description: Build Telegram bot commands, callbacks, buttons, confirmations, and replies for HartOS agents. Use for lightweight user interfaces backed by exact commands and safe error handling.
---

# Telegram Command Builder

Design Telegram flows that are short, explicit, and safe.

## Rules

- Replies are short and useful.
- Buttons map to exact commands or callback actions.
- Stale confirmations fail safely.
- Never expose raw internal errors.
- Verify Telegram user identity against authorized users.
- Require confirmation for risky actions.

## Output

- Command list.
- Button callback map.
- Message copy.
- Authorization checks.
- Stale or duplicate action behavior.
- Error responses.
