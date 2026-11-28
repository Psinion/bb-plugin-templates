# bb-plugin-templates

Type the trigger character (`=` by default) in an empty BB composer, pick a
template, get its text in the draft. Nothing is injected into the agent's
context — the expanded text is an ordinary message.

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

## Build and install

```
npm install
bb plugin build
bb plugin install . --yes
bb plugin dev          # rebuild + reload on every change
```

Design decisions and open risks: `PLAN.md`.
