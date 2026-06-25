import html2canvas from 'html2canvas/dist/html2canvas.esm.js'
import { getHtmlScreenshotSrcDoc, waitForEmbeddedImages, waitForFrameReady } from './htmlTools'
import type { HtmlValidationOptions } from './htmlTools'

const HTML_SCREENSHOT_WIDTH = 1200
const HTML_SCREENSHOT_HEIGHT = Math.round(HTML_SCREENSHOT_WIDTH * 9 / 16)

function isCssFunctionBoundary(value: string, index: number) {
  if (index <= 0) return true
  return !/[a-zA-Z0-9_-]/.test(value[index - 1] ?? '')
}

function replaceCssFunction(
  value: string,
  functionName: string,
  replacement: (rawFunction: string) => string,
) {
  const lowerValue = value.toLowerCase()
  const lowerName = functionName.toLowerCase()
  let output = ''
  let index = 0

  while (index < value.length) {
    const startsAtFunction = lowerValue.startsWith(`${lowerName}(`, index) && isCssFunctionBoundary(value, index)
    if (!startsAtFunction) {
      output += value[index]
      index += 1
      continue
    }

    let cursor = index + lowerName.length + 1
    let depth = 1
    while (cursor < value.length && depth > 0) {
      const char = value[cursor]
      if (char === '(') depth += 1
      if (char === ')') depth -= 1
      cursor += 1
    }

    if (depth !== 0) {
      output += value[index]
      index += 1
      continue
    }

    output += replacement(value.slice(index, cursor))
    index = cursor
  }

  return output
}

function clampByte(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)))
}

function parseCssNumber(value: string, percentScale = 1) {
  const normalized = value.trim().toLowerCase()
  if (!normalized || normalized === 'none') return 0
  if (normalized.endsWith('%')) return (Number(normalized.slice(0, -1)) / 100) * percentScale
  return Number(normalized)
}

function parseCssAlpha(value: string | undefined) {
  if (!value) return 1
  const parsed = parseCssNumber(value, 1)
  return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 1
}

function parseCssHue(value: string) {
  const normalized = value.trim().toLowerCase()
  if (!normalized || normalized === 'none') return 0
  if (normalized.endsWith('turn')) return Number(normalized.slice(0, -4)) * 360
  if (normalized.endsWith('grad')) return Number(normalized.slice(0, -4)) * 0.9
  if (normalized.endsWith('rad')) return Number(normalized.slice(0, -3)) * 180 / Math.PI
  if (normalized.endsWith('deg')) return Number(normalized.slice(0, -3))
  return Number(normalized)
}

function formatRgbColor(channels: number[], alpha = 1) {
  const [red, green, blue] = channels.map(clampByte)
  if (!Number.isFinite(alpha) || alpha >= 1) return `rgb(${red}, ${green}, ${blue})`
  return `rgba(${red}, ${green}, ${blue}, ${Math.max(0, Math.min(1, alpha))})`
}

function linearSrgbToByte(value: number) {
  const clamped = Math.max(0, Math.min(1, value))
  const encoded = clamped <= 0.0031308
    ? 12.92 * clamped
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055
  return encoded * 255
}

function okLabToRgb(lightness: number, aAxis: number, bAxis: number, alpha = 1) {
  const lPrime = lightness + 0.3963377774 * aAxis + 0.2158037573 * bAxis
  const mPrime = lightness - 0.1055613458 * aAxis - 0.0638541728 * bAxis
  const sPrime = lightness - 0.0894841775 * aAxis - 1.2914855480 * bAxis
  const l = lPrime ** 3
  const m = mPrime ** 3
  const s = sPrime ** 3
  return formatRgbColor([
    linearSrgbToByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearSrgbToByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearSrgbToByte(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  ], alpha)
}

function fallbackForOklchFunction(rawFunction: string) {
  const match = rawFunction.match(/^oklch\(\s*([^)]*)\)$/i)
  if (!match) return 'rgb(0, 0, 0)'
  const [channelsPart, alphaPart] = match[1].split('/').map((part) => part.trim())
  const [lightnessRaw, chromaRaw, hueRaw = '0'] = channelsPart.split(/\s+/)
  const lightness = parseCssNumber(lightnessRaw, 1)
  const chroma = parseCssNumber(chromaRaw, 1)
  const hue = parseCssHue(hueRaw)
  const alpha = parseCssAlpha(alphaPart)
  if (![lightness, chroma, hue].every(Number.isFinite)) return 'rgb(0, 0, 0)'
  const radians = hue * Math.PI / 180
  return okLabToRgb(lightness, chroma * Math.cos(radians), chroma * Math.sin(radians), alpha)
}

function fallbackForOklabFunction(rawFunction: string) {
  const match = rawFunction.match(/^oklab\(\s*([^)]*)\)$/i)
  if (!match) return 'rgb(0, 0, 0)'
  const [channelsPart, alphaPart] = match[1].split('/').map((part) => part.trim())
  const [lightnessRaw, aRaw, bRaw] = channelsPart.split(/\s+/)
  const lightness = parseCssNumber(lightnessRaw, 1)
  const aAxis = parseCssNumber(aRaw, 1)
  const bAxis = parseCssNumber(bRaw, 1)
  const alpha = parseCssAlpha(alphaPart)
  if (![lightness, aAxis, bAxis].every(Number.isFinite)) return 'rgb(0, 0, 0)'
  return okLabToRgb(lightness, aAxis, bAxis, alpha)
}

function fallbackForColorFunction(rawFunction: string) {
  const match = rawFunction.match(/^color\(\s*srgb\s+([^)]*)\)$/i)
  if (!match) return 'rgb(0, 0, 0)'
  const [channelsPart, alphaPart] = match[1].split('/').map((part) => part.trim())
  const channels = channelsPart.split(/\s+/).slice(0, 3).map((channel) => {
    if (channel.endsWith('%')) return Math.round(Number(channel.slice(0, -1)) * 2.55)
    const value = Number(channel)
    return Math.round(value <= 1 ? value * 255 : value)
  })
  if (channels.length !== 3 || channels.some((channel) => !Number.isFinite(channel))) return 'rgb(0, 0, 0)'
  const alpha = alphaPart ? Number(alphaPart) : 1
  if (!Number.isFinite(alpha) || alpha >= 1) return `rgb(${channels.join(', ')})`
  return `rgba(${channels.join(', ')}, ${Math.max(0, Math.min(1, alpha))})`
}

function replaceUnsupportedScreenshotColors(value: string) {
  const withoutColorMix = replaceCssFunction(value, 'color-mix', () => 'rgba(0, 0, 0, 0.06)')
  const withoutOklch = replaceCssFunction(withoutColorMix, 'oklch', fallbackForOklchFunction)
  const withoutOklab = replaceCssFunction(withoutOklch, 'oklab', fallbackForOklabFunction)
  const withoutLch = replaceCssFunction(withoutOklab, 'lch', () => 'rgb(0, 0, 0)')
  const withoutLab = replaceCssFunction(withoutLch, 'lab', () => 'rgb(0, 0, 0)')
  return replaceCssFunction(withoutLab, 'color', fallbackForColorFunction)
}

function sanitizeScreenshotCss(doc: Document) {
  doc.querySelectorAll('style').forEach((style) => {
    style.textContent = replaceUnsupportedScreenshotColors(style.textContent ?? '')
  })
  doc.querySelectorAll<HTMLElement>('[style]').forEach((element) => {
    element.setAttribute('style', replaceUnsupportedScreenshotColors(element.getAttribute('style') ?? ''))
  })
}

function forceScreenshotImagesToLoad(doc: Document) {
  doc.querySelectorAll('img').forEach((image) => {
    image.loading = 'eager'
  })
}

function revealScreenshotElements(doc: Document) {
  doc
    .querySelectorAll<HTMLElement>('[data-reveal], .reveal, .fade-in, .animate-on-scroll, .work-card')
    .forEach((element) => {
      element.classList.add('is-visible', 'visible', 'in-view')
      element.style.setProperty('opacity', '1', 'important')
      element.style.setProperty('transform', 'none', 'important')
    })
}

function waitForDocumentPaint(doc: Document) {
  const view = doc.defaultView
  if (!view) return Promise.resolve()
  return new Promise<void>((resolve) => {
    view.requestAnimationFrame(() => view.requestAnimationFrame(() => resolve()))
  })
}

function canvasToScreenshotFile(canvas: HTMLCanvasElement, name: string) {
  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('网页截图生成失败'))
        return
      }
      resolve(new File([blob], name, { type: 'image/jpeg' }))
    }, 'image/jpeg', 0.88)
  })
}

function loadImageFile(file: File) {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file, { imageOrientation: 'from-image' }).then((bitmap) => ({
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      dispose: () => bitmap.close(),
    }))
  }
  return new Promise<{
    source: HTMLImageElement
    width: number
    height: number
    dispose: () => void
  }>((resolve, reject) => {
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)
    image.onload = () => resolve({
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      dispose: () => URL.revokeObjectURL(objectUrl),
    })
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('封面图片加载失败'))
    }
    image.src = objectUrl
  })
}

export async function createHtmlCoverFileFromImage(file: File) {
  const image = await loadImageFile(file)
  try {
    if (!image.width || !image.height) throw new Error('封面图片尺寸无效')
    const canvas = document.createElement('canvas')
    canvas.width = HTML_SCREENSHOT_WIDTH
    canvas.height = HTML_SCREENSHOT_HEIGHT
    const context = canvas.getContext('2d')
    if (!context) throw new Error('当前浏览器不支持封面处理')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    const scale = Math.min(canvas.width / image.width, canvas.height / image.height)
    const width = image.width * scale
    const height = image.height * scale
    const left = (canvas.width - width) / 2
    const top = (canvas.height - height) / 2
    context.drawImage(image.source, left, top, width, height)
    return canvasToScreenshotFile(canvas, `html-cover-${Date.now()}.jpg`)
  } finally {
    image.dispose()
  }
}

export async function createHtmlScreenshotFile(html: string, options: HtmlValidationOptions = {}) {
  const frame = document.createElement('iframe')
  frame.sandbox.add('allow-same-origin')
  frame.sandbox.add('allow-scripts')
  frame.sandbox.add('allow-popups')
  frame.style.position = 'fixed'
  frame.style.left = '-10000px'
  frame.style.top = '0'
  frame.style.width = `${HTML_SCREENSHOT_WIDTH}px`
  frame.style.height = `${HTML_SCREENSHOT_HEIGHT}px`
  frame.style.border = '0'
  frame.style.opacity = '0'
  frame.style.pointerEvents = 'none'
  document.body.appendChild(frame)
  try {
    frame.srcdoc = getHtmlScreenshotSrcDoc(html, { allowedResourceUrls: options.allowedResourceUrls, enforceCsp: false, injectRuntime: false })
    await waitForFrameReady(frame)
    const doc = frame.contentDocument
    if (!doc?.body) throw new Error('网页预览未加载完成')
    sanitizeScreenshotCss(doc)
    await doc.fonts?.ready
    revealScreenshotElements(doc)
    forceScreenshotImagesToLoad(doc)
    await waitForDocumentPaint(doc)
    await waitForEmbeddedImages(doc)
    const canvas = await html2canvas(doc.body, {
      width: HTML_SCREENSHOT_WIDTH,
      height: HTML_SCREENSHOT_HEIGHT,
      windowWidth: HTML_SCREENSHOT_WIDTH,
      windowHeight: HTML_SCREENSHOT_HEIGHT,
      backgroundColor: '#fffdf8',
      useCORS: true,
      logging: false,
      scale: 1,
    })
    return canvasToScreenshotFile(canvas, `html-cover-${Date.now()}.jpg`)
  } finally {
    frame.remove()
  }
}
