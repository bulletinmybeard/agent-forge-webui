// Send is Cmd+Enter on macOS and Ctrl+Enter elsewhere. Enter alone is a newline.

export function isSubmitChord(event) {
  if (event?.key !== "Enter") return false;
  if (event.shiftKey || event.altKey) return false;
  if (event.isComposing || event.nativeEvent?.isComposing) return false;
  return Boolean(event.metaKey || event.ctrlKey);
}
