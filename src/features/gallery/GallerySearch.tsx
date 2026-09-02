import { useState, type FocusEvent, type FormEvent } from 'react'
import { Search } from 'lucide-react'

type GallerySearchProps = {
  value: string
  onValueChange: (value: string) => void
  onSearch: () => void
}

export function GallerySearch({
  value,
  onValueChange,
  onSearch,
}: GallerySearchProps) {
  const [isFocused, setIsFocused] = useState(false)

  function handleBlur(event: FocusEvent<HTMLFormElement>) {
    if (event.currentTarget.contains(event.relatedTarget)) return
    setIsFocused(false)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSearch()
  }

  return (
    <form
      className={`aha-search aha-desktop-gallery-search aha-gallery-search${isFocused ? ' is-focused' : ''}`}
      onFocus={() => setIsFocused(true)}
      onBlur={handleBlur}
      onSubmit={handleSubmit}
    >
      <input
        value={value}
        onChange={(event) => onValueChange(event.currentTarget.value)}
        placeholder="搜索作品"
        aria-label="搜索作品"
      />
      <button
        className="aha-search-action"
        type="submit"
        aria-label="搜索作品"
        tabIndex={isFocused ? 0 : -1}
      >
        <Search size={17} />
      </button>
    </form>
  )
}
