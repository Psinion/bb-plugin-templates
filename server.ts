// bb-plugin-templates — backend: reads <dataDir>/templates and serves the list
// to the composer popup and to `bb templates list`.
import { mkdir, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";

const templateSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  argumentHint: z.string().nullable(),
  body: z.string(),
});
export type Template = z.infer<typeof templateSchema>;

export const rpcContract = defineRpcContract({
  templates_list: {
    input: z.null(),
    output: z.object({
      root: z.string(),
      trigger: z.string(),
      templates: z.array(templateSchema),
    }),
  },
});

// `=`, not `/`: bb opens its own command menu on `/` and `$`, and a plugin
// cannot suppress that menu from a composer customization.
const DEFAULT_TRIGGER = "=";

/** Template files are `<name>.md` directly in the root; a `_`-prefixed file documents the root. */
function isTemplateFile(fileName: string): boolean {
  return fileName.endsWith(".md") && !fileName.startsWith("_") && !fileName.startsWith(".");
}

function templateNameOf(fileName: string): string {
  return fileName.slice(0, -".md".length);
}

/** A quoted frontmatter value keeps its leading spaces; an unquoted one keeps everything after the colon. */
function unquote(value: string): string {
  const trimmed = value.trim();
  const quote = trimmed[0];
  if ((quote === '"' || quote === "'") && trimmed.endsWith(quote) && trimmed.length > 1) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Frontmatter is two `---` fences plus `key: value` lines; everything after is body. Pi prompt
 * files use the same shape, so one file works in both tools. Windows editors write CRLF and
 * PowerShell 5.1 prepends a UTF-8 BOM, and both silently break a literal `---\n` test: the fence
 * goes unrecognized, the description vanishes from the list and the frontmatter leaks into the
 * text the composer inserts. So the file is normalized before anything is matched — the body the
 * composer inserts is LF too.
 */
export function parseTemplate(name: string, raw: string): Template {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  let description: string | null = null;
  let argumentHint: string | null = null;
  let body = text;
  if (text.startsWith("---\n")) {
    const closing = text.indexOf("\n---", 4);
    if (closing !== -1) {
      for (const line of text.slice(4, closing).split("\n")) {
        const separator = line.indexOf(":");
        if (separator === -1) continue;
        const key = line.slice(0, separator).trim().toLowerCase();
        const value = unquote(line.slice(separator + 1));
        if (key === "description" && value !== "") description = value;
        if (key === "argument-hint" && value !== "") argumentHint = value;
      }
      const afterFence = text.indexOf("\n", closing + 4);
      body = afterFence === -1 ? "" : text.slice(afterFence + 1);
    }
  }
  return { name, description, argumentHint, body: body.trim() };
}

/** First non-space character; an empty or whitespace-only setting falls back to the default. */
function normalizeTrigger(value: string | undefined): string {
  const single = (value ?? "").trim().slice(0, 1);
  return single === "" ? DEFAULT_TRIGGER : single;
}

export default async function plugin(bb: BbPluginApi) {
  const settings = bb.settings.define({
    trigger: {
      type: "string",
      label: "Trigger character",
      description:
        "Typed first in an empty composer to open the template list. Avoid /, $ and @ — bb owns them.",
      default: DEFAULT_TRIGGER,
    },
  });
  const trigger = normalizeTrigger((await settings.get()).trigger);
  const root = join(bb.server.experimental_dataDir, "templates");

  // Scanned once per plugin load; `bb plugin reload templates` re-scans.
  let cache: Template[] = [];

  async function scan(): Promise<void> {
    await mkdir(root, { recursive: true });
    const entries = await readdir(root, { withFileTypes: true });
    const templates: Template[] = [];
    for (const entry of entries) {
      if (!entry.isFile() || !isTemplateFile(entry.name)) continue;
      try {
        const raw = await readFile(join(root, entry.name), "utf8");
        const template = parseTemplate(templateNameOf(entry.name), raw);
        // A template with no description is almost always an unrecognized fence, not an
        // intentional blank, so say which file and what to fix instead of staying silent.
        if (template.description === null) {
          bb.log.warn(
            `${entry.name}: no description — the "---" fence must be the very first line; typed arguments will be ignored without $ARGUMENTS`,
          );
        }
        templates.push(template);
      } catch (cause) {
        bb.log.warn(`skipped ${entry.name}: ${String(cause)}`);
      }
    }
    cache = templates.sort((a, b) => a.name.localeCompare(b.name));
    bb.log.info(`templates: ${cache.length} in ${root}, trigger "${trigger}"`);
  }

  await scan();

  bb.rpc.register(rpcContract, {
    templates_list: async () => ({ root, trigger, templates: cache }),
  });

  const usage = ["Usage:", "  bb templates list [--json]"].join("\n");
  bb.cli.register({
    name: "templates",
    summary: "List the prompt templates the composer's template list offers",
    commands: [
      { name: "list", summary: "List templates", usage: "bb templates list [--json]" },
    ],
    async run(argv) {
      const json = argv.includes("--json");
      const [command, ...rest] = argv.filter((arg) => arg !== "--json");
      if (command !== undefined && command !== "list") return { exitCode: 1, stderr: usage };
      if (rest.length > 0) return { exitCode: 1, stderr: usage };
      const rows = cache.map((template) =>
        [
          template.name,
          template.argumentHint ?? "",
          template.description ?? "<no description>",
        ].join("  "),
      );
      const text = cache.length === 0 ? `No templates in ${root}.` : rows.join("\n");
      return {
        exitCode: 0,
        stdout: json ? JSON.stringify({ root, trigger, templates: cache }) : text,
      };
    },
  });

  bb.onDispose(() => {
    cache = [];
  });
}
