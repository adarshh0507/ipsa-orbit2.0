# IPSA ORBIT 2.0

## Tech stack

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-7F52FF?style=flat-square&logo=kotlin&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/SQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Shell](https://img.shields.io/badge/Shell-4EAA25?style=flat-square&logo=gnubash&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white)

| Layer | Built with | Where |
| --- | --- | --- |
| Web app | TypeScript, Next.js, React, Tailwind CSS | `src/` |
| Android app | Kotlin (Trusted Web Activity) | `android/` |
| Database | SQL, Row Level Security | `supabase/` |
| Data and build checks | Python | `scripts/` |
| App signing | Shell | `scripts/create-signing-key.sh` |

## IPSI, the AI campus companion

IPSI is the astronaut-girl chatbot that floats at the corner of every student page. Students can ask her, in
English, Hindi (Devanagari) or Hinglish, about their classes, notes, assignments and notices, or for help
with a study doubt.

**What she knows**

- The weekly timetable for DS-1 and DS-2 (`src/lib/classSchedule.ts`), the admin's holidays, Sundays and
  the Saturday remedial classes. Ask about **any date** ("15 December ko kaun sa din hai aur kaunsi classes
  hain?", "next Monday", "kal", "26 जनवरी") and she tells the weekday and that day's classes. Weekdays and
  dates are worked out by code (`src/lib/ipsi/calendar.ts`), not guessed by the AI.
- The student's own notices, assignments (and which ones are submitted), notes, faculty cabins and the
  college policy documents from the store.
- Everything else (study help, explanations, C programs) comes from the AI model.
- Photos of questions: the upload button (or, on phones, the camera button) in the chat sends one picture (shrunk in the browser first) to the AI.
  Photos are not saved with the chat history.

**Switching the AI on**

1. Create an API key: Google Gemini at <https://aistudio.google.com/apikey> (free tier), or Anthropic at <https://console.anthropic.com>.
2. Add `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`) to `.env.local` (see `.env.example`) and to your host's environment variables
   (for example Vercel), then redeploy. If both are set, Gemini is used unless `IPSI_PROVIDER=anthropic`.
3. Optional: `IPSI_MODEL` (default `gemini-3.5-flash-lite`, or `claude-sonnet-5-5` for Claude).

Without a key IPSI still works in a limited **offline mode**: dates, classes, notes, assignments and notices
are answered by the built-in engine, and the chat shows an "Offline mode" tag.

**Where things live**

| Path | What it is |
| --- | --- |
| `src/components/ipsi/` | The chat window, launcher, avatar and the markdown renderer |
| `src/app/api/ipsi/route.ts` | The server route: checks the request, rate-limits, streams the answer |
| `src/lib/ipsi/` | Date and timetable engine, prompt, Claude client, offline answers |
| `public/ipsi/` | IPSI's artwork |
| `scripts/test-ipsi*.ts` | Tests: `npx tsx scripts/test-ipsi.ts` and `npx tsx scripts/test-ipsi-route.ts` |

If the college timetable changes, edit `src/lib/classSchedule.ts` (and `TIMETABLE_START` in
`src/lib/ipsi/calendar.ts`); IPSI follows automatically.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
