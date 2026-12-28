// Convert Notion blocks without fetching the contents of linked private pages.
const escape = (s = "") => String(s).replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
  .replaceAll("{", "&#123;");

function link(label, href) {
  if (!href || !/^(https?:\/\/|mailto:|\/|#)/i.test(href)) return label;
  return '<a href="' + escape(href) + '">' + label + '</a>';
}

export function rich(parts = []) {
  return parts.map(part => {
    let s = escape(part.plain_text).replaceAll("\n", "<br>");
    const flags = part.annotations || {};
    for (const [flag, tag] of Object.entries({
      code: "code", bold: "strong", italic: "em", strikethrough: "del", underline: "u",
    })) {
      if (flags[flag]) s = "<" + tag + ">" + s + "</" + tag + ">";
    }
    if (flags.color && flags.color !== "default") {
      const bg = flags.color.endsWith("_background");
      const color = flags.color.replace("_background", "");
      if (/^(gray|brown|orange|yellow|green|blue|purple|pink|red)$/.test(color)) {
        s = '<span style="' + (bg ? 'background-color:color-mix(in srgb, ' + color + ' 18%, transparent)' : 'color:' + color) + '">' + s + '</span>';
      }
    }
    return link(s, part.href || part.text?.link?.url);
  }).join("");
}

function table(data, rows) {
  if (!rows.length || rows.some(r => r.type !== "table_row" ||
      r.table_row.cells.length !== data.table_width)) throw Error("Incomplete table");
  const lines = rows.map((r, i) => "<tr>" + r.table_row.cells.map((cell, j) => {
    const tag = (data.has_column_header && !i) || (data.has_row_header && !j) ? "th" : "td";
    return "<" + tag + ">" + rich(cell) + "</" + tag + ">";
  }).join("") + "</tr>");
  const head = data.has_column_header ? "<thead>" + lines.shift() + "</thead>" : "";
  return "<table>" + head + "<tbody>" + lines.join("") + "</tbody></table>";
}

export async function render(blocks, children, image, stats, trail = new Set()) {
  const result = [];
  for (const b of blocks) {
    const t = b.type, data = b[t] || {};
    stats[t] = (stats[t] || 0) + 1;
    const value = rich(data.rich_text);
    const id = data.synced_from?.block_id || b.id;
    if (trail.has(id)) throw Error("Circular block reference");
    const rows = b.has_children || data.synced_from ? await children(id) : [];
    if (t === "table") {
      result.push(table(data, rows));
      stats.rows = (stats.rows || 0) + rows.length;
      continue;
    }
    let nested = rows.length ? await render(rows, children, image, stats, new Set([...trail, id])) : "";
    let md;
    switch (t) {
      case "paragraph": md = value; break;
      case "heading_1": case "heading_2": case "heading_3": case "heading_4": case "heading_5": case "heading_6":
        md = "#".repeat(Number(t.at(-1))) + " " + value;
        break;
      case "bulleted_list_item": case "numbered_list_item": case "to_do": {
        const prefix = t === "numbered_list_item" ? "1. " : "- ";
        md = prefix + (t === "to_do" ? (data.checked ? "☑ " : "☐ ") : "") + value;
        nested = nested.replace(/^./gm, x => " ".repeat(prefix.length) + x);
        break;
      }
      case "quote": case "callout": {
        const icon = data.icon?.emoji;
        md = [(icon ? icon + " " : "") + value, nested].filter(Boolean).join("\n\n")
          .split("\n").map(line => "> " + line).join("\n");
        nested = "";
        break;
      }
      case "toggle":
        md = '<details markdown="1"><summary>' + value + "</summary>\n\n" + nested + "\n\n</details>";
        nested = "";
        break;
      case "divider": md = "---"; break;
      case "image": {
        const src = await image(data, b.id, trail.size);
        const alt = escape((data.caption || []).map(x => x.plain_text).join("") || "image");
        md = '<img src="' + src + '" alt="' + alt + '">' + (data.caption?.length ? "\n\n" + rich(data.caption) : "");
        break;
      }
      case "code": {
        const raw = data.rich_text.map(x => x.plain_text).join("");
        const fence = "~".repeat(Math.max(3, ...Array.from(raw.matchAll(/~+/g), m => m[0].length + 1)));
        const language = (data.language || "").replace(/[^a-zA-Z0-9_+#-]/g, "");
        md = fence + language + "\n" + raw + "\n" + fence;
        if (raw.includes("{%") || raw.includes("{{")) {
          if (raw.includes("endraw")) throw Error("Cannot escape Liquid in code");
          md = "{% raw %}\n" + md + "\n{% endraw %}";
        }
        if (data.caption?.length) md += "\n\n" + rich(data.caption);
        break;
      }
      case "table_of_contents": md = "* 목차\n{:toc}"; break;
      case "equation": md = "<pre>" + escape(data.expression) + "</pre>"; break;
      case "column": case "column_list": case "synced_block": md = ""; break;
      case "bookmark": case "embed": case "link_preview":
        md = link(rich(data.caption) || escape(data.url), data.url);
        break;
      case "alias": case "link_to_page": {
        const target = data[data.type] || data.page_id;
        if (!target) throw Error("Missing Notion page reference");
        md = link("Notion 페이지", "https://www.notion.so/" + target.replaceAll("-", ""));
        break;
      }
      case "unsupported":
        // API exposes no target metadata for this confirmed legacy page alias.
        if (b.id !== "3944b276-66b0-80d8-8086-fea336294aa1") {
          throw Error("Unknown unsupported Notion block " + b.id);
        }
        console.warn("Legacy Notion alias: preserving the original block link");
        md = link("Notion 원문 바로가기", "https://www.notion.so/3944b27666b080f58c9ad4f0880deb06#3944b27666b080d88086fea336294aa1");
        break;
      default: throw Error("Unsupported Notion block: " + t + " (" + b.id + ")");
    }
    result.push([md, nested].filter(Boolean).join("\n\n"));
  }
  return result.filter(Boolean).join("\n\n");
}
