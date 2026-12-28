# Release checklist

Use this list before tagging a version. Copy it into the release issue and check each item against
the exact commit being released, on an isolated Preview deployment with synthetic data.

## Automated gates

- [ ] CI, CodeQL, dependency audit, and full-history secret scan are green on the release commit.
- [ ] `package.json` and `CHANGELOG.md` carry the same version. The extension has its own version in
      `extension/manifest.json`.

## Ingestion and recovery

- [ ] Submit a public page, a GitHub repository, a paper, and a YouTube video. Each reaches `ready`
      with an English title and summary, existing tags only, and a thumbnail or placeholder.
- [ ] A private or deleted source ends as `failed` with a safe message, and **Retry** keeps the same
      entry ID.
- [ ] An entry without progress for fifteen minutes ends as `PROCESSING_TIMEOUT`, and a late
      workflow cannot finalize it.

## Access

- [ ] Google sign-in works for an allowed address and is refused for any other.
- [ ] Reader, Contributor, and Administrator can do only what the
      [security model](security-model.md) lists. The last administrator cannot be demoted.
- [ ] A revoked connection key returns `401` on the next extension request.

## Thumbnails and extension

- [ ] Replace a card image twice. The previous image and the staged upload are removed.
- [ ] Wrong file types, animated images, and files above 5 MiB are refused with a clear message.
- [ ] Load the packaged extension in a clean Chrome profile and save a page over HTTPS.

## Interface

- [ ] Check the dashboard, entry window, tags, members, account, login, and `/demo` from 320 to 1920
      px, with the keyboard only, and at 200% zoom.

## Publication

- [ ] Follow the [deployment guide](deployment.md), then confirm that production holds no test
      accounts, tokens, or content.
- [ ] Push the `v*` tag. The release workflow attaches the extension ZIP, SBOM, and checksums.
