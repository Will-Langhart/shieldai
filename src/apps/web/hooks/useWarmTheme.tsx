import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'

export type WarmThemePref = 'system' | 'light' | 'dark'

export const WARM_THEME_STORAGE_KEY = 'shieldai-chat-theme'
const ORDER: WarmThemePref[] = ['system', 'light', 'dark']

/**
 * Inline script for _document: applies the saved light/dark choice to <html>
 * before first paint so pages never flash the wrong scheme. The `warm-theme`
 * class itself is rendered on <html> by _document for every page.
 */
export const warmThemeBootScript = `(function(){try{var p=localStorage.getItem('${WARM_THEME_STORAGE_KEY}');if(p==='light'||p==='dark')document.documentElement.setAttribute('data-warm-theme',p)}catch(e){}})()`

interface WarmThemeValue {
  pref: WarmThemePref
  cycle: () => void
}

const WarmThemeContext = createContext<WarmThemeValue>({ pref: 'system', cycle: () => {} })

/**
 * The app-wide palette (styles/globals.css `.warm-theme`). One provider in
 * _app owns the light/dark/system choice and mirrors it onto <html>, so every
 * page, portal and overscroll area shares it.
 */
export function WarmThemeProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPref] = useState<WarmThemePref | null>(null)

  useEffect(() => {
    try {
      const stored = localStorage.getItem(WARM_THEME_STORAGE_KEY)
      setPref(stored === 'light' || stored === 'dark' ? stored : 'system')
    } catch { setPref('system') }
  }, [])

  useEffect(() => {
    // Preserve the boot script’s choice until storage has been read.
    if (pref === null) return
    const root = document.documentElement
    root.classList.add('warm-theme')
    if (pref === 'system') root.removeAttribute('data-warm-theme')
    else root.setAttribute('data-warm-theme', pref)

    // Tint the mobile browser chrome to the page canvas, and keep it in sync
    // if the OS scheme flips while we're on 'system'.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const syncThemeColor = () => {
      if (!meta) return
      const channels = getComputedStyle(root).getPropertyValue('--sh-canvas').trim()
      if (channels) meta.content = `rgb(${channels.split(/\s+/).join(', ')})`
    }
    syncThemeColor()
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', syncThemeColor)
    return () => mq.removeEventListener('change', syncThemeColor)
  }, [pref])

  const cycle = useCallback(() => {
    setPref(prev => {
      const next = ORDER[(ORDER.indexOf(prev ?? 'system') + 1) % ORDER.length]
      try { localStorage.setItem(WARM_THEME_STORAGE_KEY, next) } catch {}
      return next
    })
  }, [])

  return <WarmThemeContext.Provider value={{ pref: pref ?? 'system', cycle }}>{children}</WarmThemeContext.Provider>
}

export function useWarmTheme() {
  return useContext(WarmThemeContext)
}
