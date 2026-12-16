# Bug agent

When you add the `bug` label to a GitHub issue, an AI agent reads the issue, looks for the
cause, makes the smallest fix it can, and opens a pull request. It never merges to `main`.
You review and merge.

## How it works

1. You (or a report you file from an issue) add the `bug` label to an issue.
2. `.github/workflows/bug-agent.yml` starts only for that label and only when you are the one who added it.
3. Claude reads the issue, searches the code, makes the fix, runs `npm run lint` and `npm run typecheck`,
   and opens a pull request named `claude/issue-<number>`.
4. `.github/workflows/bug-agent-guard.yml` checks every agent pull request. If it changes a protected path
   (see `.github/bug-agent/PROTECTED_PATHS`), the check fails, the pull request gets the
   `needs-owner-review` label, and it comment lists the files.
5. The normal CI (`ci.yml`) runs on the pull request as well.

Protected by default: payments and wallet, refunds, providers, sign-in and permissions, API keys,
database migrations and schema, and the agent's own workflows.

## One-time setup

1. **Add the API key.** Repository → Settings → Secrets and variables → Actions → New repository secret.
   Name: `ANTHROPIC_API_KEY`. Value: your Anthropic API key. Do not paste it anywhere else.
2. **Install the Claude GitHub app** on the repository (in Claude Code, run `/install-github-app`, or
   follow the link it gives). `claude-code-action` needs it.
3. **Let Actions open pull requests.** Repository → Settings → Actions → General → Workflow permissions:
   tick "Allow GitHub Actions to create and approve pull requests".
4. **Create two labels:** `bug` and `needs-owner-review`.
5. **Protect `main`.** Repository → Settings → Rules → Branch ruleset:
   - require a pull request before merging,
   - require the `build-and-test` and `guard` status checks to pass,
   - block direct pushes, so the agent cannot push to `main`.

## Using it

1. Create an issue. Describe what happened, the steps, and the expected result. Include the page
   and the error text if there is one.
2. Add the `bug` label.
3. Wait for the pull request (usually a few minutes). Read the explanation and the diff.
4. Merge if it is right. If it is not, comment on the pull request and say what to change.

## Limits

- Its fixes are only as good as the report. Vague issues get vague results.
- It cannot test on a phone or against live payment providers.
- Production errors are reported as issues (see below), but only errors caught by the shared
  API route handlers. Errors in pages, webhooks and background jobs are not reported yet.
- The CI workflow has not been run in GitHub yet. The first real run is the real test of the setup.

## Production errors become issues

Unexpected server errors in the API routes are turned into GitHub issues automatically, labelled
`production-error`. One issue is opened per distinct error, not per request. Each issue gets a comment
when the same error reaches 10, 100 and 1000 occurrences. At most 5 new issues are opened per hour.

Personal data (emails, phone numbers) and secrets are removed before anything is sent.

Error issues do **not** get the `bug` label. Read the issue, and add `bug` yourself if you want the agent
to look into it. This keeps the agent from running on every error.

Setup:

1. **Run the migration** `drizzle/0008_error_reports.sql` in the Neon SQL editor.
2. **Create a token.** GitHub → Settings → Developer settings → Fine-grained personal access tokens.
   Repository access: only this repository. Permissions: Issues → Read and write.
3. **Add environment variables** in Vercel, for Production:
   - `GITHUB_BUG_TOKEN` = the token from step 2
   - `GITHUB_REPO` = `aliyukaramba/VTU`
   Until both are set, nothing is reported.
4. **Create the label** `production-error` in the repository (GitHub may also create it on the first issue).

Redeploy after setting the variables.
