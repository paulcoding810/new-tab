function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url) // Clean up
}

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'video/quicktime': 'mov' }

function downloadName(item) {
  const type = item.blob?.type ?? ''
  const extension = EXTENSIONS[type] ?? type.split('/')[1]?.split(/[+;]/)[0]
  return extension ? `wallpaper-${item.id}.${extension}` : `wallpaper-${item.id}`
}

export { downloadBlob, downloadName }
