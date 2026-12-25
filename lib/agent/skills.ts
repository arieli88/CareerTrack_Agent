import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.join(process.cwd(), '.claude', 'skills')

const read = async (name: string) => {
  const text = await readFile(path.join(ROOT, name, 'SKILL.md'), 'utf8')
  const [, frontmatter = '', body = ''] = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? []
  return { name, description: frontmatter.match(/^description:\s*(.+)$/m)?.[1] ?? '', body: body.trim() }
}

const names = async () =>
  (await readdir(ROOT, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name)

/** רק שם ותיאור. התוכן המלא נטען לפי צורך. */
export const listSkills = async () => {
  const skills = await Promise.all((await names()).map(read))
  return skills.map(({ name, description }) => ({ name, description }))
}

/** טוען רק מיומנות שקיימת בתיקייה, כך ששם מהמודל לא יכול להוביל לקובץ אחר. */
export const loadSkill = async (name: string) =>
  (await names()).includes(name) ? (await read(name)).body : null
