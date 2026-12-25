export const Score = ({ value }: { value: number }) => (
  <p className="score">
    <span className="score-track" aria-hidden>
      {[1, 2, 3, 4, 5].map((step) => <span key={step} className={value >= step - 0.25 ? 'on' : ''} />)}
    </span>
    התאמה {value} מתוך 5
  </p>
)
