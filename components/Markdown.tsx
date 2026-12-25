import { direction } from './direction'

const inline = (text: string) =>
  text.split(/(\*\*[^*]+\*\*)/).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part)

/** כותרות, רשימות, הדגשות ופסקאות. הטקסט מוצג דרך React, ולכן HTML מהמודל לא מורץ. */
export const Markdown = ({ text }: { text: string }) => {
  const blocks: React.ReactNode[] = []
  let items: string[] = []
  const flush = () => {
    if (!items.length) return
    blocks.push(<ul key={blocks.length}>{items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>)
    items = []
  }
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    const bullet = line.match(/^[-*]\s+(.*)$/)
    if (bullet) {
      items.push(bullet[1])
      continue
    }
    flush()
    if (!line) continue
    const heading = line.match(/^(#{1,4})\s+(.*)$/)
    const Block = !heading ? 'p' : heading[1].length === 1 ? 'h2' : heading[1].length === 2 ? 'h3' : 'h4'
    blocks.push(<Block key={blocks.length}>{inline(heading ? heading[2] : line)}</Block>)
  }
  flush()
  return <div className="document" dir={direction(text)}>{blocks}</div>
}
