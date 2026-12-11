import Link from 'next/link'
import { BookOpen, MessageCircle } from 'lucide-react'
import { Header } from '../components/Header'
import { Seo } from '../components/Seo'

export default function NotFoundPage() {
  return (
    <>
      <Seo title="Page not found" description="This page could not be found." path="/404" noindex />
      <div className="shield-page-bg">
        <Header />
        <main className="mx-auto flex max-w-xl flex-col items-center px-6 pb-24 pt-28 text-center">
          <img src="/logo.png" alt="" className="mb-6 h-12 w-12 rounded-xl" />
          <p className="mb-2 font-sans text-xs font-semibold uppercase tracking-[0.18em] text-shield-brand">404</p>
          <h1 className="mb-3 font-serif text-3xl font-semibold text-shield-fg">We couldn&apos;t find that page</h1>
          <p className="mb-8 text-shield-muted">
            The link may be old or mistyped. You can pick up where most people start:
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/chat"
              className="inline-flex items-center gap-2 rounded-lg bg-shield-brand px-4 py-2.5 text-sm font-medium text-shield-on-brand transition-colors hover:bg-shield-brand-dim"
            >
              <MessageCircle className="h-4 w-4" />
              Ask a question
            </Link>
            <Link
              href="/bible"
              className="inline-flex items-center gap-2 rounded-lg border border-shield-edge bg-shield-surface px-4 py-2.5 text-sm font-medium text-shield-fg transition-colors hover:bg-shield-elevated"
            >
              <BookOpen className="h-4 w-4" />
              Open the Bible
            </Link>
          </div>
        </main>
      </div>
    </>
  )
}
