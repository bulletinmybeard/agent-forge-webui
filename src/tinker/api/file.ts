function read(file: Blob, as: 'text' | 'dataUrl'): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    if (as === 'text') reader.readAsText(file)
    else reader.readAsDataURL(file)
  })
}

export const readAsText = (file: Blob): Promise<string> => read(file, 'text')
export const readAsDataUrl = (file: Blob): Promise<string> => read(file, 'dataUrl')

// Hands the visitor a file without a round trip to any server.
export function download(filename: string, contents: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
