const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value, max = 2_000, required = false) =>
  typeof value === "string" && value.length <= max && (!required || value.trim().length > 0);
const optionalText = (value, max = 2_000) => value === undefined || text(value, max);
const safeHref = (value) => {
  if (typeof value !== "string" || !value || /[\u0000-\u001f\u007f\\]/.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try { return ["http:", "https:", "mailto:"].includes(new URL(value).protocol); } catch { return false; }
};
const safeImage = (value) => typeof value === "string" && value.length <= 300
  && (/^\/uploads\/[0-9a-f-]{36}\.(png|jpg|webp|gif)$/i.test(value) || /^https:\/\/[^\s]+$/i.test(value));
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const PAGE_PATH = /^(?:\/(?:|work|about|journal|contact|privacy|terms|search)(?:\.html)?|\/pages\/[a-z0-9-]{1,64})$/;
export const BLOCK_TYPES = Object.freeze([
  "hero", "richText", "projectGrid", "experienceTimeline", "skills", "services",
  "testimonials", "postList", "contactCta", "spacer", "image", "columns", "customElement"
]);
const STYLE_OPTIONS = Object.freeze({
  alignment: ["start", "center", "end"],
  background: ["default", "surface", "accent", "transparent"],
  spacing: ["compact", "normal", "spacious"]
});

function validStyles(value) {
  return value === undefined || (isRecord(value)
    && Object.entries(value).every(([key, choice]) => STYLE_OPTIONS[key]?.includes(choice)));
}

function collectBlockIdsAndCustom(blocks, ids, customIds, depth, count) {
  if (!Array.isArray(blocks)) return false;
  for (const block of blocks) {
    count.value += 1;
    if (count.value > 100 || depth > 4 || !isRecord(block) || !ID.test(block.id)
      || ids.has(block.id) || !BLOCK_TYPES.includes(block.type) || block.version !== 1
      || !isRecord(block.data) || !validStyles(block.styles)) return false;
    ids.add(block.id);
    const data = block.data;
    switch (block.type) {
      case "hero":
        if (!optionalText(data.eyebrow, 160) || !text(data.title, 500, true) || !optionalText(data.body, 4_000)
          || !optionalText(data.ctaLabel, 120) || (data.ctaHref !== undefined && (!text(data.ctaHref, 300) || !safeHref(data.ctaHref)))) return false;
        break;
      case "richText":
        if (!optionalText(data.heading, 300) || !Array.isArray(data.paragraphs) || data.paragraphs.length > 30
          || !data.paragraphs.every((paragraph) => text(paragraph, 4_000, true))) return false;
        break;
      case "projectGrid":
      case "experienceTimeline":
      case "skills":
      case "services":
      case "testimonials":
      case "postList":
        if (!optionalText(data.heading, 300) || (data.limit !== undefined && (!Number.isInteger(data.limit) || data.limit < 1 || data.limit > 50))) return false;
        break;
      case "contactCta":
        if (!text(data.title, 500, true) || !optionalText(data.body, 2_000)
          || !text(data.label, 120, true) || !text(data.href, 300) || !safeHref(data.href)) return false;
        break;
      case "spacer":
        if (!Number.isInteger(data.height) || data.height < 8 || data.height > 240) return false;
        break;
      case "image":
        if (!safeImage(data.src) || !text(data.alt, 300, true)
          || !optionalText(data.caption, 500) || (data.href !== undefined && !safeHref(data.href))) return false;
        break;
      case "columns":
        if (!Array.isArray(data.columns) || data.columns.length < 2 || data.columns.length > 3
          || !data.columns.every((column) => Array.isArray(column)
            && collectBlockIdsAndCustom(column, ids, customIds, depth + 1, count))) return false;
        break;
      case "customElement":
        if (typeof data.elementId !== "string" || !ID.test(data.elementId) || !isRecord(data.props)
          || Object.keys(data.props).length > 30
          || Object.values(data.props).some((item) => !["string", "number", "boolean"].includes(typeof item))
          || JSON.stringify(data.props).length > 4_000) return false;
        customIds.add(data.elementId);
        break;
      default:
        return false;
    }
  }
  return true;
}

export function validPageDocument(page) {
  if (!isRecord(page) || page.schemaVersion !== 1 || !PAGE_PATH.test(page.path)
    || !["fa", "en"].includes(page.locale) || !text(page.title, 200, true)
    || !text(page.description, 500) || !Array.isArray(page.blocks)) return false;
  return collectBlockIdsAndCustom(page.blocks, new Set(), new Set(), 0, { value: 0 });
}

function validElementProps(blocks, definitions, depth = 0) {
  if (depth > 4) return false;
  for (const block of blocks) {
    if (block.type === "columns") {
      if (!block.data.columns.every((column) => validElementProps(column, definitions, depth + 1))) return false;
    }
    if (block.type !== "customElement") continue;
    const definition = definitions.get(block.data.elementId);
    if (!definition) return false;
    const schema = definition.inputSchema;
    const props = block.data.props;
    if (Object.keys(props).some((key) => !Object.hasOwn(schema, key))) return false;
    for (const [key, field] of Object.entries(schema)) {
      if (!Object.hasOwn(props, key)) {
        if (field.required) return false;
        continue;
      }
      const value = props[key];
      if (field.type === "string" && (typeof value !== "string" || value.length > (field.maxLength ?? 4_000))) return false;
      if (field.type === "number" && (typeof value !== "number" || !Number.isFinite(value)
        || (field.min !== undefined && value < field.min) || (field.max !== undefined && value > field.max))) return false;
      if (field.type === "boolean" && typeof value !== "boolean") return false;
    }
  }
  return true;
}

export function validPageCollection(pages, customElements = []) {
  if (!Array.isArray(pages) || pages.length > 40 || !Array.isArray(customElements)) return false;
  const keys = new Set();
  const definitions = new Map(customElements.map((item) => [item?.id, item]));
  if (definitions.size !== customElements.length) return false;
  for (const page of pages) {
    const key = `${page?.locale}:${page?.path}`;
    if (!validPageDocument(page) || keys.has(key)) return false;
    keys.add(key);
    if (!validElementProps(page.blocks, definitions)) return false;
  }
  return true;
}

export function validCustomElementDefinition(definition) {
  if (!isRecord(definition) || !ID.test(definition.id)
    || typeof definition.name !== "string" || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(definition.name)
    || !Number.isSafeInteger(definition.version) || definition.version < 1
    || !isRecord(definition.inputSchema) || Object.keys(definition.inputSchema).length > 30
    || typeof definition.code !== "string" || definition.code.length < 1 || definition.code.length > 12_000
    || typeof definition.css !== "string" || definition.css.length > 8_000
    || /(?:url\s*\(|@import|expression\s*\(|javascript:|<\/style)/i.test(definition.css)) return false;
  return Object.entries(definition.inputSchema).every(([key, field]) =>
    ID.test(key) && isRecord(field) && ["string", "number", "boolean"].includes(field.type)
      && (field.required === undefined || typeof field.required === "boolean")
      && (field.maxLength === undefined || (field.type === "string" && Number.isInteger(field.maxLength) && field.maxLength >= 0 && field.maxLength <= 4_000))
      && (field.min === undefined || (field.type === "number" && Number.isFinite(field.min)))
      && (field.max === undefined || (field.type === "number" && Number.isFinite(field.max)))
      && !(field.min !== undefined && field.max !== undefined && field.min > field.max)
  );
}

export function validDesignTokens(tokens) {
  if (!isRecord(tokens)) return false;
  const allowed = new Set(["accent", "surface", "surfaceMuted", "text", "muted", "radius", "font"]);
  if (Object.keys(tokens).some((key) => !allowed.has(key))) return false;
  for (const [key, value] of Object.entries(tokens)) {
    if (key === "radius" && ["small", "medium", "large"].includes(value)) continue;
    if (key === "font" && ["system", "vazirmatn", "inter"].includes(value)) continue;
    if (["accent", "surface", "surfaceMuted", "text", "muted"].includes(key)
      && typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) continue;
    return false;
  }
  return true;
}
