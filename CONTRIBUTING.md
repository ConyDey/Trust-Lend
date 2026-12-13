# Contributing to TrustLend

## One-time setup
1. Install Node.js 22 or newer and Git.
2. Install pnpm. On Windows, run `corepack disable` and then `npm install -g pnpm@10`.
3. Fork the repo, clone your fork, and run `pnpm install` in the project folder.
4. Read the README (how to run things) and CONTEXT.md (the project rules).

## Working on an issue
1. Pick an issue assigned to you.
2. Sync your fork (click **Sync fork** on GitHub, then pull). Create a branch named `feat/<short-name>`. Never commit to `main`.
3. Change only the files listed in the issue. Keep the PR small.
4. Run the checks for your package, for example `pnpm --filter @trustlend/sim test` and `pnpm --filter @trustlend/sim typecheck`.
5. Push to your fork and open a pull request into `WayMark-Foundation/Trust-Lend`. Fill in the template, write `Closes #<issue number>`, and tick **Allow edits by maintainers**.
6. Stuck or unfinished? Open a **draft** pull request and paste the exact error text. Push again after every change, so reviewers can see where you are.
7. After your PR is merged, sync your fork before starting the next issue.

## Rules
- Never commit `.env` files, keys, passwords or database connection strings.
- Use synthetic data only. No real personal data.
- Do not edit `contracts/` or `packages/` without asking Jeet.

## License
By contributing, you agree that your contribution is licensed under the Apache License 2.0, the same as the project.