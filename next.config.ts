import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // הפינה השמאלית תפוסה על ידי כפתור הצ׳ט.
  devIndicators: { position: 'bottom-right' },
  // המיומנויות נקראות מהדיסק בזמן ריצה, ולכן צריך לצרף אותן לפונקציות ב־Vercel.
  outputFileTracingIncludes: { '/**': ['./.claude/skills/**/*'] },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
      ],
    },
  ],
}

export default nextConfig
