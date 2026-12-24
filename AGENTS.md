# Agent instructions

## Never commit image metadata

Photos here are published, and their metadata can reveal GPS positions, dates and devices.
Every image must have its metadata stripped before it is committed.

- After staging images, run `npm run strip-images`. It strips them losslessly and re-stages them.
- It supports JPEG, PNG and WebP. Convert anything else (such as HEIC) to one of those first.
- A pre-commit hook in `.githooks` blocks images that still have metadata. Never bypass it with
  `--no-verify`. If `git config core.hooksPath` is not `.githooks`, run `npm run prepare`.
- Strip before committing, not in a follow-up commit: the original would stay in git history.
