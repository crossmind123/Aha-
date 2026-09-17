export function Avatar({ src, name, className = 'aha-avatar' }: { src?: string | null; name: string; className?: string }) {
  const initial = name.trim().slice(0, 1).toUpperCase() || 'A'
  return src ? <img className={className} src={src} alt="" /> : <span className={className}>{initial}</span>
}
