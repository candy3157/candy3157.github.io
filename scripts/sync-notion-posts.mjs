import { render } from "./notion-render.mjs";
import os from "node:os";
import { Client } from "@notionhq/client";
import fs from "node:fs/promises";
import path from "node:path";
import yaml from "js-yaml";

const { NOTION_TOKEN, NOTION_DATA_SOURCE_ID } = process.env;

if (!NOTION_TOKEN || !NOTION_DATA_SOURCE_ID) {
  throw new Error("NOTION_TOKEN and NOTION_DATA_SOURCE_ID are required.");
}

const notion = new Client({ auth: NOTION_TOKEN });
const dataSourceId = NOTION_DATA_SOURCE_ID;
const postImageRoot = path.join("assets", "images", "posts");

const text = (rich = []) => rich.map((r) => r.plain_text).join("");

const propText = (props, name) =>
  text(props[name]?.rich_text || props[name]?.title || []);

const propMulti = (props, name) =>
  props[name]?.multi_select?.map((v) => v.name) || [];

const propOption = (props, name) =>
  props[name]?.status?.name || props[name]?.select?.name || "";

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^\w가-힣-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

async function getPages() {
  const pages = [];
  let cursor;

  do {
    const res = await notion.dataSources.query({
      data_source_id: dataSourceId,
      start_cursor: cursor,
      sorts: [{ property: "Published Date", direction: "descending" }],
    });

    pages.push(...res.results);
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);

  return pages;
}

async function getBlocks(blockId) {
  const blocks = [];
  let cursor;

  do {
    const res = await notion.blocks.children.list({
      block_id: blockId,
      start_cursor: cursor,
      page_size: 100,
    });

    blocks.push(...res.results);
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);

  return blocks;
}

function getPageMetadata(page) {
  const props = page.properties;
  const title = propText(props, "Title");
  const dateRaw = props["Published Date"]?.date?.start;
  const date = (dateRaw || page.created_time).slice(0, 10);
  const slug = propText(props, "Slug") || slugify(title);
  const categories = propMulti(props, "Categories");
  const tags = propMulti(props, "Tags").map((tag) => tag.toLowerCase());
  if (!title.trim() || !slug || !/^[\p{L}\p{N}_-]+$/u.test(slug) || !/^\d{4}-\d\d-\d\d$/.test(date)) {
    throw Error("Invalid Title, Slug or date for " + page.id);
  }
  const postKey = `${date}-${slug}`;
  const filePath = path.join("_posts", `${date}-${slug}.md`);
  const imageDir = path.join(postImageRoot, postKey);
  const imageUrlPrefix = `/assets/images/posts/${postKey}`;

  return { title, date, categories, tags, filePath, imageDir, imageUrlPrefix };
}

function imageUrlFromBlock(data) {
  if (data.type === "external") return data.external.url;
  if (data.type === "file") return data.file.url;

  return "";
}

function imageExtensionFromContentType(contentType) {
  const type = contentType.split(";")[0].trim().toLowerCase();

  if (type === "image/jpeg") return ".jpg";
  if (type === "image/png") return ".png";
  if (type === "image/gif") return ".gif";
  if (type === "image/webp") return ".webp";
  if (type === "image/svg+xml") return ".svg";

  return "";
}

function imageExtensionFromUrl(url) {
  try {
    const extension = path.extname(new URL(url).pathname).toLowerCase();
    const supportedExtensions = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"]);

    return supportedExtensions.has(extension) ? extension : "";
  } catch {
    return "";
  }
}

async function saveImage(stage, metadata, data, filename) {
  const url = imageUrlFromBlock(data);
  if (!url || !url.startsWith("https://")) throw Error("Image URL missing or not HTTPS");
  let response;
  for (let i = 0; i < 3; i++) {
    try {
      response = await fetch(url, {signal: AbortSignal.timeout(30000)});
      if (response.ok) break;
    } catch { response = null; }
    await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
  }
  if (!response?.ok) throw Error("Image download failed: " + (response?.status || "network error"));
  const mime = (response.headers.get("content-type") || "").split(";")[0].trim();
  const ext = imageExtensionFromContentType(mime) ||
    (mime === "application/octet-stream" && imageExtensionFromUrl(url));
  if (!ext) throw Error("Unexpected image type " + mime);
  const bytes = Buffer.from(await response.arrayBuffer());
  const signatures = {
    ".jpg": "ffd8ff", ".jpeg": "ffd8ff", ".png": "89504e470d0a1a0a",
    ".gif": "47494638", ".webp": "52494646",
  };
  const valid = ext === ".svg"
    ? /<svg[\s>]/i.test(bytes.subarray(0, 4096).toString())
    : bytes.subarray(0,8).toString("hex").startsWith(signatures[ext]);
  if (!valid) throw Error("Unexpected image contents");
  await fs.writeFile(path.join(stage, metadata.imageDir, filename + ext), bytes);
  return metadata.imageUrlPrefix + "/" + filename + ext;
}

async function convert(stage, page, meta) {
  const stats = {};
  let top = 0;
  await fs.mkdir(path.join(stage, meta.imageDir), {recursive: true});
  const body = await render(await getBlocks(page.id), getBlocks, async (data, id, depth) => {
    const filename = depth ? "nested-" + id.replaceAll("-", "") : "image-" + String(++top).padStart(3, "0");
    const src = await saveImage(stage, meta, data, filename);
    return "{{ '" + src + "' | relative_url }}";
  }, stats);
  if (!body.trim()) throw Error("Blank post " + meta.filePath);
  const frontMatter = yaml.dump({
    layout: "post", title: meta.title, date: meta.date + " 00:00:00 +0900",
    categories: meta.categories, tags: meta.tags, notion_id: page.id,
  });
  await fs.writeFile(path.join(stage, meta.filePath), "---\n" + frontMatter + "---\n\n" + body + "\n");
  console.log(meta.filePath, JSON.stringify(stats));
}

function frontMatterFromMarkdown(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};

  return yaml.load(match[1]) || {};
}


async function sync(stage) {
  const pages = await getPages();
  const byId = new Map(pages.map(p => [p.id, p]));
  const targets = new Map();
  const existing = new Map();
  const obsolete = [];
  for (const name of await fs.readdir("_posts")) {
    if (!name.endsWith(".md")) continue;
    const file = path.join("_posts", name);
    const old = frontMatterFromMarkdown(await fs.readFile(file, "utf8"));
    existing.set(file, old.notion_id);
    if (!old.notion_id) continue;
    const current = byId.get(old.notion_id);
    if (!current || !propOption(current.properties, "Status")) {
      throw Error("Missing page or status, refusing to remove " + file);
    }
    if (propOption(current.properties, "Status") !== "Published" || getPageMetadata(current).filePath !== file)
      obsolete.push(file);
  }
  const slugs = new Set([...existing].filter(([,id]) => !id).map(([file]) =>
    path.basename(file, ".md").slice(11).toLowerCase()));
  for (const page of pages) {
    if (propOption(page.properties, "Status") !== "Published") continue;
    const meta = getPageMetadata(page);
    const slug = path.basename(meta.filePath, ".md").slice(11).toLowerCase();
    if (slugs.has(slug) || (existing.has(meta.filePath) && existing.get(meta.filePath) !== page.id))
      throw Error("Post collision: " + meta.filePath);
    slugs.add(slug);
    targets.set(page, meta);
  }
  if (!targets.size) throw Error("Empty published set; original files preserved");
  await fs.mkdir(path.join(stage, "_posts"));
  for (const [page, meta] of targets) await convert(stage, page, meta);
  // Only update the checkout once every page, block and image is available.
  // The workflow publishes a single commit after the build passes.
  for (const meta of targets.values()) {
    await fs.mkdir(meta.imageDir, {recursive:true});
    const dir = path.join(stage, meta.imageDir);
    const names = await fs.readdir(dir);
    for (const name of names) await fs.copyFile(path.join(dir,name),path.join(meta.imageDir,name));
    await fs.copyFile(path.join(stage,meta.filePath),meta.filePath);
    for (const name of await fs.readdir(meta.imageDir)) {
      if (/^(image-\d+|nested-[a-f0-9]+)\.(png|jpe?g|webp|gif|svg)$/i.test(name) && !names.includes(name))
        await fs.unlink(path.join(meta.imageDir, name));
    }
  }
  for (const file of obsolete) {
    await fs.unlink(file);
    await fs.rm(path.join(postImageRoot, path.basename(file, ".md")), {recursive:true, force:true});
  }
  console.log("Synced " + targets.size + " Notion posts. Removed " + obsolete.length + " old paths.");
}

const stage = await fs.mkdtemp(path.join(os.tmpdir(), "notion-sync-"));
try { await sync(stage); }
finally { await fs.rm(stage, {recursive:true, force:true}); }
