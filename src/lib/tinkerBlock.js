// A ```tinker fence is one JSON object: { "component", "props" }.
// Unknown names and broken props return null so the fence stays a code block.

const MAX_SOURCE = 80_000;
const MAX_ITEMS = 24;
const MAX_ROWS = 80;
const MAX_COLS = 12;
const MAX_LINES = 200;
const MAX_TEXT = 2_000;
const ID_MAX = 80;

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const SCALES = new Set(["max", "total"]);
const PREFER = new Set(["up", "down"]);
const PHASES = new Set(["idle", "active", "done", "failed"]);
const TONES = new Set(["info", "success", "warning", "danger"]);
const ALIGNS = new Set(["left", "center", "right"]);
const DIFF_KINDS = new Set(["add", "del", "same"]);
const LAYOUTS = new Set(["inline", "side-by-side"]);

export function codeText(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(codeText).join("");
  if (typeof node === "object" && node.props) return codeText(node.props.children);
  return "";
}

function text(value, max = MAX_TEXT) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string" || value.length > max) return null;
  return value;
}

function requiredText(value, max) {
  const out = text(value, max);
  if (out == null || out.trim() === "") return null;
  return out;
}

function num(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function flag(value) {
  return typeof value === "boolean" ? value : undefined;
}

function optText(value, max) {
  if (value == null || value === "") return undefined;
  const out = text(value, max);
  return out == null ? undefined : out;
}

function optEnum(value, allowed) {
  if (value == null) return undefined;
  return allowed.has(value) ? value : undefined;
}

function optColor(value) {
  if (typeof value !== "string" || !HEX.test(value.trim())) return undefined;
  return value.trim();
}

function optSeries(value) {
  const parsed = num(value);
  if (parsed == null || !Number.isInteger(parsed) || parsed < 1 || parsed > 6) return undefined;
  return parsed;
}

function takeId(value, index, fallback) {
  const raw = typeof value === "string" && value.trim() ? value.trim() : `${fallback}-${index + 1}`;
  return raw.slice(0, ID_MAX);
}

function unique(items) {
  const reserved = new Set(items.map((item) => item.id));
  const seen = new Set();
  return items.map((item) => {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      return item;
    }
    let id;
    let count = 2;
    do {
      const suffix = `-${count++}`;
      id = `${item.id.slice(0, ID_MAX - suffix.length)}${suffix}`;
    } while (reserved.has(id));
    reserved.add(id);
    return { ...item, id };
  });
}

function put(target, key, value) {
  if (value !== undefined) target[key] = value;
}

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function list(value, max, map) {
  if (!Array.isArray(value) || value.length === 0 || value.length > max) return null;
  const out = [];
  for (let index = 0; index < value.length; index++) {
    const next = map(value[index], index);
    if (!next) return null;
    out.push(next);
  }
  return out;
}

function seriesFields(item, index, fallback) {
  const row = { id: takeId(item.id, index, fallback) };
  const label = requiredText(item.label, 200);
  if (!label) return null;
  row.label = label;
  put(row, "series", optSeries(item.series));
  put(row, "color", optColor(item.color));
  return row;
}

function columnsOf(value) {
  return list(value, MAX_COLS, (item, index) => {
    if (!object(item)) return null;
    const id = takeId(item.id, index, "col");
    const label = requiredText(item.label ?? item.id, 200);
    if (!label) return null;
    const column = { id, label };
    put(column, "align", optEnum(item.align, ALIGNS));
    put(column, "numeric", flag(item.numeric));
    return column;
  });
}

function cellsOf(value, columns) {
  if (!object(value)) return null;
  const cells = Object.create(null);
  for (const column of columns) {
    if (!Object.prototype.hasOwnProperty.call(value, column.id) || value[column.id] == null) {
      cells[column.id] = "";
      continue;
    }
    const cell = text(value[column.id]);
    if (cell == null) return null;
    cells[column.id] = cell;
  }
  return cells;
}

function rowsOf(value, columns, { allowEmpty = false } = {}) {
  if (value == null) return allowEmpty ? [] : null;
  if (!Array.isArray(value) || value.length > MAX_ROWS) return null;
  if (value.length === 0) return allowEmpty ? [] : null;
  const rows = [];
  for (let index = 0; index < value.length; index++) {
    const item = value[index];
    if (!object(item)) return null;
    const cells = cellsOf(item.cells, columns);
    if (!cells) return null;
    rows.push({ id: takeId(item.id, index, "row"), cells });
  }
  return unique(rows);
}

function stats(props) {
  const items = list(props.items, 8, (item) => {
    if (!object(item)) return null;
    const label = requiredText(item.label, 80);
    const value = requiredText(item.value, 80);
    if (!label || !value) return null;
    return { label, value };
  });
  if (!items) return null;
  return { items };
}

function simpleTable(props) {
  const caption = requiredText(props.caption, 200);
  const columns = columnsOf(props.columns);
  if (!caption || !columns || new Set(columns.map((column) => column.id)).size !== columns.length) return null;
  const rows = rowsOf(props.rows, columns, { allowEmpty: true });
  const footer = props.footer == null ? [] : rowsOf(props.footer, columns, { allowEmpty: true });
  if (!rows || !footer) return null;
  const out = { caption, columns: unique(columns), rows, footer };
  put(out, "compact", flag(props.compact));
  put(out, "dividers", flag(props.dividers));
  put(out, "emptyTitle", optText(props.emptyTitle, 200));
  put(out, "emptyDetail", optText(props.emptyDetail, 400));
  return out;
}

function measured(item, index, fallback) {
  if (!object(item)) return null;
  const row = seriesFields(item, index, fallback);
  if (!row) return null;
  const value = num(item.value);
  if (value == null) return null;
  row.value = value;
  put(row, "display", optText(item.display, 80));
  return row;
}

function breakdown(props) {
  const label = requiredText(props.label, 200);
  const items = list(props.items, MAX_ITEMS, (item, index) => {
    const row = measured(item, index, "item");
    if (!row) return null;
    put(row, "detail", optText(item.detail, 400));
    return row;
  });
  if (!label || !items) return null;
  const out = { label, items: unique(items) };
  put(out, "scale", optEnum(props.scale, SCALES));
  put(out, "percent", flag(props.percent));
  if (props.total != null) {
    const total = num(props.total);
    if (total == null) return null;
    out.total = total;
  }
  return out;
}

function distribution(props) {
  const label = requiredText(props.label, 200);
  const segments = list(props.segments, MAX_ITEMS, (item, index) => measured(item, index, "seg"));
  if (!label || !segments) return null;
  const out = { label, segments: unique(segments) };
  put(out, "percent", flag(props.percent));
  put(out, "showTotal", flag(props.showTotal));
  return out;
}

function barChart(props) {
  const label = requiredText(props.label, 200);
  const series = list(props.series, 6, (item, index) => {
    if (!object(item)) return null;
    return seriesFields(item, index, "series");
  });
  if (!label || !series) return null;
  const named = unique(series);
  const ids = new Set(named.map((item) => item.id));
  const groups = list(props.groups, MAX_ITEMS, (item, index) => {
    if (!object(item) || !object(item.values)) return null;
    const groupLabel = requiredText(item.label, 80);
    if (!groupLabel) return null;
    const values = Object.create(null);
    for (const id of ids) {
      if (!(id in item.values) || item.values[id] == null) continue;
      const value = num(item.values[id]);
      if (value == null) return null;
      values[id] = value;
    }
    return { id: takeId(item.id, index, "group"), label: groupLabel, values };
  });
  if (!groups) return null;
  return { label, series: named, groups: unique(groups) };
}

function side(value) {
  if (!object(value)) return null;
  const label = requiredText(value.label, 80);
  const display = requiredText(value.display, 80);
  const amount = num(value.value);
  if (!label || !display || amount == null) return null;
  return { label, display, value: amount };
}

function metric(props) {
  const title = requiredText(props.title, 200);
  const before = side(props.before);
  const after = side(props.after);
  if (!title || !before || !after) return null;
  const out = { title, before, after };
  put(out, "difference", optText(props.difference, 80));
  put(out, "prefer", optEnum(props.prefer, PREFER));
  put(out, "note", optText(props.note, 400));
  return out;
}

function progress(props) {
  const title = requiredText(props.title, 200);
  const value = num(props.value);
  const max = num(props.max);
  if (!title || value == null || max == null) return null;
  const out = { title, value, max };
  put(out, "detail", optText(props.detail, 200));
  put(out, "badge", optText(props.badge, 40));
  put(out, "state", optEnum(props.state, PHASES));
  put(out, "note", optText(props.note, 400));
  return out;
}

function notice(props) {
  const tone = optEnum(props.tone, TONES);
  const title = optText(props.title, 200);
  const detail = optText(props.detail, 800);
  if (!tone || (!title && !detail)) return null;
  const out = { tone };
  put(out, "title", title);
  put(out, "detail", detail);
  return out;
}

function diffText(item) {
  const order =
    item.kind === "del"
      ? [item.text, item.old, item.new]
      : item.kind === "add"
        ? [item.text, item.new, item.old]
        : [item.text, item.old, item.new];
  for (const candidate of order) {
    if (candidate == null || candidate === "") continue;
    return text(candidate, MAX_TEXT);
  }
  return text("", MAX_TEXT);
}

function diff(props) {
  const lines = list(props.lines ?? props.rows, MAX_LINES, (item) => {
    if (!object(item) || !DIFF_KINDS.has(item.kind)) return null;
    const line = diffText(item);
    if (line == null) return null;
    return { kind: item.kind, text: line };
  });
  if (!lines) return null;
  const out = { lines };
  put(out, "layout", optEnum(props.layout, LAYOUTS));
  return out;
}

function results(props) {
  const items = list(props.items, MAX_ITEMS, (item, index) => {
    if (!object(item)) return null;
    const value = requiredText(item.value, MAX_TEXT);
    if (!value) return null;
    const row = { id: takeId(item.id, index, "result"), value };
    put(row, "meta", optText(item.meta, 200));
    return row;
  });
  if (!items) return null;
  return { items: unique(items) };
}

function pairs(props) {
  const rows = list(props.rows, MAX_ROWS, (item) => {
    if (!object(item)) return null;
    const key = requiredText(item.key, 200);
    const value = text(item.value ?? "", MAX_TEXT);
    if (!key || value == null) return null;
    const row = { key, value };
    put(row, "copy", flag(item.copy));
    if (item.open === true && /^https?:\/\//i.test(value.trim())) row.open = true;
    return row;
  });
  if (!rows) return null;
  return { rows };
}

function accordion(props) {
  const items = list(props.items, MAX_ITEMS, (item) => {
    if (!object(item)) return null;
    const title = requiredText(item.title, 200);
    const body = requiredText(item.body, MAX_TEXT);
    if (!title || !body) return null;
    const row = { title, body };
    put(row, "open", flag(item.open));
    return row;
  });
  if (!items) return null;
  const seen = new Map();
  const named = items.map((item) => {
    const count = seen.get(item.title) ?? 0;
    seen.set(item.title, count + 1);
    if (count === 0) return item;
    return { ...item, title: `${item.title} (${count + 1})` };
  });
  return { items: named };
}

const SANITIZERS = {
  Stats: stats,
  SimpleTable: simpleTable,
  BreakdownList: breakdown,
  DistributionBar: distribution,
  BarChart: barChart,
  MetricComparison: metric,
  ProgressSummary: progress,
  Notice: notice,
  DiffView: diff,
  ResultList: results,
  KeyValueTable: pairs,
  Accordion: accordion,
};

export const TINKER_COMPONENTS = Object.keys(SANITIZERS);

export function parseTinkerBlock(source) {
  if (typeof source !== "string") return null;
  const raw = source.trim();
  if (!raw || raw.length > MAX_SOURCE) return null;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!object(data)) return null;
  const name = typeof data.component === "string" ? data.component : data.type;
  if (typeof name !== "string") return null;
  if (!Object.prototype.hasOwnProperty.call(SANITIZERS, name)) return null;
  const sanitize = SANITIZERS[name];
  const props = object(data.props)
    ? data.props
    : Object.fromEntries(
        Object.entries(data).filter(([key]) => key !== "component" && key !== "type"),
      );
  const clean = sanitize(props);
  if (!clean) return null;
  return { component: name, props: clean };
}
