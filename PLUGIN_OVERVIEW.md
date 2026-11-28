# Prompt Templates — overview

## What you get

An empty composer plus one character and the templates you wrote are in front of
you: name, argument hint in dim text, description. Enter puts the expanded text
into the draft, ready to edit and send. Your templates stay files.

## How it works

The server reads `<dataDir>/templates/<name>.md` once per plugin load — frontmatter
`description` and `argument-hint`, body with an optional `$ARGUMENTS` token. The
composer customization watches the draft; a lone trigger character in an empty
draft closes bb's command menu and opens this plugin's popup, where the typing
continues as a filter. Picking a row replaces the whole draft with the body and
`$ARGUMENTS` filled from whatever followed the name.

bb 0.50 offers no API for a non-provider plugin to add rows to the native
command menu, so the list is the plugin's own popup and the command menu is
dismissed while it is open.

## Requirements

- BB with plugin SDK 0.6.157 or newer.
- Templates in `<dataDir>/templates`; reload the plugin after editing one.

## Boundaries

- A template without `$ARGUMENTS` ignores typed arguments.
- The trigger is one character; `@` and `$` are bb's mention triggers.
- The list is a snapshot of the folder at plugin load, not a file watcher.
