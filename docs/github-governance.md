# GitHub governance

Mochi is maintained by one developer who may run several Codex worktrees in parallel. GitHub exists to make those streams safe to integrate, not to imitate a team process.

## Repository home

The source repository is [`aha-labs-hq/mochi`](https://github.com/aha-labs-hq/mochi), owned by Aha Labs (organization ID `330909798`) and public under the Apache License 2.0 since 2026-10-28. It was published from a fresh history; earlier development history and discussion remain private. `.github/governance.json` pins its repository ID. Contributors outside Aha Labs open pull requests from forks; see `CONTRIBUTING.md`.

The private GitHub App `mochi-maintainer` (App ID `5509147`, bot user ID `349279775`) is owned by Aha Labs and can be installed only on this organization. Its installation selects only `aha-labs-hq/mochi`. `identity/maintainer.wrangler.jsonc` pins that repository's ID, owner and full name. Its separate Worker, `mochi-maintainer-authority` at `https://maintainer-auth.mochi.host`, holds only this App's private key and the maintainer credential. The customer App remains `mochi-companion` (App ID `4850106`); its OAuth identity and customer grants do not change. No private key or credential lives in this repository.

## The durable contract

Every change keeps four properties:

- one worktree owns one coherent diff;
- unrelated user changes never enter that diff;
- verification matches the real failure risk and its evidence is reported truthfully;
- integration into `main` is reviewable and recoverable.

Everything else is a tool chosen when it reduces uncertainty.

## Identity and authority

Repository maintenance uses `mochi-maintainer[bot]`; product Issue writes use `mochi-companion[bot]`. The App IDs are their durable identities. The separate keys, deployments and GitHub permission sets prevent customer authorization from becoming a source-code write capability. Human maintainers decide, review, and merge. They do not create Mochi's branches or Pull Requests with an ambient personal `gh` login.

The bot's visible avatar is the GitHub App badge, configured in the App's Developer Settings. It is separate from the customer's OAuth account avatar and from Mochi's local Feishu/companion artwork. A write using the customer's user token would attribute activity to that person and is a defect; product writes therefore use the remote authority's installation token, while changing the App badge requires a direct GitHub settings action and visible provider read-back.

The repository-owned authority is split deliberately:

- `bun run github:commit -- ...` records the App bot's verified noreply commit identity on a `codex/*` branch;
- `bun run github:propose -- --title ... --body-file ...` obtains a short-lived, one-repository App installation token from `mochi-maintainer-authority`, pushes that branch, and creates or updates only a bot-owned PR;
- the independent maintainer service is pinned to repository ID `1436737307` and only grants metadata/read, contents/write, and pull-requests/write;
- the issuer RSA key is a Cloudflare Worker secret and never enters a checkout, native package, renderer, Pi worker, command output, or PR;
- the local maintainer credential is held in macOS Keychain and authenticates only the pinned maintainer route. It is not a GitHub token.

The product's customer path uses its own App and the separate `mochi-github-authority` deployment. It accepts only `/v1/issues`; it holds no maintainer credential and exposes neither maintainer token nor maintainer status routes. Customer App registration requests Issue write and read-only contents, PRs, Actions, Checks, commit statuses and metadata. The private maintainer App requests only contents/PR write and metadata read; it has no user OAuth callback, Device Flow or Webhook. A customer's rotating user token proves only the connector's standing grant: the account, its App/installation/repository intersection and its repository role. It is no evidence that a person is present; scheduled turns are refused writes only by the worker's execution policy (`src/runtime/worker.ts`), which the authority cannot observe. The user token never performs the external write. On every request the authority re-proves that intersection and then:

- requires the repository role GitHub itself requires for the operation (GitHub Docs, "Repository roles for an organization"): read to open an Issue or comment; triage to apply labels, assignees or milestones and to close or reopen; write to edit a title or body, to lock, or to comment on a locked conversation. The native OAuth client secret is extractable, so the authority, not the App, is this gate; otherwise triage could rewrite anyone's Issue under the bot's name;
- admits each request before reading its body or contacting GitHub, using a hashed Cloudflare edge source (120 per minute per location), then limits writes per proven GitHub account and per installation with the `ratelimits` bindings in `identity/wrangler.jsonc`, counted per Cloudflare location, and refuses the excess as `429 rate_limited` with `Retry-After`;
- writes as the App with an Issue-only installation token scoped to that one repository ID and addresses the write as `/repositories/{id}/…`, never by name, so a rename or reused name cannot redirect it. Tokens are cached in the isolate per installation, repository and permission set, reused only while more than `TOKEN_REUSE_MARGIN_MS` of their life remains, and dropped as soon as GitHub refuses one.

[`identity/src/protocol.ts`](../identity/src/protocol.ts) is the wire contract: the Worker parses requests with it and the native client ([`writeAuthority.ts`](../src/github/writeAuthority.ts)) builds them with it. It also owns the operation policy and the role GitHub's reported repository permissions amount to: the native catalog derives each repository's role the same way, so every role on an installation that can write Issues gets the Issue capability, and the client refuses an operation its role cannot perform with the authority's own `permission_denied` before sending it. The authority still proves the role again at write time, and only it can check whether an Issue is locked. Installed Apps do not move when the Worker deploys, so the Worker accepts every client protocol version from `AUTHORITY_PROTOCOL.minimum` to `maximum` and refuses any other as `426 protocol_unsupported`; raise `minimum` only to retire Apps deliberately. Every refusal the authority makes itself names its code in `X-Mochi-Authority-Error`; a response without that header is GitHub's own answer, relayed unchanged. Local audit preserves who requested the action, the exact authorization quote and the selected repository; the model decides whether the conversation calls for a question before acting. Current product capability remains Issue-only. Future code/PR support requires a separately designed typed change-proposal transaction and must never expose a general App token to a C-end client.

### Authority deployment and rollback

`identity/src/index.ts` with `identity/wrangler.jsonc` owns the customer service; `identity/src/maintainer.ts` with `identity/maintainer.wrangler.jsonc` owns the maintainer service. `github.ts`, `http.ts` and `admission.ts` share only implementation, never keys, token caches, limiter namespaces or routes. `bun run github:identity:check` generates both binding types, type-checks and tests both boundaries. `github:identity:deploy` and `github:maintainer:deploy` deploy each reviewed service separately. Both use custom HTTPS domains with workers.dev and preview URLs disabled, the pinned personal Cloudflare account, and the isolated login under `~/.config/aha-labs`.

Both require their own `GITHUB_APP_PRIVATE_KEY`; only the maintainer service requires `MAINTAINER_AUTH_TOKEN`. Secrets are not ordinary vars or committed `.dev.vars`. GitHub's downloaded PKCS#1 key must be converted to PKCS#8 on the way into the corresponding secret binding. Never install the maintainer key in the customer Worker. After the split, remove the obsolete maintainer secret from the customer Worker as well as its routes and vars.

Request bodies are limited to 150,000 bytes and five seconds. Every GitHub fetch, including response consumption, has a 15-second deadline that aborts the actual network request. Provider bodies are limited to 2,000,000 bytes. Neither deadline nor provider refusal retries a write. Cloudflare's edge-source budget precedes token parsing, body reads and `/user`; account/installation limits remain based on GitHub-proven IDs. Missing/invalid edge identity and unavailable limiters fail closed. The IP hash is only an ephemeral limiter key, never logged or returned. The deployment expects direct Cloudflare ingress, not a same-zone Worker rewriting `x-real-ip`; see [Cloudflare's header contract](https://developers.cloudflare.com/fundamentals/reference/http-headers/).

The source budget is intentionally broader than the account budget, but people behind a shared NAT or proxy still share it. [Cloudflare rate limits](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) are approximate, eventually consistent and local to each location; these are abuse controls, not a global exact quota or a distributed denial-of-service guarantee. No token or claimed account can select the pre-auth bucket.

Workers Logs retain only event, request ID, numeric account/repository IDs and outcome, for at most seven days; invocation logs and traces stay off. Health proves configured identity only. The maintainer's secret-protected `/v1/maintainer/status` performs live `GET /app`; its minted token must independently prove the selected repository and exact three permissions. For the customer service, verify the live App registration and an Issue-only capability without changing a customer's grant or selection.

Record the successful Cloudflare version ID with deployment evidence. If a new version breaks the authority, stop product GitHub writes and run `XDG_CONFIG_HOME="$HOME/.config/aha-labs" bunx wrangler rollback <known-good-version-id> --config identity/wrangler.jsonc --message <reason>`; then repeat health, issuer, and exact actor probes. Rolling back code does not roll back GitHub App permissions or rotate secrets, and each version keeps the secret values it was deployed with, so a version older than a secret change is not a rollback target. A compromised or uncertain key requires GitHub-side revocation, a new key, Worker secret replacement, and fresh live proof—not a code fallback.

The rate-limit bindings need no resource created before a deploy. Customer namespaces are 4201–4203; maintainer namespaces are 4204–4205. Their namespace IDs are unique within the account, where the Aha Labs account service holds `41xx` and the authority `42xx`.

### Maintainer credential rotation

`MAINTAINER_AUTH_TOKEN` is one static secret, held only as the maintainer Worker secret and as the macOS Keychain item `app.mochi.maintainer-authority` / `maintainer`; whoever holds it can mint contents/write for the maintainer repository. The authority compares SHA-256 digests in constant time, and only an authenticated request spends the `maintainer` account budget. Invalid attempts still spend their edge-source budget. Rotate it when the Keychain item or any copy may have been exposed and when the maintainer machine changes. There is one accepted value, so pause `github:propose` in every worktree first.

1. Generate a value without printing it: `openssl rand -base64 48 | tr '+/' '-_' | tr -d '=\n' | pbcopy`.
2. Replace the Worker secret, pasting at the prompt: `XDG_CONFIG_HOME="$HOME/.config/aha-labs" bunx wrangler secret put MAINTAINER_AUTH_TOKEN --config identity/maintainer.wrangler.jsonc`. This deploys a new version; the old value stops authenticating once it is live, within seconds. Record its version ID: older versions keep the old value and are no longer rollback targets.
3. Replace the Keychain item, pasting at both prompts: `security add-generic-password -U -a maintainer -s app.mochi.maintainer-authority -w`. The trailing `-w` keeps the value out of argv and shell history. Then clear the clipboard with `pbcopy < /dev/null`.
4. Prove it: `/v1/maintainer/status` answers 200 with the new value and 401 with the old one, and the next `github:propose` pushes as `mochi-maintainer[bot]`.

## Choose the smallest useful path

A bounded change in one worktree can be implemented and verified directly. A short branch and Pull Request are the normal integration surface when another worktree may advance `main`, when CI is useful, or when the diff benefits from a durable review boundary. The repository uses squash merges and deletes merged branches.

An Issue is optional. Create one when it preserves context across turns, records a real decision or blocker, captures evidence before implementation, or coordinates related work. Do not create an Issue after the fact merely to make a Pull Request look complete. Labels are optional retrieval aids, not a required state machine.

Pull Requests do not require a linked Issue or independent approval. The template asks only for the observable outcome and evidence; context, risk, rollback, and Issue links belong there when they materially help the change.

## Verification

Mochi does not require paid GitHub Actions. Keep the account's Actions spending budget at zero. The [hosted workflow](../.github/workflows/ci.yml) is manual-only, consumes hosted allowance when explicitly dispatched, and is not a merge prerequisite. Do not dispatch it, raise the budget, make the repository public, or install a self-hosted runner without an explicit request.

A fresh worktree needs `bun install --frozen-lockfile` before its first commit: the pre-commit hook runs that worktree's own lefthook and refuses the commit while dependencies are missing. `app:check` and `app:test:ui` run `app:prepare` themselves. Run `bash script/check_repository.sh` before the full suite: its credential scan also matches prose, such as a PEM header or a Feishu `cli_` App ID written in a document.

While iterating, run focused checks. Before integration, commit the intended changes and run:

```bash
bun run verify
```

[`script/verify.ts`](../script/verify.ts) refuses a dirty source tree or the wrong Bun version, clones committed `HEAD` into its own temporary detached checkout, and runs that commit's [`script/verify_suite.sh`](../script/verify_suite.sh). The shell file is the only executable checklist, shared with the optional hosted workflow: repository/governance and quality checks, types, compiled versions/notices, desktop assembly/ad-hoc signing, all Bun tests, WebKit UI tests and, last, the dependency advisory audit. Desktop assembly already checks desktop types; `bun test` already includes companion unit tests. No duplicate checklists or subset-success modes.

Two steps use the network. The pinned WebKit build downloads only when it is not cached, and its result does not change. `bun audit` does change: an advisory published today fails a tree that passed yesterday. It runs last, so it never hides the deterministic results, and a failed receipt names the step that stopped it. An advisory blocks merging like any other failure: fix the dependency in its own change, merge `origin/main` into waiting branches and verify them again. When no fixed version exists, accepting the advisory is a reviewed `--ignore=<GHSA>` with its reason in `verify_suite.sh`, never a skipped suite.

Each invocation retains `result.json` and `verification.log` under `<git-common-dir>/mochi-verification/<commit>/run-*/`, outside all worktrees. The result records commit/tree, OS/architecture, Bun version, timing, pass/fail (naming the failed step) and the log's SHA-256. Interrupted runs are never successful. Each invocation first prunes older runs: runs from the last 14 days stay whatever their result; an older run stays only if it is the newest passing receipt of a tree that a branch, remote branch or tag still reaches, which is the receipt merge and release look up. Give release commands that newest receipt. Pruning touches only `run-*` directories; anything else placed there stays until its owner removes it. The launcher removes its own build checkout on completion, leaving development artifacts and live services untouched. It excludes product credentials/configuration/signing overrides from the child environment; dependency/tool caches may be reused. This is build isolation, not an OS security sandbox. It never installs, launches, repairs or restarts Mochi, signs with Developer ID, or contacts real product accounts.

The PR Evidence section records the exact verified head and result, plus relevant test counts/failures. Retain the local log; copy reviewed excerpts when remote readers need them, since a local path is not accessible on GitHub. This is explicitly local evidence, not a manufactured Actions check. Quota-blocked historical Actions runs do not block merging under this contract; actual failed tests still do.

WebKit UI tests give each spec file its own Playwright project and browser-process lifetime, with two workers and no automatic retries. The pinned WebKit 2336 was reproduced stalling on its 70th fresh context before sending HTTP, even for static HTML; file isolation prevents accumulated browser state from blocking unrelated specs. Every `*.pw.ts` file is discovered automatically, and the test assertions and deadlines remain unchanged.

The maintainer merges only with:

```bash
bun run github:merge -- <N> [--body-file <message>]
```

[`script/github_merge.ts`](../script/github_merge.ts) reads the PR's head SHA and base with the maintainer's `gh` login and fetches both. It refuses unless the PR is open and ready, targets `main` from a `codex/*` branch, contains the current `origin/main`, and its head tree has a passing receipt that `requirePassedVerification` accepts, the same check a release makes. It then squash-merges with `--match-head-commit <head>`, the subject `<title> (#<N>)` and the PR body or the given file, so GitHub refuses a head that changed after the check. Afterwards it confirms that the PR is merged, `main` contains the merge commit with exactly the verified tree, and the head branch is deleted. If `main` moved between the check and the merge, it says so; verify `main` then. Rebase/conflict resolution or other tree changes require new evidence. `github:propose` cannot force-push, so bring a moved base in by merging `origin/main` into the branch with `github:commit`, then verify that exact head. Do not repeat the suite before every iterative push or after the same tree is squash-merged; there is no post-merge CI wait.

`github:merge` is the local verification gate. The public repository requires a Pull Request and forbids force pushes and deletion, but the server does not inspect local verification receipts. The web UI or a bare `gh pr merge` can still merge an unverified PR head. Merging any other way is a process failure. After the merge is confirmed it publishes the website; see [Website publishing](#website-publishing).

Visual quality, credentials, runtime identity, external APIs, deployment, destructive effects, and irreversible decisions still require direct evidence or an explicit human checkpoint. The deterministic suite is not Developer ID/notarization, real OAuth, installation or clean-Mac release acceptance.

## Website publishing

What reaches `main` is live on mochi.host a few minutes later, as the owner decided on 2026-11-30. `github:merge`, the maintainer's way into `main`, ends by running [`script/publish_site.ts`](../script/publish_site.ts) on the release Mac with the login that machine already has for `site:deploy:*`. There is no hosted workflow and no deployment credential on GitHub: a Cloudflare Pages token [covers the whole account](https://developers.cloudflare.com/fundamentals/api/reference/permissions/), not one project, and `mochi-maintainer` has no permission to write workflow files.

It publishes the commit `main` points at on GitHub, from its own temporary checkout, and only with that tree's passing verification receipt; nothing uncommitted or on another branch is ever published. The site is built from the installer's own public record. The film must play, and the built and the live download page must both offer exactly the installer named in `site/published.json`. The build is deployed to a Pages preview first, and to production only when every file and its security headers read back there anonymously; mochi.host is then read back the same way and IndexNow is told. It stops when `main` has moved on and does nothing when the site is already live.

It publishes the website and never an installer. Acceptance, staging, upload and `site:deploy:release` or `site:deploy:public-beta` still decide what is offered; those commands refuse unless `site/published.json` already names the same release, and publishing refuses while the live page offers another one. [`docs/public-release.md`](public-release.md#the-website-between-releases) has the order for a new release.

A publication that fails never undoes the merge: the command says that the PR is merged, what the live site is, and to run `bun run site:publish` once the cause is fixed. That command also publishes a `main` that was merged any other way, after its tree is verified. To undo a bad website, roll back to the deployment the command names (Cloudflare → Workers & Pages → `mochi-ahalabs` → Deployments), then revert the change in a pull request, because the next merge publishes `main` again.

## Parallel worktrees

- Start from a known git state and give each worktree one branch and one purpose.
- Inspect status and diff before editing, committing, rebasing, and merging.
- Never switch, clean, overwrite, or absorb another worktree's changes to make the current branch pass.
- Refresh the intended integration base before merge and resolve only conflicts owned by the current change.
- Use the PR and its exact-commit local verification evidence as the shared integration fact; do not copy status into Markdown boards.

## Machine-owned surface

`.github/governance.json` owns the App/authority identity, required repository permissions, repository settings, branch prefix, managed label definitions, retired labels, and the small PR-template shape. It does not contain credentials or decide whether a change deserves an Issue or PR. `script/github_governance.ts` provides:

```bash
bun run governance:check
bun run governance:audit
bun run governance:apply
bun run governance:retire-labels
```

`governance:audit` requires the exact repository ID, App ID/owner/slug, declared App permissions, repository settings, and managed labels to match, while deliberately ignoring additional user-created labels. `governance:apply` changes repository settings and labels only; it does not edit App permissions, deploy the authority, create credentials, or install the App. `governance:retire-labels` deletes only explicitly retired labels after proving none is used. Workflow actions remain pinned to reviewed full commit identities and checkout credentials are not persisted.

`main` is protected on GitHub: changes land only through pull requests, and force pushes and deletion are refused. Verification receipts remain a local gate in `github:merge`; do not claim the server enforces them. The repository's safety comes from isolated worktrees, explicit diffs, exact-commit verification evidence and honest judgment at the real risk boundary.
