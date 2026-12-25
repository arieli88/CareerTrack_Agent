/** כיוון לפי הטקסט כולו. dir="auto" בודק רק את המילה הראשונה, ולכן נכשל ב"Python הוא יתרון". */
export const direction = (text: string) => (/[\u0590-\u05ff]/.test(text) ? 'rtl' : 'ltr')
