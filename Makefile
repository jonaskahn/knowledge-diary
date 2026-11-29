# Knowledge hub
#
#   make            help
#   make setup      install dependencies and git hooks
#   make data       re-extract content from the book (idempotent)
#   make dev        local dev server on :5173
#   make ci         exactly what GitHub Actions runs
#
# GNU Make 3.81 ships with macOS, so no .ONESHELL and no new-fangled syntax.

SHELL := /bin/sh
.DEFAULT_GOAL := help
.PHONY: help setup doctor data check-data knowledge knowledge-report diagrams indexes search build preview dev lint fmt typecheck test test-docker e2e e2e-docker budget ci ci-docker clean gh-init links release

SOURCE ?= content-source/interview-walkthrough.html
PNPM ?= pnpm
PORT ?= 5173

help: ## show this help
	@grep -E '^[a-z-]+:.*?## ' $(MAKEFILE_LIST) | sed 's/:.*## /\t/' | column -t -s "	"

setup: ## install dependencies, hooks and the browser for e2e
	$(PNPM) install --frozen-lockfile
	git config core.hooksPath .githooks || true
	$(PNPM) exec playwright install chromium --with-deps 2>/dev/null || $(PNPM) exec playwright install chromium

doctor: ## check the toolchain
	@printf '%-12s %s\n' node "$$(node -v)"
	@printf '%-12s %s\n' pnpm "$$($(PNPM) -v)"
	@printf '%-12s %s\n' make "$$(make --version | head -1)"
	@printf '%-12s %s\n' git "$$(git --version | cut -d' ' -f3)"
	@printf '%-12s %s\n' gh "$$(gh --version | head -1 | cut -d' ' -f3)"
	@printf '%-12s %s\n' source "$$(test -f $(SOURCE) && echo present || echo MISSING)"
	@gh auth status >/dev/null 2>&1 && echo "gh        authenticated" || echo "gh        NOT authenticated"

data: ## re-extract content, diagrams, indexes and search from the book
	@test -f $(SOURCE) || (echo "missing $(SOURCE)"; exit 1)
	SOURCE=$(SOURCE) node scripts/extract-content.mjs
	node scripts/make-diagrams.mjs
	node scripts/make-indexes.mjs
	node scripts/make-lessons-index.mjs
	node scripts/make-search-index.mjs
	node scripts/check-data.mjs

check-data: ## verify the content invariants (24/10/371/268/55/48/133/27/26)
	node scripts/check-data.mjs

knowledge: ## validate authored knowledge and fail on uncited claims
	node scripts/lint-knowledge.mjs

knowledge-report: ## which topics still need authoring
	node scripts/knowledge-report.mjs

diagrams: ## report which figures can be lifted to 3D
	node scripts/make-diagrams.mjs

indexes: ## rebuild questions.json, walk.json and the lesson title index
	node scripts/make-indexes.mjs
	node scripts/make-lessons-index.mjs

search: ## rebuild the search index
	node scripts/make-search-index.mjs

dev: ## dev server
	$(PNPM) dev --port $(PORT)

build: ## production build into dist/
	$(PNPM) build

preview: build ## preview the production build
	$(PNPM) preview --port $(PORT)

lint: ## prettier check
	$(PNPM) lint

fmt: ## format everything
	$(PNPM) format

typecheck: ## svelte-check + tsc
	$(PNPM) check

test: ## unit tests
	$(PNPM) test

e2e: ## playwright against the dev server
	$(PNPM) e2e

test-docker: ## unit tests inside the pinned Playwright image
	docker compose run --rm --build unit

e2e-docker: ## playwright inside the pinned Playwright image
	docker compose run --rm --build e2e

budget: ## bundle and payload budgets
	node scripts/check-budget.mjs

ci: lint typecheck test build budget e2e ## the whole pipeline, same as CI

ci-docker: lint typecheck build budget test-docker e2e-docker ## CI with both test suites in Docker

clean: ## remove build output and caches
	rm -rf dist node_modules/.vite .svelte-kit test-results playwright-report

gh-init: ## create the GitHub repo, push, and enable Pages
	@test -n "$$(git remote get-url origin 2>/dev/null)" && echo "origin already set" || gh repo create jonaskahn/knowledge-diary --public --source=. --remote=origin --push
	@gh api -X POST repos/jonaskahn/knowledge-diary/pages -f build_type=workflow >/dev/null 2>&1 && echo "pages: workflow build enabled" || echo "pages: already configured"

links: ## report unreachable reference URLs (never fails)
	node scripts/check-links.mjs

release: ## commit and push (MSG="...")
	@test -n "$(MSG)" || (echo 'usage: make release MSG="what changed"'; exit 1)
	git add -A
	git commit -m "$(MSG)"
	git push
