import type { Application, LogEntry } from '@/lib/types'
import { deleteEvent } from '@/lib/google'
import { db } from './db'

/** מבטל פעולה הפיכה. היומן רק גדל: הביטול הוא רשומה חדשה שמצביעה על המקורית. */
export const undoAction = async (logId: string): Promise<{ ok: boolean; message: string }> => {
  const logs = db().collection('action_log')
  const original = (await logs.doc(logId).get()).data() as LogEntry | undefined
  if (!original?.undo) return { ok: false, message: 'אי אפשר לבטל את הפעולה הזאת' }
  const { undo } = original
  const undoRef = logs.doc(`undo_${logId}`)
  if ((await undoRef.get()).exists) return { ok: false, message: 'הפעולה כבר בוטלה' }

  // מחיקת אירוע חוזרת על עצמה בבטחה, ולכן היא קודמת לרישום.
  if (undo.type === 'event') await deleteEvent(undo.eventId)

  return db().runTransaction(async (tx) => {
    if ((await tx.get(undoRef)).exists) return { ok: false, message: 'הפעולה כבר בוטלה' }
    const at = new Date().toISOString()
    let result = 'האירוע הוסר מהיומן'
    if (undo.type !== 'event') {
      const ref = db().collection('applications').doc(undo.applicationId)
      const application = (await tx.get(ref)).data() as Application | undefined
      if (!application) return { ok: false, message: 'המועמדות לא נמצאה' }
      if (undo.type === 'stage') {
        if (application.stage !== undo.setTo) {
          return { ok: false, message: 'השלב כבר השתנה מאז. בטלו קודם את השינוי האחרון' }
        }
        tx.update(ref, { ...undo.previous, updatedAt: at })
        result = 'המועמדות חזרה לשלב הקודם'
      }
      if (undo.type === 'create') {
        tx.update(ref, { stage: 'archive', updatedAt: at })
        result = 'המועמדות הועברה לארכיון. שום דבר לא נמחק'
      }
      if (undo.type === 'document') {
        tx.update(ref.collection('documents').doc(undo.documentId), { undone: true })
        result = 'הגרסה סומנה כמבוטלת'
      }
    }
    const entry: LogEntry = {
      at, runId: null, trigger: 'user', applicationId: original.applicationId, initiative: false,
      why: 'המשתמש לחץ "בטל"', tool: 'undo', result, status: 'undone', reversible: false, undo: null, undoOf: logId,
    }
    tx.create(undoRef, entry)
    return { ok: true, message: result }
  })
}
