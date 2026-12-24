import { useSyncExternalStore, type MouseEvent } from 'react'
import { Sun, Moon } from 'lucide-react'
import { chime } from './glass-audio'
const storageKey = 'wb:theme'
const read = () => document.documentElement.dataset.theme === 'night'
const day = () => false
function watch(update: () => void) {
  const root = document.documentElement
  const observer = new MutationObserver(update)
  observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  function sync(e: StorageEvent) {
    if (e.key === storageKey) root.dataset.theme = e.newValue === 'night' ? 'night' : 'day'
  }
  window.addEventListener('storage', sync)
  return () => {
    window.removeEventListener('storage', sync)
    observer.disconnect()
  }
}
export const useNight = () => useSyncExternalStore(watch, read, day)
function switchTheme(e: MouseEvent<HTMLButtonElement>) {
  const root = document.documentElement
  const next = read() ? 'day' : 'night'
  const apply = () => {
    root.dataset.theme = next
    try {
      localStorage.setItem(storageKey, next)
    } catch {}
  }
  chime(next === 'day' ? 'on' : 'return')
  if (
    !document.startViewTransition ||
    root.dataset.pageFlow ||
    document.fullscreenElement ||
    document.querySelector('[data-quiet-recording]') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    apply()
    return
  }
  const { x, y, width, height } = e.currentTarget.getBoundingClientRect()
  root.style.setProperty('--sun-at', x + width / 2 + 'px ' + (y + height / 2) + 'px')
  root.dataset.twilight = next
  const t = document.startViewTransition(apply)
  void t.finished.finally(() => {
    if (root.dataset.twilight === next) {
      delete root.dataset.twilight
      root.style.removeProperty('--sun-at')
    }
  })
}
export function ThemeToggle() {
  const night = useNight()
  const label = night ? '切换到日间模式' : '切换到夜间模式'
  return (
    <button
      className="icon-btn theme-switch"
      type="button"
      title={label}
      aria-label={label}
      onClick={switchTheme}
    >
      <Sun size={18} />
      <Moon size={18} />
    </button>
  )
}
