import { flushSync } from 'react-dom'
import { routeOf, type Route } from './client'

const pages = [
  'home',
  'projects',
  'practice',
  'rehearse',
  'stage',
  'replay',
  'academy',
  'notes',
  'works',
  'reviews',
  'community',
  'post',
  'people',
  'growth',
  'inbox',
  'search',
]
const steps = ['files', 'overview', 'graph', 'room', 'tasks', 'report']
const sheet = (r: Route) => pages.indexOf(r.pid ? 'projects' : r.section)

// A rail changes the content below it. Keep the live rail, its header and the
// current reading position in place, including across the two gallery URLs.
function panel({ section, item = '', detail }: Route) {
  switch (section) {
    case 'practice':
      return !detail && ['', 'compare', 'again', 'saved', 'history'].includes(item) ? section : null
    case 'notes':
      return ['', 'books', 'links', 'drafts', 'templates', 'trash'].includes(item) ? section : null
    case 'works':
      return ['', 'featured', 'shared', 'mine'].includes(item) ? 'gallery' : null
    case 'reviews':
      return ['', 'sent', 'received'].includes(item) ? 'gallery' : null
    case 'growth':
      return ['', 'calendar', 'medals', 'answers', 'saved'].includes(item) ? section : null
    case 'community':
      return ['', 'defense', 'making', 'campus', 'following', 'mine'].includes(item)
        ? section
        : null
    case 'academy':
      if (['lesson', 'read'].includes(item)) return item
      return ['', 'courses', 'library', 'trail', 'record'].includes(item) ? section : null
    default:
      return null
  }
}

export function withinPanel(before: Route, after: Route) {
  const area = panel(before)
  return !!area && area === panel(after)
}

// A route can be opened by a link or alongside an async project update. Keep
// React on the current page until the old view has actually been captured.
export function createPageStore() {
  let shown: string | undefined
  const read = () => shown ?? window.location.hash
  return {
    read,
    subscribe(onChange: () => void) {
      shown = window.location.hash
      return watch(read, () => {
        shown = window.location.hash
        onChange()
      })
    },
  }
}

// Snapshot only the changing sheet. Header, selected lens and project title
// keep drawing live. A rapid second click retires the old snapshot at once.
function watch(read: () => string, onChange: () => void) {
  const root = document.documentElement
  let sequence = 0
  let transition: ViewTransition | undefined
  let entrance: Animation | undefined
  function retire() {
    sequence++
    transition?.skipTransition()
    transition = undefined
    entrance?.cancel()
    entrance = undefined
    delete root.dataset.pageFlow
    delete root.dataset.pageWay
  }
  function navigate(e: HashChangeEvent) {
    const destination = window.location.hash
    if (new URL(e.newURL).hash !== destination) return
    const before = routeOf(read())
    const after = routeOf(destination)
    if (withinPanel(before, after)) {
      retire()
      flushSync(onChange)
      return
    }
    const sameProject = !!before.pid && before.pid === after.pid
    const step = sameProject && before.tab !== after.tab
    const page =
      before.pid !== after.pid ||
      before.section !== after.section ||
      (!sameProject && (before.item !== after.item || before.detail !== after.detail))
    if (!page && !step) {
      // Keep the original behavior for a question or graph node on this page.
      retire()
      onChange()
      if (sameProject && before.tab === 'overview' && after.item && after.item !== 'walk') {
        if (matchMedia('(max-width:880px)').matches)
          requestAnimationFrame(() =>
            document.querySelector('.review-columns .detail')?.scrollIntoView({ block: 'start' }),
          )
        return
      }
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    retire()
    const id = sequence
    const delta = step
      ? steps.indexOf(after.tab) - steps.indexOf(before.tab)
      : sheet(after) - sheet(before)
    const direction = delta < 0 || (!delta && before.pid) ? -1 : 1
    let updated = false
    function apply() {
      if (updated || sequence !== id || window.location.hash !== destination) return
      updated = true
      flushSync(onChange)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    if (
      document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.fullscreenElement
    ) {
      apply()
      return
    }
    const target = step ? '.step-sheet' : 'main.main'
    function enter() {
      if (id !== sequence || window.location.hash !== destination) return
      apply()
      const element = document.querySelector<HTMLElement>(target)
      if (element?.animate)
        entrance = element.animate(
          [
            { opacity: 0.48, transform: `translate3d(${direction * 17}px,5px,0)` },
            { opacity: 1, transform: 'translate3d(0,0,0)' },
          ],
          { duration: 285, easing: 'cubic-bezier(.16,.77,.25,1)' },
        )
    }
    if (
      !document.startViewTransition ||
      window.scrollY > 8 ||
      !document.querySelector(target) ||
      document.querySelector('dialog[open],.theater.expanded,[data-quiet-recording]')
    ) {
      enter()
      return
    }
    root.dataset.pageFlow = step ? 'step' : 'screen'
    root.dataset.pageWay = direction > 0 ? 'ahead' : 'back'
    const release = () => {
      if (sequence !== id) return
      delete root.dataset.pageFlow
      delete root.dataset.pageWay
      transition = undefined
    }
    try {
      transition = document.startViewTransition(apply)
      void transition.ready.catch(() => {
        if (
          !document.hidden &&
          sequence === id &&
          !matchMedia('(prefers-reduced-motion: reduce)').matches
        )
          enter()
      })
      void transition.finished.then(release, release)
    } catch {
      release()
      enter()
    }
  }
  window.addEventListener('hashchange', navigate)
  return () => {
    window.removeEventListener('hashchange', navigate)
    retire()
  }
}
