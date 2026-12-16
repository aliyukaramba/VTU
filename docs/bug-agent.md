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
- It does not yet read production error logs. Those would need an error-tracking service
  connected to this repository; that is the next step if you want it.
- The CI workflow has not been run in GitHub yet. The first real run is the real test of the setup.
