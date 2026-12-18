# v1.5 Experimental deployment checklist

**No repository changes were pushed automatically during preparation.** In the connected GitHub account, the prior `ChaSam1/psa-calculator` repository was no longer listed and source-file lookups returned `404`. This may indicate a rename, removal or changed connector permissions; verify the live Git remote before publishing.

## Before replacing files

1. Save a complete copy of the current repository folder including `.git`, user-specific modifications and any uncommitted work.
2. Export any current active session backups or reports. The v1.5 backup schema is not guaranteed to import previous v0.7.1 backups.
3. Extract the ZIP into a *separate* folder. Test `index.html`, then copy the new source files to your local repository. Do not copy ZIP files over `.git`.
4. Review the staged diff. The v1.5 source is a standalone, reconstructed implementation, not a byte-identical continuation of the earlier package. Compare any customized values and game presets carefully.
5. Run the automated tests and an actual browser-origin save/refresh test before making the site public.

## Suggested Git commands — only after verifying the correct remote

```bash
git status
git remote -v
git pull --ff-only origin main
# After copying and reviewing the v1.5 files:
git add -A
git diff --cached --stat
git diff --cached --check
git commit -m "v1.5 Experimental: Consolidate PSA utilities, research, visualizers and BPSA"
git push origin main
```

If the remote repository no longer exists or the connection is wrong, **do not** initialize a second repository or force-push. Restore/verify the correct Git remote first.

## Suggested release metadata

- Tag: `v1.5-experimental`
- Title: `v1.5 Experimental — Consolidated Major Update`
- Type: **Pre-release**
- Caveat: BPSA model is experimental and not human-validated.

## Smoke-test the public deployment

Confirm all four modes, completed result copying, Method visualizer, JSON/CSV downloads, import, mobile layout, real-origin local storage and no automatic uploads. Check the site after a hard reload to avoid stale cached script files.
