# bb-plugin-templates

Type the trigger character (`=` by default) in an empty BB composer, pick a
template, get its text in the draft. Nothing is injected into the agent's
context — the expanded text is an ordinary message.

## Install

```
bb plugin install git:https://github.com/Psinion/bb-plugin-templates.git --yes
```

BB clones the repository, installs the plugin's dependencies and builds it
itself — no `npm install`, no `bb plugin build` on the target machine. Needs BB
0.50 or newer (plugin SDK 0.6.157+); with no `@<ref>` the default branch is
what gets installed.

The list is empty until you write templates into `~/.bb/templates` — the folder
is per BB install, on Windows `C:\Users\<you>\.bb\templates`. Templates are not
shipped by the plugin; their format is below. Reload after editing a file and
check what the server loaded:

```
bb plugin reload templates
bb templates list          # root path, trigger character, loaded templates
```

Later: `bb plugin update templates` to pull a newer version, `bb plugin remove
templates` to drop the plugin and its settings.

## Layout

```
~/.bb/templates/<name>.md
```

```markdown
---
description: One line shown in the list.
argument-hint: "topic"
---

Read and follow the instructions in:
- `path/to/SKILL.md`

$ARGUMENTS
```

Everything typed after the name replaces `$ARGUMENTS`; a body without that token
ignores typed arguments. Files starting with `_` and subdirectories are ignored.
The list is scanned when the plugin loads — after editing a file run
`bb plugin reload templates`.

## Usage

- Type `=` with an empty draft → the template list opens; keep typing to filter,
  arrows to move, `Tab` to drop the selected name into the filter, Enter to
  insert, Escape to cancel (the `=` is removed). The characters you type after
  the trigger land in the list's own filter field, which BB focuses for you; the
  draft keeps the trigger character until you choose or cancel. The list fills
  the composer's width.
- Arguments have two entrances. `Tab` on the selected row writes its name into
  the filter, so you type ` <arguments>` there and press Enter (the footer
  echoes them); or press Enter with the filter holding only a name and type the
  arguments in the draft — a template whose `$ARGUMENTS` is at the end is
  expanded with an empty last line and the caret parked there. You can also type
  `name arguments` straight into the filter.
- Or the `+` menu → "Prompt templates".
- `bb templates list [--json]` — what the server has loaded, plus the root path
  and the trigger character.

## Settings

| Key | Default | Meaning |
| --- | --- | --- |
| `trigger` | `=` | Single character that opens the list. Avoid `/`, `$` and `@` — BB owns them: its command menu opens on `/` and `$`, and a plugin cannot suppress that menu. |

```
bb plugin config templates set trigger !
bb plugin reload templates   # the trigger is read once per plugin load
```

## Development

```
npm install
bb plugin build                # dist/ for a local path: install; git: builds it itself
bb plugin install . --yes      # install this checkout instead of the repository
bb plugin dev                  # rebuild + reload on every change
```

`git:` and `path:` sources replace each other for the same plugin id, so
switching a local checkout over to the repository — or back — is just the other
command, no removal in between.

Design decisions and open risks: `PLAN.md`.
