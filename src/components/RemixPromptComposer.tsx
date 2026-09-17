import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowUp, Check, ChevronDown, FileText, ImagePlus, Loader2, Plus, Sparkles, X } from 'lucide-react'
import { ACCOUNT_BALANCE_CHANGED_EVENT } from '../lib/api'
import {
  fetchAiWorkspaceModelOptions,
  type AiWorkspaceReasoningEffort,
  type AiWorkspaceReasoningOption,
} from '../lib/aiWorkspaceApi'
import { optimizePostPrompt } from '../lib/promptOptimizeApi'
import { AhaToast } from '../AhaToast'
import { RemixAmbientLight } from './RemixAmbientLight'

type RemixPromptSubmitOptions = {
  reasoningEffort?: AiWorkspaceReasoningEffort
  images: File[]
  files: File[]
}

type RemixPromptComposerProps = {
  submitting?: boolean
  onSubmit: (prompt: string, options: RemixPromptSubmitOptions) => Promise<void>
  onNotice?: (message: string) => void
  onError?: (error: unknown) => void
}

type RemixImageDraft = {
  id: string
  file: File
  previewUrl: string
}

function createRequestId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function visibleReasoningOptions(options: AiWorkspaceReasoningOption[]) {
  const labels: Record<string, string> = {
    LOW: '轻度',
    MEDIUM: '平衡',
    HIGH: '深入',
  }
  return options.map((option) => ({ ...option, label: labels[option.effort] ?? option.label }))
}

function defaultReasoningEffort(
  options: AiWorkspaceReasoningOption[],
  preferred: AiWorkspaceReasoningEffort | undefined,
) {
  return options.find((option) => option.effort === 'MEDIUM')?.effort
    ?? (preferred && options.some((option) => option.effort === preferred) ? preferred : undefined)
    ?? options.find((option) => option.default)?.effort
    ?? options[0]?.effort
    ?? ''
}

export function RemixPromptComposer({
  submitting = false,
  onSubmit,
  onNotice,
  onError,
}: RemixPromptComposerProps) {
  const [prompt, setPrompt] = useState('')
  const [imageMenuOpen, setImageMenuOpen] = useState(false)
  const [reasoningMenuOpen, setReasoningMenuOpen] = useState(false)
  const [reasoningOptions, setReasoningOptions] = useState<AiWorkspaceReasoningOption[]>([])
  const [selectedReasoningEffort, setSelectedReasoningEffort] = useState<AiWorkspaceReasoningEffort | ''>('')
  const [reasoningOptionsError, setReasoningOptionsError] = useState('')
  const [optimizing, setOptimizing] = useState(false)
  const [optimizeUndo, setOptimizeUndo] = useState<{ before: string; optimized: string } | null>(null)
  const [images, setImages] = useState<RemixImageDraft[]>([])
  const [files, setFiles] = useState<File[]>([])
  const imageToolsRef = useRef<HTMLDivElement | null>(null)
  const reasoningMenuRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const imagesRef = useRef<RemixImageDraft[]>([])
  const normalizedPrompt = prompt.trim()
  const busy = submitting || optimizing
  const selectedReasoningOption = useMemo(() => (
    reasoningOptions.find((option) => option.effort === selectedReasoningEffort) ?? reasoningOptions[0] ?? null
  ), [reasoningOptions, selectedReasoningEffort])

  useEffect(() => {
    let active = true
    fetchAiWorkspaceModelOptions()
      .then((payload) => {
        if (!active) return
        const options = visibleReasoningOptions(payload.reasoning_options ?? [])
        setReasoningOptions(options)
        setSelectedReasoningEffort(defaultReasoningEffort(options, payload.default_reasoning_effort))
        setReasoningOptionsError('')
      })
      .catch(() => {
        if (!active) return
        setReasoningOptions([])
        setSelectedReasoningEffort('')
        setReasoningOptionsError('思考强度读取失败')
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    function closeMenus(event: PointerEvent) {
      const target = event.target
      if (!(target instanceof Node)) return
      if (!imageToolsRef.current?.contains(target)) setImageMenuOpen(false)
      if (!reasoningMenuRef.current?.contains(target)) setReasoningMenuOpen(false)
    }
    function closeMenusWithEscape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return
      setImageMenuOpen(false)
      setReasoningMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeMenus)
    window.addEventListener('keydown', closeMenusWithEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMenus)
      window.removeEventListener('keydown', closeMenusWithEscape)
    }
  }, [])

  useEffect(() => {
    imagesRef.current = images
  }, [images])

  useEffect(() => () => {
    imagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl))
  }, [])

  function submitPrompt(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (!normalizedPrompt || busy) return
    void onSubmit(normalizedPrompt, {
      reasoningEffort: selectedReasoningEffort || undefined,
      images: images.map((image) => image.file),
      files,
    })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    submitPrompt()
  }

  function selectFiles(selectedFiles: File[], kind: 'image' | 'file') {
    if (busy) return
    const selected = kind === 'image' ? selectedFiles.filter((file) => file.type.startsWith('image/')) : selectedFiles
    if (!selected.length) return
    setImageMenuOpen(false)
    if (kind === 'image') {
      const nextImages = selected.map((file) => ({
        id: createRequestId(),
        file,
        previewUrl: URL.createObjectURL(file),
      }))
      setImages((current) => [...current, ...nextImages])
    } else {
      setFiles((current) => [...current, ...selected])
    }
    onNotice?.(`已选择 ${selected.length} 个${kind === 'image' ? '图片' : '文件'}，发送时上传`)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const clipboard = event.clipboardData
    const imageFiles = Array.from(clipboard.files).filter((file) => file.type.startsWith('image/'))
    const selected = imageFiles.length ? imageFiles : Array.from(clipboard.items)
      .map((item) => item.kind === 'file' ? item.getAsFile() : null)
      .filter((file): file is File => Boolean(file?.type.startsWith('image/')))
    if (!selected.length) return
    event.preventDefault()
    selectFiles(selected, 'image')
  }

  function removeImage(id: string) {
    setImages((current) => current.filter((image) => {
      if (image.id !== id) return true
      URL.revokeObjectURL(image.previewUrl)
      return false
    }))
  }

  async function optimizePrompt() {
    if (!normalizedPrompt || busy) return
    const before = prompt
    setOptimizing(true)
    setReasoningMenuOpen(false)
    try {
      const result = await optimizePostPrompt({
        requestId: createRequestId(),
        text: normalizedPrompt,
      })
      setPrompt(result.optimizedText)
      setOptimizeUndo({ before, optimized: result.optimizedText })
      window.dispatchEvent(new Event(ACCOUNT_BALANCE_CHANGED_EVENT))
      onNotice?.(result.message || '提示词已优化')
      window.requestAnimationFrame(() => textareaRef.current?.focus())
    } catch (error) {
      onError?.(error)
    } finally {
      setOptimizing(false)
    }
  }

  function undoOptimize() {
    if (!optimizeUndo) return
    setPrompt(optimizeUndo.before)
    setOptimizeUndo(null)
    window.requestAnimationFrame(() => textareaRef.current?.focus())
  }

  return (
    <div className={`aha-remix-prompt-shell${busy ? ' is-submitting' : ''}`}>
      <RemixAmbientLight />
      <form className="ai-editor-compose" onSubmit={submitPrompt}>
        {images.length ? (
          <div className="ai-editor-compose-images" aria-label="待发送图片">
            {images.map((image) => (
              <figure className="ai-editor-compose-image" key={image.id}>
                <img src={image.previewUrl} alt={image.file.name || '待发送图片'} />
                <button type="button" aria-label={`删除 ${image.file.name || '图片'}`} onClick={() => removeImage(image.id)}>
                  <X size={14} aria-hidden="true" />
                </button>
              </figure>
            ))}
          </div>
        ) : null}
        <div className="ai-editor-compose-input">
          <textarea
            ref={textareaRef}
            aria-label="输入需求"
            value={prompt}
            placeholder="输入任何改动并创建属于自己的版本"
            rows={3}
            disabled={submitting}
            onChange={(event) => {
              const value = event.currentTarget.value
              setPrompt(value)
              if (optimizeUndo && value !== optimizeUndo.optimized) setOptimizeUndo(null)
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
          />
        </div>
        <footer>
          <span className="ai-editor-run-meta">
            <div className="ai-editor-image-tools" ref={imageToolsRef}>
              <button
                type="button"
                className="ai-editor-image-trigger"
                aria-label="添加图片或文件"
                aria-haspopup="menu"
                aria-expanded={imageMenuOpen}
                disabled={busy}
                onClick={() => setImageMenuOpen((open) => !open)}
              >
                <Plus size={17} aria-hidden="true" />
              </button>
              {imageMenuOpen ? (
                <div className="ai-editor-image-menu" role="menu" aria-label="图片和文件">
                  <label role="menuitem">
                    <ImagePlus size={15} aria-hidden="true" />
                    <span>上传图片</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(event) => {
                        selectFiles(Array.from(event.currentTarget.files ?? []), 'image')
                        event.currentTarget.value = ''
                      }}
                    />
                  </label>
                  <button type="button" role="menuitem" onClick={() => fileInputRef.current?.click()}>
                    <FileText size={15} aria-hidden="true" />
                    <span>上传文件，ZIP</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={(event) => selectFiles(Array.from(event.currentTarget.files ?? []), 'file')}
                  />
                </div>
              ) : null}
            </div>
            {reasoningOptions.length ? (
              <div className="ai-editor-model-tier" ref={reasoningMenuRef}>
                <button
                  type="button"
                  className="ai-editor-model-tier-button"
                  aria-haspopup="listbox"
                  aria-expanded={reasoningMenuOpen}
                  aria-label="选择思考强度"
                  disabled={busy}
                  onClick={() => setReasoningMenuOpen((open) => !open)}
                >
                  <span>{selectedReasoningOption?.label ?? '平衡'}</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
                {reasoningMenuOpen ? (
                  <div className="ai-editor-reasoning-menu" role="listbox" aria-label="思考强度">
                    <strong>思考强度</strong>
                    {reasoningOptions.map((option) => {
                      const active = option.effort === selectedReasoningEffort
                      return (
                        <button
                          type="button"
                          className={active ? 'is-active' : ''}
                          role="option"
                          aria-selected={active}
                          data-hint={option.description || undefined}
                          key={option.effort}
                          onClick={() => {
                            setSelectedReasoningEffort(option.effort)
                            setReasoningMenuOpen(false)
                          }}
                        >
                          <span>{option.label}</span>
                          {active ? <Check size={15} aria-hidden="true" /> : null}
                        </button>
                      )
                    })}
                  </div>
                ) : null}
              </div>
            ) : reasoningOptionsError ? (
              <AhaToast kind="error" error={reasoningOptionsError} />
            ) : null}
            <button
              type="button"
              className="ai-editor-prompt-optimize"
              disabled={!normalizedPrompt || busy}
              onClick={() => void optimizePrompt()}
            >
              {optimizing ? <Loader2 className="ai-editor-spinner" size={15} aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}
              <span>{optimizing ? '优化中' : '优化输入'}</span>
            </button>
            {optimizeUndo ? (
              <button type="button" className="ai-editor-prompt-undo" onClick={undoOptimize}>
                <ArrowLeft size={15} aria-hidden="true" />
                <span>撤销</span>
              </button>
            ) : null}
          </span>
          <span className="ai-editor-compose-actions">
            <button
              className="ai-editor-send"
              type="submit"
              aria-label={submitting ? '正在创建工作区' : '发送并进入工作台'}
              title={submitting ? '正在创建工作区' : '发送并进入工作台'}
              disabled={!normalizedPrompt || busy}
            >
              {submitting ? <Loader2 className="ai-editor-spinner" size={18} aria-hidden="true" /> : <ArrowUp size={19} aria-hidden="true" />}
            </button>
          </span>
        </footer>
      </form>
    </div>
  )
}
