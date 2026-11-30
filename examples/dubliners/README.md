# Dubliners

James Joyce’s fifteen stories in their original order. The opening contents gives each title and its first page in the 1914 Grant Richards printing. Choose any story, or return to the saved paragraph with **Continue reading**. Notes, reading place, and appearance are stored in this reader’s browser database.

The reading text follows Project Gutenberg ebook 2814. The complete ebook license is available from **Edition and license**. [Source, credits, and rights](docs/SOURCE-RIGHTS.md)

## Build

Use Node.js 22 or later. No package installation or network access is needed.

```sh
npm test
npm run build
```

Mount the contents of `dist/` at `/dubliners/` on HTTPS or a loopback HTTP origin. The manifest, icons, and worker are scoped to that path. The book payload is `library.json`. The lock records the source, prepared edition, application assets, and worker template.

With Playwright and its Chromium and WebKit browsers already available, run `npm run test:browser` after the build. Set `PLAYWRIGHT_MODULE` if Playwright is installed outside the checkout. The test serves the built files on a temporary loopback port and stops the server to exercise offline reading.

The builder exports `buildInputs`, `outputFiles`, `build()` and `workerFor(outputs)`. The last function accepts a map of all final relative filenames and their Buffer contents, excluding the worker itself. It returns `{bytes, version}`. If a catalog build changes the reader HTML, generate the worker from those final bytes. Its install verifies every precached file.
