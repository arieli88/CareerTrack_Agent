const env = (key: string) => process.env[key]?.trim() ?? ''

export const config = {
  demoPassword: () => env('DEMO_PASSWORD'),
  ingestSecret: () => env('INGEST_SECRET'),
  cronSecret: () => env('CRON_SECRET'),
  serviceAccount: () => env('FIREBASE_SERVICE_ACCOUNT'),
  geminiKey: () => env('GEMINI_API_KEY'),
  geminiModel: () => env('GEMINI_MODEL') || 'gemini-helium',
  // מודל נפרד, כי חיפוש Google לא זמין בשכבה החינמית של המודלים החדשים.
  researchModel: () => env('GEMINI_RESEARCH_MODEL') || 'gemini-2.5-flash-lite',
  googleClientId: () => env('GOOGLE_CLIENT_ID'),
  googleClientSecret: () => env('GOOGLE_CLIENT_SECRET'),
  googleRefreshToken: () => env('GOOGLE_REFRESH_TOKEN'),
  userEmail: () => env('USER_EMAIL').toLowerCase(),
}

export const LIMITS = {
  maxSteps: 10,
  maxRetries: 2,
  maxRunMs: 55_000,
  leaseMs: 75_000,
  maxItemAttempts: 3,
  maxNotificationsPerDay: 3,
}

export const isFirestoreReady = () =>
  Boolean(config.serviceAccount() || process.env.FIRESTORE_EMULATOR_HOST)

export const isGoogleReady = () =>
  Boolean(
    config.googleClientId() &&
      config.googleClientSecret() &&
      config.googleRefreshToken() &&
      config.userEmail(),
  )

/** שמות המשתנים שחסרים בכל חיבור. מוצג במסך ההגדרות, בלי ערכים. */
export const missingEnv = () => {
  const missing = (keys: string[]) => keys.filter((key) => !env(key))
  return {
    access: missing(['DEMO_PASSWORD', 'INGEST_SECRET', 'CRON_SECRET']),
    firestore: isFirestoreReady() ? [] : ['FIREBASE_SERVICE_ACCOUNT'],
    gemini: missing(['GEMINI_API_KEY']),
    google: missing(['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'USER_EMAIL']),
  }
}
