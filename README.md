# 🔌 apidiff

**1-second local OpenAPI 3.x breaking-change detector — compare `old.yaml` vs. `new.yaml` (or JSON) to catch removed endpoints, deleted HTTP methods, newly required fields, and response type breaks in CI.**

[![CI](https://github.com/farryq/apidiff/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/apidiff/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node >= 20](https://img.shields.io/badge/Node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)

## Quick Start

```bash
# Preview immediately with built-in demo OpenAPI specs
npx @farryq/apidiff --demo

# Fail CI on any breaking API change
npx @farryq/apidiff openapi.v1.yaml openapi.v2.yaml --fail-on-breaking --format markdown
```

## License

[MIT](LICENSE) © 2026 apidiff contributors


## Interactive Browser Companion (100% Offline)

Need a fast side-by-side visual JSON or code diff in your browser with zero server uploads?
- Try **[DiffSnap — 100% Offline Diff Tool](https://diff.qufengyu.com)**
- Full-stack repo audit: `npx @farryq/repoguard .`


## v0.6.0 Automated Semver Bump for CI (`--semver`)

Pipe OpenAPI diff results directly into release automation (`major`, `minor`, or `none`):

```bash
BUMP=$(npx -y @farryq/apidiff openapi-old.yaml openapi-new.yaml --semver)
echo "Recommended release bump: $BUMP"
```
