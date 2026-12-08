import { useEffect, type ReactNode } from 'react'

export function PageLayout({
  title,
  subtitle,
  children,
  actions,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  actions?: ReactNode
}) {
  useEffect(() => {
    const previousTitle = document.title
    document.title = title === 'CampusFind' ? title : `${title} | CampusFind`
    return () => {
      document.title = previousTitle
    }
  }, [title])

  return (
    <article className="page">
      <header className="page-heading">
        <div className="page-heading-text">
          <h1>{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="page-heading-actions">{actions}</div>}
      </header>
      {children}
    </article>
  )
}
