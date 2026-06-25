export function textPreview(text: string, length = 30) {
  return text.length > length ? `${text.slice(0, length)}...` : text
}

export function compactText(text: string, length: number) {
  return Array.from(text.replace(/\s+/g, ' ').trim()).slice(0, length).join('')
}

export function stripHtmlText(text: string) {
  if (!text) return ''
  const element = document.createElement('div')
  element.innerHTML = text
  return (element.textContent || element.innerText || text).replace(/\s+/g, ' ').trim()
}
