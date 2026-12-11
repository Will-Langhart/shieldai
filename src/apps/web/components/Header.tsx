import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/router'
import { Menu, X } from 'lucide-react'
import { UserButton } from './auth/UserButton'
import { ThemeToggle } from './ui/ThemeToggle'
import { navItems, isActivePath } from './layout/navItems'
import { cn } from '../utils/cn'

interface HeaderProps {
  /** Render the primary navigation links in the header. */
  showNav?: boolean
}

export function Header({ showNav = false }: HeaderProps = {}) {
  const { pathname } = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)

  // Close the mobile menu whenever the route changes.
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  return (
    <header className="shield-top-nav">
      <div className="shield-page-shell">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <Link href="/" className="flex items-center space-x-2.5">
              <Image
                src="/logo.png"
                alt="Shield AI"
                width={30}
                height={30}
                className="rounded-lg"
                priority
              />
              <span className="font-serif text-xl font-semibold text-shield-fg tracking-tight">Shield AI</span>
            </Link>
          </div>

          {showNav && (
            <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon
                const active = isActivePath(pathname, item.path)
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-shield-elevated text-shield-fg'
                        : 'text-shield-muted hover:bg-shield-elevated/70 hover:text-shield-fg'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </nav>
          )}

          <div className="flex items-center gap-1">
            <ThemeToggle />
            {showNav && (
              <button
                type="button"
                onClick={() => setMobileOpen((open) => !open)}
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileOpen}
                aria-controls="header-mobile-nav"
                className="md:hidden flex h-9 w-9 items-center justify-center rounded-lg text-shield-muted transition-colors hover:bg-shield-elevated hover:text-shield-fg"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            )}
            <UserButton />
          </div>
        </div>

        {/* Mobile dropdown */}
        {showNav && mobileOpen && (
          <nav
            id="header-mobile-nav"
            aria-label="Primary"
            className="md:hidden border-t border-shield-edge/60 py-2.5 space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon
              const active = isActivePath(pathname, item.path)
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-shield-elevated text-shield-fg'
                      : 'text-shield-muted hover:bg-shield-elevated/70 hover:text-shield-fg'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>
        )}
      </div>
    </header>
  )
}
