import { useState, useEffect } from 'react'

const BASE = import.meta.env.BASE_URL // '/games/'

// Old shared links used hash routing (/games/#/semantika) — upgrade them in place.
if (location.hash.startsWith('#/')) history.replaceState(null, '', BASE + location.hash.slice(2))

const getRoute = () => '/' + location.pathname.slice(BASE.length).replace(/\/$/, '')

export function navigate(url) {
  history.pushState(null, '', url)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo(0, 0)
}

export function useRoute() {
  const [route, setRoute] = useState(getRoute)

  useEffect(() => {
    const onPop = () => setRoute(getRoute())
    // Handle in-app <a href="/games/..."> clicks without a full page load.
    const onClick = (e) => {
      const a = e.target.closest('a[href]')
      if (!a || a.target || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const url = new URL(a.href)
      if (url.origin !== location.origin || !url.pathname.startsWith(BASE) || url.hash) return
      e.preventDefault()
      navigate(url.pathname + url.search)
    }
    window.addEventListener('popstate', onPop)
    document.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('popstate', onPop)
      document.removeEventListener('click', onClick)
    }
  }, [])

  return { route, navigate }
}
