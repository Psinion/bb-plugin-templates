// bb-plugin-templates — frontend: the composer's template list.
//
// Compiled by `bb plugin build` into dist/app.js + dist/app.css. React and
// @get-bb/plugin-sdk/app come from the BB app at load time, so this file is
// loaded by BB and never imported directly.
import { useEffect, useMemo, useRef, useState } from "react";
import { definePluginApp, useComposer, useRpc } from "@get-bb/plugin-sdk/app";
import type { rpcContract, Template } from "./server";
import "./app.css";

const POPUP_ID = "template-picker";
const ARGUMENTS_TOKEN = "$ARGUMENTS";

// The rich-text rule runs synchronously and cannot await the settings RPC, so
// the loaded trigger is cached here and the next draft change repaints with it.
let triggerChar = "=";

type TemplateList = { root: string; trigger: string; templates: Template[] };
type TemplateListView = TemplateList & { error: string | null };

function useTemplateList(): TemplateListView {
  const rpc = useRpc<typeof rpcContract>();
  const [list, setList] = useState<TemplateList | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    rpc.call("templates_list").then(
      (result) => {
        if (!mounted) return;
        triggerChar = result.trigger;
        setList(result);
      },
      (cause: unknown) => {
        if (mounted) setError(cause instanceof Error ? cause.message : String(cause));
      },
    );
    return () => {
      mounted = false;
    };
  }, [rpc]);
  return {
    root: list?.root ?? "",
    trigger: list?.trigger ?? triggerChar,
    templates: list?.templates ?? [],
    error,
  };
}

/** The filter's first token names the template; the rest is what `$ARGUMENTS` receives. */
function splitFilter(filter: string): { name: string; args: string } {
  const trimmed = filter.trim();
  const breakPoint = trimmed.search(/\s/);
  if (breakPoint === -1) return { name: trimmed, args: "" };
  return { name: trimmed.slice(0, breakPoint), args: trimmed.slice(breakPoint + 1).trim() };
}

/** A template without the token keeps its body as-is: typed arguments are dropped, never appended. */
function expand(template: Template, args: string): string {
  const at = template.body.indexOf(ARGUMENTS_TOKEN);
  if (at === -1) return template.body;
  const before = template.body.slice(0, at).replace(/[ \t]+$/, "");
  const after = template.body.slice(at + ARGUMENTS_TOKEN.length);
  if (args !== "") return (before + args + after).trim();
  // Nothing typed yet: keep the token's line empty, so the caret composer.focus()
  // parks at the end sits where the arguments belong.
  const joined = before + after;
  return /\n\s*$/.test(joined) ? joined.replace(/\s+$/, "") + "\n\n" : joined.trim();
}

/** Prefix matches first, then any-name matches; both stay alphabetical. */
function filterTemplates(templates: readonly Template[], name: string): Template[] {
  if (name === "") return [...templates];
  const needle = name.toLowerCase();
  const starts = templates.filter((template) => template.name.toLowerCase().startsWith(needle));
  const contains = templates.filter(
    (template) =>
      !template.name.toLowerCase().startsWith(needle) &&
      template.name.toLowerCase().includes(needle),
  );
  return [...starts, ...contains];
}

/**
 * Mounted above every composer as an empty banner: its only job is to watch the
 * draft and open this plugin's popup. `experimental_useComposerCommandSearch`
 * is not used here because it throws outside an `experimental_composer`
 * component, and the default trigger avoids bb's own `/` menu instead.
 */
function TriggerWatcher() {
  const composer = useComposer();
  const { error, root, templates } = useTemplateList();
  const [refused, setRefused] = useState(false);
  const text = composer.text;

  useEffect(() => {
    if (text !== triggerChar) {
      setRefused(false);
      return;
    }
    if (!composer.experimental_openPopup(POPUP_ID)) {
      setRefused(true);
      composer.replace({ text: "", mentions: [] });
    }
  }, [composer, text]);

  if (error !== null) {
    return <div className="bbtpl-note">Prompt templates: {error}</div>;
  }
  if (refused) {
    return (
      <div className="bbtpl-note">
        Prompt templates: BB refused to open the template list in this composer.
      </div>
    );
  }
  if (templates.length === 0) {
    return (
      <div className="bbtpl-note">
        Prompt templates: no templates in {root || "<dataDir>/templates"} — add
        <code> &lt;name&gt;.md</code> files, then run <code>bb plugin reload templates</code>.
      </div>
    );
  }
  return null;
}

function TemplatePicker() {
  const composer = useComposer();
  const { templates, error } = useTemplateList();
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const matches = useMemo(
    () => filterTemplates(templates, splitFilter(filter).name),
    [templates, filter],
  );
  const selectedIndex = Math.min(active, Math.max(matches.length - 1, 0));

  useEffect(() => {
    // Dismissal is host-owned (Escape, outside click), so the trigger character
    // the user typed is cleaned up when this popup unmounts by any of them.
    return () => {
      if (composer.text === triggerChar) composer.replace({ text: "", mentions: [] });
    };
  }, [composer]);

  function choose(template: Template): void {
    const { args } = splitFilter(filter);
    composer.replace({ text: expand(template, args), mentions: [] });
    composer.experimental_closePopup();
    composer.focus();
  }

  /** Writes the name into the filter, leaving the caret ready for arguments. */
  function commitName(template: Template): void {
    const next = `${template.name} `;
    setFilter(next);
    setActive(0);
    const input = inputRef.current;
    if (input !== null) {
      input.focus();
      input.setSelectionRange(next.length, next.length);
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (matches.length === 0 ? 0 : (index + 1) % matches.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (matches.length === 0 ? 0 : (index - 1 + matches.length) % matches.length));
    } else if (event.key === "Tab") {
      // Tab keeps the popup open: the name lands in the filter so arguments can
      // be typed after it. Enter is what expands and closes.
      event.preventDefault();
      const template = matches[selectedIndex];
      if (template !== undefined) commitName(template);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const template = matches[selectedIndex];
      if (template !== undefined) choose(template);
    }
  }

  return (
    <div className="bbtpl-popup" onKeyDown={onKeyDown}>
      <input
        ref={inputRef}
        className="bbtpl-filter"
        role="combobox"
        aria-expanded="true"
        aria-controls="bbtpl-list"
        aria-autocomplete="list"
        value={filter}
        placeholder="template name, then arguments"
        spellCheck={false}
        onChange={(event) => {
          setFilter(event.target.value);
          setActive(0);
        }}
      />
      {error !== null ? <div className="bbtpl-note">{error}</div> : null}
      <div className="bbtpl-group">Templates</div>
      <div id="bbtpl-list" ref={listRef} className="bbtpl-list" role="listbox" aria-label="Templates">
        {matches.length === 0 ? (
          <div className="bbtpl-note">Nothing found.</div>
        ) : (
          matches.map((template, index) => (
            <button
              key={template.name}
              type="button"
              role="option"
              aria-selected={index === selectedIndex}
              className="bbtpl-row"
              data-active={index === selectedIndex ? "true" : undefined}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(template)}
            >
              <span className="bbtpl-name">{template.name}</span>
              {template.argumentHint !== null ? (
                <span className="bbtpl-hint">{template.argumentHint}</span>
              ) : null}
              {template.description !== null ? (
                <span className="bbtpl-desc">{template.description}</span>
              ) : null}
            </button>
          ))
        )}
      </div>
      <div className="bbtpl-keys">
        <span>&uarr;&darr; move</span>
        <span>Tab name</span>
        <span>&crarr; insert</span>
        <span>Esc close</span>
        <span className="bbtpl-keys-hint">
          {splitFilter(filter).args === ""
            ? "type a space after the name for arguments"
            : `arguments: ${splitFilter(filter).args}`}
        </span>
      </div>
    </div>
  );
}

export default definePluginApp((app) => {
  app.composer.customize({
    id: "prompt-templates",
    banners: [{ id: "trigger-watcher", chrome: "bare", component: TriggerWatcher }],
    experimental_popups: [{ id: POPUP_ID, label: "Prompt templates", component: TemplatePicker }],
    plusMenu: [
      {
        id: "prompt-templates",
        label: "Prompt templates",
        description: "Insert a template from the templates folder",
        run: ({ composer }) => {
          composer.experimental_openPopup(POPUP_ID);
        },
      },
    ],
    richText: {
      effects: [
        {
          id: "trigger",
          match: (text) => (text === triggerChar ? [{ from: 0, to: 1 }] : []),
          className: "bbtpl-dim",
        },
      ],
    },
  });
});
