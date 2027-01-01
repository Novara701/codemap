# Codemap

A browser-based repository explorer. Run `npm ci` and `npm run dev` in this directory. Use `npm test` for the analysis and import tests and `npm run build` for a static production build. Serve the resulting dist directory over HTTPS or localhost.

The included storefront is a small set of illustrative source files. Its workspace dependencies are external. The same analyzer processes the sample, uploaded ZIP projects, and GitHub files.

## Data handling

- ZIP files are inspected in a worker and never executed or written to a server. Archives must be at most 40 MB. The importer accepts up to 800 supported files, 1 MB per file and 15 MB total. It skips common generated directories, dependencies, environment files and binary data. Avoid importing archives containing secrets.
- GitHub imports read the default branch using the GitHub REST API. Private repositories require a fine-grained token with Contents read access to the intended repositories. A token stays in page memory and goes directly to GitHub. API request limits apply to each file. Use a ZIP for repositories that exceed those limits.
- Saving a project stores an unencrypted copy in this browser's IndexedDB. Uncheck the save option for sensitive projects. Remove retained copies from the repository switcher. Reanalysis refreshes GitHub sources or parses the saved ZIP snapshot. Import a new ZIP to update its contents.
- The optional AI feature uses an already available browser LanguageModel. Otherwise it returns explicitly labeled static matches. The assistant does not call a hosted model.

## Analysis limits

Babel and Lezer parse JavaScript, TypeScript and Python. The resolver covers relative ES modules, common CommonJS imports, basic aliases, Python modules and selected framework conventions. CSS, HTML, Markdown and configuration files are primarily for inspection. SQL and Prisma use pattern-based model detection. The architecture view groups files by path conventions and pages results at 30 files. Use search and dependency views for cross-page relationships.

Direct import syntax and recognizable calls provide source evidence. Dynamic dispatch, runtime injection, re-exports, computed URLs, compiler aliases, overloaded methods and package resolution can produce omissions or ambiguous matches. An HTTP path or ORM name match is an inference. Traversal follows static references, not guaranteed runtime order. Change impact describes possible effects. This build is a private browser-local application, without synchronized team accounts or background indexing.

## Standalone version

Open Codemap.html in a modern browser to use the packaged app without installing dependencies. ZIP and sample analysis work locally. GitHub requests require a network connection. Local file storage permissions and on-device model support depend on your browser. Use `npm run standalone` to rebuild the portable file after source changes.
