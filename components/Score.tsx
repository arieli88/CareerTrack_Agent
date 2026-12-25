import type { CSSProperties } from 'react'

export const Score = ({ value }: { value: number }) => (
  <p className="score">
    <span className="score-track" aria-hidden>
      {[0, 1, 2, 3, 4].map((step) => (
        <span key={step} style={{ '--fill': `${Math.min(1, Math.max(0, value - step)) * 100}%` } as CSSProperties} />
      ))}
    </span>
    התאמה {value} מתוך 5
  </p>
)
