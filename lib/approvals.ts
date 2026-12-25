import * as store from '@/lib/firestore/store'
import { createDraft, sendApprovedDraft, updateDraft } from '@/lib/google'
import { HttpError } from '@/lib/http'
import { isGoogleReady } from '@/lib/config'

/** החלטת המשתמש על טיוטה. בלי מודל: הקוד שולח בדיוק את מה שהוצג על המסך. */
export const decideApproval = async (
  id: string,
  action: 'approve' | 'reject',
  edits: { subject?: string; body?: string },
): Promise<{ status: number; message: string }> => {
  if (action === 'approve' && !isGoogleReady()) {
    return { status: 409, message: 'Gmail לא מחובר, ולכן אי אפשר לשלוח. הטיוטה נשמרה' }
  }
  const approval = await store.claimApproval(id, action === 'approve' ? 'sending' : 'rejected', edits)
  if (!approval) return { status: 409, message: 'כבר התקבלה החלטה על הטיוטה הזאת' }

  const log = (result: string, status: 'done' | 'failed') =>
    store.addLog({
      runId: null, trigger: 'user', applicationId: approval.applicationId, initiative: false, undo: null,
      why: action === 'approve' ? 'המשתמש אישר את השליחה' : 'המשתמש דחה את הטיוטה',
      tool: action === 'approve' ? 'send_approved' : 'reject_draft', result, status,
    })

  if (action === 'reject') {
    await log(`הטיוטה אל ${approval.to} נדחתה ולא תישלח`, 'done')
    return { status: 200, message: 'הטיוטה נדחתה' }
  }

  const mail = { to: approval.to, subject: approval.subject, body: approval.body }
  try {
    let draftId = approval.gmailDraftId
    if (draftId) await updateDraft(draftId, mail)
    else {
      draftId = await createDraft(mail)
      await store.updateApproval(id, { gmailDraftId: draftId })
    }
    await sendApprovedDraft(draftId)
  } catch (error) {
    console.error('send failed', error)
    // טיוטה שנעלמה כנראה כבר נשלחה. יצירה מחדש עלולה לשלוח פעמיים.
    const gone = error instanceof HttpError && error.status === 404
    const message = gone
      ? 'הטיוטה כבר לא קיימת ב־Gmail. בדקו בתיקיית "נשלח" אם היא נשלחה'
      : 'השליחה לא אומתה. בדקו בתיקיית "נשלח" לפני ניסיון נוסף'
    await store.updateApproval(id, { status: 'failed', error: message })
    await log(message, 'failed')
    return { status: 502, message }
  }
  await store.updateApproval(id, { status: 'sent', sentAt: new Date().toISOString() })
  await store.markContacted(approval.applicationId)
  await log(`המייל נשלח אל ${approval.to}, ו־Gmail אישר`, 'done')
  return { status: 200, message: 'המייל נשלח' }
}
