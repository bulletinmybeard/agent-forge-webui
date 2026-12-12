/**
 *   node src/lib/tinkerBlock.test.js
 */
import { codeText, parseTinkerBlock, TINKER_COMPONENTS } from "./tinkerBlock.js";

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg || "assert failed");
};

const parse = (value) => parseTinkerBlock(JSON.stringify(value));

{
  const block = parse({
    component: "Stats",
    props: { items: [{ value: "12", label: "files" }] },
  });
  assert(block.component === "Stats", "stats component");
  assert(block.props.items[0].value === "12", "stats value");
}

{
  const block = parse({
    component: "SimpleTable",
    props: {
      caption: "Months",
      columns: [
        { id: "month", label: "Month" },
        { label: "Created", numeric: true },
      ],
      rows: [{ cells: { month: "August", "col-2": 32 } }],
      footer: [{ cells: { month: "Total", "col-2": "32" } }],
    },
  });
  assert(block.props.columns[1].id === "col-2", "missing column id is filled");
  assert(block.props.columns[1].numeric === true, "numeric flag kept");
  assert(block.props.rows[0].cells["col-2"] === "32", "numeric cell becomes text");
  assert(block.props.footer[0].cells.month === "Total", "footer kept");
}

{
  const block = parse({
    component: "BreakdownList",
    label: "Files",
    items: [
      { label: "JS", value: "10" },
      { label: "CSS", value: 2, detail: "Generated." },
    ],
    scale: "total",
    percent: true,
  });
  assert(block.props.scale === "total", "scale kept when props are top-level");
  assert(block.props.items[0].value === 10, "numeric string coerced");
  assert(block.props.items[1].detail === "Generated.", "detail kept");
}

{
  const block = parse({
    component: "BarChart",
    props: {
      label: "Activity",
      series: [{ id: "created", label: "Created" }],
      groups: [{ label: "August", values: { created: "32" } }],
    },
  });
  assert(block.props.groups[0].values.created === 32, "bar value coerced");
}

{
  const block = parse({
    component: "MetricComparison",
    props: {
      title: "Size",
      before: { label: "Before", display: "128 KB", value: 128 },
      after: { label: "After", display: "96 KB", value: 96 },
      prefer: "down",
    },
  });
  assert(block.props.prefer === "down", "prefer kept");
}

{
  const block = parse({
    component: "KeyValueTable",
    props: {
      rows: [
        { key: "alg", value: "HS256" },
        { key: "site", value: "https://example.com", open: true },
        { key: "bad", value: "javascript:alert(1)", open: true },
      ],
    },
  });
  assert(block.props.rows[1].open === true, "http value may open");
  assert(block.props.rows[2].open === undefined, "non-http open is dropped");
}

{
  const block = parse({
    component: "SimpleTable",
    props: {
      caption: "Dupes",
      columns: [{ id: "name", label: "Name" }],
      rows: [
        { id: "a", cells: { name: "one" } },
        { id: "a", cells: { name: "two" } },
      ],
    },
  });
  assert(block.props.rows[1].id === "a-2", `duplicate id suffixed, got ${block.props.rows[1].id}`);
}

{
  const broken = parseTinkerBlock("not json");
  assert(broken === null, "broken json stays a code block");
  assert(
    parse({ component: "DataTable", props: {} }) === null,
    "data table is not a model component",
  );
  assert(
    parse({ component: "Button", props: { children: "Go" } }) === null,
    "controls are not rendered",
  );
  assert(
    parse({ component: "Notice", props: { tone: "nope", title: "Hi" } }) === null,
    "bad tone rejected",
  );
  assert(!TINKER_COMPONENTS.includes("Button"), "button is not in the allowlist");
  assert(TINKER_COMPONENTS.includes("SimpleTable"), "simple table is allowed");
}

{
  const text = codeText([{ props: { children: ['{"a":', "1}"] } }]);
  assert(text === '{"a":1}', `code text walks elements, got ${text}`);
}

{
  const stats = parse({
    type: "Stats",
    items: [
      { label: "copied", value: "430" },
      { label: "skipped", value: "50" },
      { label: "failed", value: "20" },
    ],
  });
  assert(stats.component === "Stats", "type is accepted as the component name");
  assert(stats.props.items.length === 3, "flat items are the props");

  const notice = parse({
    type: "Notice",
    tone: "warning",
    title: "One token is revoked",
    detail: "sk_test_44ab cannot be used.",
  });
  assert(notice.props.tone === "warning", "flat notice fields");

  const pairs = parse({
    type: "KeyValueTable",
    rows: [
      { key: "lines", value: 3 },
      { key: "added", value: 1 },
    ],
  });
  assert(pairs.props.rows[0].value === "3", "numeric field value becomes text");

  const diff = parse({
    type: "DiffView",
    layout: "side-by-side",
    rows: [
      { kind: "del", old: "It’s done — ship it.", new: "" },
      { kind: "add", old: "", new: "It's done - ship it." },
      { kind: "same", old: "The fix is in the release notes.", new: "" },
    ],
  });
  assert(diff.props.layout === "side-by-side", "diff layout");
  assert(diff.props.lines[0].text === "It’s done — ship it.", "del uses old");
  assert(diff.props.lines[1].text === "It's done - ship it.", "add uses new");
  assert(diff.props.lines[2].text.startsWith("The fix"), "same uses old when text is absent");
}

console.log("tinkerBlock: ok");
