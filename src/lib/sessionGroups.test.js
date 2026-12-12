/**
 *   node src/lib/sessionGroups.test.js
 */
import { groupByWorkdir, homeRelative, UNKNOWN_DIR } from "./sessionGroups.js";

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg || "assert failed");
};
const eq = (a, b, msg) =>
  assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`);

eq(homeRelative("/Users/jane/www/app"), "~/www/app", "mac home");
eq(homeRelative("/home/jane"), "~", "linux home itself");
eq(homeRelative("/srv/app"), "/srv/app", "outside home");
eq(homeRelative("/Users/janet-x"), "~", "whole segment");

const s = (id, workdir, host, updated) => ({
  id,
  workdir,
  workdir_host: host,
  updated_at: updated,
});

const oneHost = groupByWorkdir([
  s("old", null, null, "2026-12-09T12:00:00"),
  s("a1", "/Users/jane/a", "mac", "2026-12-08T10:00:00"),
  s("b1", "/Users/jane/b", "mac", "2026-12-09T09:00:00"),
  s("a2", "/Users/jane/a", "mac", "2026-12-07T10:00:00"),
]);
eq(
  oneHost.map((g) => g.label),
  ["~/b", "~/a", UNKNOWN_DIR],
  "newest first, unknown last, no host",
);
eq(
  oneHost[1].items.map((x) => x.id),
  ["a1", "a2"],
  "items keep their order",
);
eq(oneHost[1].title, "/Users/jane/a on mac", "full path and host in the tooltip");

const twoHosts = groupByWorkdir([
  s("a", "/Users/jane/a", "mac", "2026-12-09"),
  s("b", "/Users/jane/a", "box", "2026-12-08"),
]);
eq(
  twoHosts.map((g) => g.label),
  ["mac · ~/a", "box · ~/a"],
  "same folder on two hosts splits and names the host",
);

console.log("sessionGroups: ok");
