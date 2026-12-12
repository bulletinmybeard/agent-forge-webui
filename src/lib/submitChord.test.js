/**
 *   node src/lib/submitChord.test.js
 */
import { isSubmitChord } from "./submitChord.js";

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg || "assert failed");
};

assert(isSubmitChord({ key: "Enter", metaKey: true }), "cmd+enter sends");
assert(isSubmitChord({ key: "Enter", ctrlKey: true }), "ctrl+enter sends");
assert(!isSubmitChord({ key: "Enter" }), "enter is a newline");
assert(!isSubmitChord({ key: "Enter", shiftKey: true }), "shift+enter is a newline");
assert(
  !isSubmitChord({ key: "Enter", metaKey: true, shiftKey: true }),
  "cmd+shift+enter stays a newline",
);
assert(!isSubmitChord({ key: "Enter", metaKey: true, altKey: true }), "alt chord does not send");
assert(
  !isSubmitChord({ key: "Enter", metaKey: true, isComposing: true }),
  "composition does not send",
);
assert(!isSubmitChord({ key: "k", metaKey: true }), "cmd+k does not send");

console.log("submitChord: ok");
