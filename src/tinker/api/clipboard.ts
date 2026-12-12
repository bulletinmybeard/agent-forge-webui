// Returns a boolean rather than throwing: the API is missing in non-secure
// contexts and the permission is refusable, and a tool should be able to show
// a failure state without a try/catch of its own.

export async function copy(text: string): Promise<boolean> {
  try {
    const write = globalThis.navigator?.clipboard?.writeText
    if (typeof write !== 'function') return false
    await globalThis.navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
