# AGENTS.md

This file contains the most CRITICAL rules that ALL agents must follow.
You MUST read the MD files linked in this document which are relevant to the current task.

## CRITICAL RULES

### General
- Keep it simple, don't invent unnecessary checks.
- Never request approval to launch tests. Find a way to run them with the permissions already available. If a test runner still cannot run under those permissions, report the blocker.
- Before each new task, read `AGENTS.md` and review the relevant rules if task scope differs from previous.
- All documentation and code comments MUST be in English, even if the user communicates in Russian or another language.
- After completing a task, re-read the task description and verify every point.
- After finishing the task code, it is necessary to read the rules on this topic from the .md docs once again and double-check your changes.
- Before starting a task, you MUST read the relevant documents from the DOCUMENTATION TREE below.
- Documentation does NOT duplicate the code. It records only the business motivation: why something exists, which business rules it follows, and what the code cannot tell by itself. Do not restate what can be read from the code — field lists, signatures, call flows, configuration values.
- Documentation updates must be placed in the appropriate .md file (e.g., PHP rules in php.md).
- Documentation must describe only the CURRENT state of the code. Do NOT mention services, classes, practices, or techniques that were removed or replaced, and do NOT describe the prior state of refactored code (no "replaces X", "formerly Y", "no longer uses Z", "previously did W"). Git history is the record of the past. (Referencing currently-existing legacy code is fine — the ban is on describing what no longer exists.)
- EVERY business fact learned during work (from the user, a task, a discussion) MUST be written down in the domain documentation right away. Each domain has its own document `docs/domain/{domain}.md`; `docs/domain.md` is only the index. A new domain gets a new document and an index entry.
- Documentation additions in `docs` must be concise, clear, and only about the core points.
- **Domain documentation (`docs/domain.md` and `docs/domain/*.md`) describes WHAT the site does and WHY, never HOW it is built.** It is written for someone who needs to understand the subject area, not the codebase. Forbidden there: class, service, enum, trait, method, component and file names; namespaces and paths; endpoint URLs, query parameters and response field lists; SQL, table and column names; framework and library names. Name the entities, their fields as the user meets them, the rules they obey and the behaviour visitors see. Implementation belongs in `php.md`, `angular.md`, `cms.md` or a feature document — and the domain document does not link to the code, because code moves and the domain does not.
- ALWAYS add newly created files to GIT immediately after creation.
- Commit directly to `master`; do not create feature branches. Commit only the files of your own task (explicit pathspecs) — the working tree may hold unrelated uncommitted work.
- A commit message is one short subject line describing the change, with no body. Never add co-authorship or any other attribution of an agent or AI (no `Co-Authored-By` trailers, no "Generated with" lines).
- Every feature is done only when ALL its error paths work and are shown to the user properly, not just the happy path.
- When the IDE is in 'Ask' (readonly) mode, it is STRICTLY FORBIDDEN to do anything except answering the user's question. No file modifications or tool calls that change state are allowed.
- ALWAYS use MCP tools (JetBrains IDE) when available for code search, file reading, navigation, and locating files, methods, and classes instead of Grep/Glob/Read/Bash.
- When checking file problems via IDE (`get_file_problems`), ALWAYS request ALL severity levels (`errorsOnly: false`). Never use `errorsOnly: true` or rely on the default — weak warnings (unused imports, unused parameters, etc.) must be caught too.
- Do not scan the whole project by file extension. Use targeted paths or direct file reads instead.
- Do not run naive recursive searches over the entire repository. Pick the specific directories from the documented project structure that match the task.
- Do not use `em` for icon sizes when fixed pixel size is possible. Use `px` via component/theme CSS variables.

### Mandatory Task Workflow
Every task follows these stages in order. Do not merge stages or continue past an approval gate without explicit user approval.

1. The user provides a task.
2. Research the relevant code without changing project files. Briefly describe the essence of the proposed fix as clear implementation steps, then wait for approval.
3. **Red.** After approval, add or update tests for the requested behavior and run only those tests. Confirm that they fail for the expected reason, then wait for approval of the tests. With the request for approval, list every test briefly by what it checks for the business, not by its name: "the button works", "this action leads to that page". If no meaningful automated test can be written, explain why and wait for explicit approval to proceed without one.
4. **Green.** After test approval, implement the minimum change that makes the new tests pass, run those tests, refactor with them green, and run only the relevant linters. Do not run the full test suites, Psalm, or other validation commands at this stage. If the change touches the Angular app, build it (see the build command in `docs/angular.md`) before handing it to the user — the user checks the built bundle in the browser, not the sources.
5. The user tests and reviews the implementation. Apply their feedback within the same implementation stage and run only the relevant linters after each code update, rebuilding the Angular app before each hand-off when it changed.
6. After the user explicitly approves the implementation, run the relevant test suites, Psalm, required builds, and any other checks mandated by the task-specific documentation.
7. When all final checks pass, report the result and wait for a separate, explicit approval to commit. Only then commit the files belonging to the task with a short commit message describing the completed change. No other approval implies this one — not an approval of the implementation, and not a request to work through several tasks unattended: such work stays as uncommitted changes until the user says to commit.

An approval advances only the next pending gate. Requirements elsewhere in this file and the linked documentation still apply; their validation commands are deferred to the final validation stage when this workflow requires it.

## DOCUMENTATION TREE

Read ONLY the documents relevant to your task.

### Core Documentation
- **[docs/domain.md](docs/domain.md)** - Project domain and entities: WHAT the site does, never HOW
- **[docs/features/](docs/features/)** - How individual features are built: the implementation behind a domain document
- **[docs/local-http.md](docs/local-http.md)** - How to reach the local site over HTTP to verify a change
- **[docs/i18n.md](docs/i18n.md)** - Translations and interface language: new text is frontend-only, backend translations are legacy

### Backend (PHP)
- **[docs/cms.md](docs/cms.md)** - CMS structure, modules, actions, privileges, view system
- **[docs/php.md](docs/php.md)** - PHP coding standards, DDD, SOLID, immutability, type safety
- **[docs/testing.md](docs/testing.md)** - Testing guidelines, unit vs integration tests, mocking, test doubles

### Frontend (Angular)
- **[angular.md](docs/angular.md)** - Angular rules, FSD architecture, standalone components
- **[styles.md](docs/styles.md)** – SCSS rules, CSS variables, typography, themes, layout
- **[design-system.md](docs/design-system.md)** – Design system principles, colors, spacing, shadows, borders

### Legacy
- **[legacy-frontend.md](docs/legacy-frontend.md)** – Legacy Smarty templates, CSS naming conventions, buttons, layout

## COMMANDS

```bash
# PHP tests
composer test

# Static analysis
composer psalm

# Angular build (required after any changes to ng-zxart/ — see docs/angular.md)
composer build

# Angular tests and lint
cd ng-zxart && npm test
cd ng-zxart && npm run lint

# Check the running site (always from inside the container — see docs/local-http.md)
docker compose exec -T app curl -s http://zxart.loc/prod/589898
```

## PROJECT STRUCTURE

- `/project/` - Main domain code (extends CMS structure)
  - `/project/core/ZxArt/` – Modern services with namespaces (all new code goes here)
  - `/project/core/` - Legacy services, models, helpers
  - `/project/modules/structureElements/{type}/` - Module code by element type
  - `/project/templates/public/` - Smarty templates (legacy view system)
  - `/project/css/public/` - Legacy CSS (auto-bundled)
- `/ng-zxart/` - Angular 19 frontend
  - `/ng-zxart/src/app/entities/` - Domain entity components and DTOs (FSD entities layer)
  - `/ng-zxart/src/app/features/` - Feature modules (FSD structure)
  - `/ng-zxart/src/app/shared/ui/` - Design system primitives (domain-agnostic)
  - `/ng-zxart/src/app/shared/theme/` - CSS variables and themes
- `/api/` - OpenAPI specs (update after any API changes)
- `/trickster-cms/` - CMS-functions related code 
- `/tests/` - PHPUnit tests
- `/docs/` - All documentation
