---
name: commit-with-readme-maintenance
description: >-
  Mandatory pre-commit workflow that inspects Git changes, audits and updates
  README.md when needed, validates consistency, creates scoped Conventional
  Commits, and outputs a structured commit report. Use whenever the user asks
  to commit changes.
---

# README Maintenance on Every Commit

Whenever the user says **"commit"** or asks to create a Git commit, execute this workflow before running `git commit`.

## Mandatory Workflow

0. **Run Local CI Gate (Test → Fix → Retry Loop)**
   - Before committing, run local CI checks for every modified stack matching `.github/workflows/ci.yml`:
     - Backend changes (`lagiism-be/`): `mvn -B clean test` (via Docker `maven:3.9.9-eclipse-temurin-21-alpine` with `lagiism-m2-cache` volume if `mvn` is not on host PATH).
     - Frontend changes (`lagiism-fe/`): `npm run lint` (`tsc --noEmit`) and `npm run build`.
   - If any check fails, stop the commit, fix the failure, and re-run local CI in a loop until all checks pass (`exit code 0`).

1. **Inspect Git Changes**
   - Run `git status` and inspect all staged and unstaged changes (`git diff`).
   - Identify new or modified features, modules, APIs, configurations, dependencies, commands, and architectural changes.

2. **Audit README Coverage**
   - Read the existing `README.md`.
   - Compare the actual implementation against the documentation.
   - Identify missing, outdated, inaccurate, or stale information.

3. **Update `README.md` When Necessary**
   - Document new features and functionality.
   - Update installation/setup instructions, environment variables, configuration examples, API endpoints, usage examples, architecture, folder structure, tech stack, and deployment instructions when changed.
   - Remove or correct outdated documentation while preserving accurate existing content.

4. **Keep Documentation Consistent**
   - Do not rewrite the entire README unnecessarily or add redundant information.
   - Match the existing README structure, language, formatting, and writing style.
   - Document only functionality that actually exists in the codebase; never invent features, configs, or endpoints.

5. **Validate and Commit**
   - Review `git diff README.md` to confirm it matches the implementation.
   - Include `README.md` in the same commit whenever it was modified (leave it untouched if no update is needed).

## Commit Rules

- Never create a commit before completing the README audit.
- Use Conventional Commits and keep commits scoped to a logical change.
- Never `push`, `amend`, `squash`, or `force-push` without explicit user permission.

## Final Report

After committing, report:
- Commit hash and commit message
- Summary of implementation changes
- README changes made (or why no update was necessary)
- Files included in the commit
- Any remaining documentation gaps
