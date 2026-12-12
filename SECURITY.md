# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in this repository, please report it privately using GitHub's **Private Vulnerability Reporting** ("Report a vulnerability" under the **Security** tab) rather than opening a public issue.

## Credential & Secret Hygiene

- **Never commit** OAuth client secrets, refresh tokens, API keys, `.env*` files, or private YouTube channel identifiers.
- Local YouTube upload credentials must live outside the repository (e.g. `~/.config/tool-survey-video/`).
- Automated protections enabled on this repository:
  - **Dependabot alerts & automated security updates** (`npm` and `github-actions`)
  - **GitHub Secret Scanning & Push Protection**
  - **CodeQL SAST** (`javascript-typescript` and `python`)
  - **Biome linter** (including security rules) + **`npm audit --audit-level=high`** in CI
