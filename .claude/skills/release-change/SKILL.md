---
name: release-change
description: Take an archived OpenSpec change of this repository to a published release - commit, pull request, CI, merge, the Version Packages pull request, and the tag with its GitHub Release. Use after openspec-archive-change, when the change is archived and its specs are merged.
argument-hint: "[change name] [what to do otherwise, e.g. only the pull request]"
disable-model-invocation: true
---

# Release an archived change

Take the change that was just archived on this branch to a published release.

Starting this skill is the person's go-ahead to commit, push, open the pull request, and merge both pull requests once their CI passes. It covers this one change. Their arguments (at the end) win over the steps: "only the pull request" ends after step 2, "without the release" after step 3.

Report as you go: a line at each merge, and both links. Stop and say what happened when CI fails, a pull request has conflicts, or anything is in it that this change doesn't explain. A merge to `main` and a published version are hard to take back, so an unclear state is a reason to ask.

## Waiting for a run

`scripts/wait-run.sh`, in this skill's folder, waits for one workflow's run on one commit and prints how it ended:

```bash
<skill folder>/scripts/wait-run.sh <ci.yml|release.yml> <full commit id> [--past-hold] [--minutes N]
```

| Prints            | Exit code | Meaning                                                                |
| ----------------- | --------- | ---------------------------------------------------------------------- |
| `passed`          | 0         | go on                                                                  |
| `failed`          | 1         | stop: read `gh run view <id> --log-failed`, tell the person what broke |
| `held`            | 3         | GitHub waits for a person to approve the run (step 4)                  |
| `none`, `running` | 4         | no run yet, or not finished in time                                    |

Run it in the background and go on when it ends. Don't judge a held run by `gh pr checks`: it says "no checks reported", as if there were nothing to wait for.

## Step 1: Commit

1. Look at `git status --short`, `git branch --show-current`, `git log --oneline -10` and `openspec list --json`, after `git fetch origin`.
   - On `main`: stop, the work belongs on a branch.
   - The change is still active: stop, and point to `openspec-archive-change`.
   - `main` has moved on and conflicts: merge `origin/main` into the branch, and show the person how you resolved it before going on.
2. Check that a changeset waits in `.changeset/` if the change does anything a user of the plugin notices. Without one there is no release: say so, and ask whether to add one.
3. Run the checks on the files as they are now, unless they passed since the last edit: `pnpm run lint`, `typecheck`, `test`, `check`, `validate`, `release:check`, and `openspec validate --all --strict`.
4. Commit what is not committed yet, in the style of the log:
   - `feat(panel): …` or `fix(…): …` for the work, with its changeset. The body says what was wrong before, then lists what changed.
   - `chore(openspec): archive <name>` for the move to the archive and the merged specs. If the work itself isn't committed yet and the change is already archived, one commit for both is fine.
   - Commit the change's `timing.jsonl` along with it. Leave out files that aren't the change's, and name them to the person.

## Step 2: Open the pull request

1. `git push -u origin <branch>`.
2. `gh pr create --base main`, or use the one that is open for the branch. The title is a plain sentence about what the person using the plugin gets. The body has the sections of the earlier ones (`gh pr view <number>` of a recent one shows them): Problem, Solution, Details, Testing. Under Testing, say only what was really run or looked at, and name what wasn't.

## Step 3: Merge it

1. Wait for `ci.yml` on the branch's last commit.
2. `gh pr merge <number> --merge --match-head-commit <commit>`: a merge commit, as the changelog links the branch's commits, and only the commit that CI tested. GitHub deletes the remote branch. Leave the local branch and the worktree.
3. Take the merge commit's id from `gh pr view <number> --json mergeCommit`.

## Step 4: Merge the Version Packages pull request

1. Wait for `release.yml` on the merge commit. When it has passed, the pull request is open, or up to date if it was open before: `gh pr list --head changeset-release/main --json number,url,headRefOid`. With no changeset waiting there is none, and the work ends here.
2. Read its whole diff. It may delete files of `.changeset/`, add their text to `CHANGELOG.md`, and raise the version, to the same number, in `package.json`, `orca-plugin.json` and `claude-plugin/.claude-plugin/plugin.json`. Anything else: stop. Name the notes of other changes that it releases too.
3. Wait for `ci.yml` on its head commit. The release workflow opens this pull request with its own token, so GitHub holds the run until a person approves it. When the script prints `held`, tell the person what the diff holds, give them the run's link, and ask them to approve it there. Then wait again with `--past-hold --minutes 60`. The approval is theirs to give: don't approve or rerun the run for them, and don't look for a way around the hold.
4. Check that `ci.yml` passed on `main` for the merge commit of step 3. The release workflow doesn't wait for it.
5. Read the pull request's head commit again: it changes whenever `main` does, and then its diff and its CI have to be checked again. Merge it as in step 3.

## Step 5: Check the release

1. Wait for `release.yml` on that merge commit.
2. `git fetch origin --tags`, then check that the tag `v<version>` is on that commit and that `gh release view v<version>` shows a published release with the notes.
3. Report both pull requests, the version, the link to the release, and what is left for the person: what was never looked at in Orca, and that Orca's catalogs get a release only at their word (see "CI and releases" in `CLAUDE.md`).

## User arguments

$ARGUMENTS
