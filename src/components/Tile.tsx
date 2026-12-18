import type { ButtonHTMLAttributes, ReactNode } from 'react'
import './Tile.css'

interface TileProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  title?: ReactNode
  meta?: ReactNode
  active?: boolean
  accent?: string
  className?: string
}

export default function Tile({
  title,
  meta,
  active = false,
  accent,
  className = '',
  children,
  style,
  ...props
}: TileProps) {
  return (
    <button
      type="button"
      className={`shared-tile ${active ? 'is-active' : ''} ${className}`}
      style={accent ? { ...style, borderTopColor: accent } : style}
      {...props}
    >
      {title && <strong className="shared-tile-title">{title}</strong>}
      {meta && <span className="shared-tile-meta">{meta}</span>}
      {children}
    </button>
  )
}
