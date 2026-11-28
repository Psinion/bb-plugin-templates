---
name: prompt-templates
description: List the prompt templates BB's composer offers on the trigger character, and where those template files live.
---

# Prompt templates

BB's composer opens a template list when the draft is empty and the trigger
character (by default `=`) is typed first. Templates are Markdown files read
once per plugin load from `<dataDir>/templates/<name>.md`.

Each file has `description` and optional `argument-hint` frontmatter plus a body;
`$ARGUMENTS` in the body receives everything typed after the template name. A
body without that token ignores typed arguments.

In the composer list: arrows move, `Tab` writes the selected name into the list's
filter so arguments can be typed after it, Enter expands the template into the
draft, Escape closes it.

- `bb templates list [--json]` — list the templates the server has loaded, with
  the root path and the configured trigger character.

Editing a template file needs a plugin reload to be picked up:
`bb plugin reload templates`.
