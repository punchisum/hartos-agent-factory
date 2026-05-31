# Credential SOP

- Never ask users to paste secrets into chat.
- Never commit real secrets.
- Use `.env.example` for names and obvious placeholders.
- Use `.env.local` for local values and keep it gitignored.
- Prompt locally for values with `npm run setup-credentials`.
- Set production secrets in platform dashboards.
- Validation reports missing variable names only.
