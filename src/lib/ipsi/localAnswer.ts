import { queryOrbitAI } from '../retrievalEngine';
import { getDaySchedule, type DayName } from '../classSchedule';
import type { Section } from '../../types';
import { ACADEMIC_EVENTS, rangeText, upcomingEvents } from '../academicCalendar';
import { daysBetween, describeDate, parseDatesFromText, todayKeyIst, type DateFacts } from './calendar';

// IPSI's "offline mode". When the AI service cannot be reached (no API key yet, no internet, or a
// busy moment) IPSI can still answer the questions that need no AI: what day a date is, which classes
// are on, and the simple lookups the older ORBIT retrieval engine already handled.

type Lang = 'en' | 'hinglish' | 'hi';

const DEVANAGARI = /[ऀ-ॿ]/;
const HINGLISH_HINTS =
  /\b(kya|kaun|kaunsi|kaunse|konsi|konsa|kaunsa|hai|hain|hoga|hogi|tha|thi|kal|aaj|parso|batao|bata|btao|ko|ka|ki|ke|mein|me|nahi|nhi|kab|kahan|kidhar|mujhe|mera|meri|din|tarikh|hafte|wala|wali)\b/i;

export function detectLang(text: string): Lang {
  if (DEVANAGARI.test(text)) return 'hi';
  if (HINGLISH_HINTS.test(text)) return 'hinglish';
  return 'en';
}

const HI_DAYS: Record<string, string> = {
  Sunday: 'रविवार',
  Monday: 'सोमवार',
  Tuesday: 'मंगलवार',
  Wednesday: 'बुधवार',
  Thursday: 'गुरुवार',
  Friday: 'शुक्रवार',
  Saturday: 'शनिवार',
};

const REL: Record<Lang, Record<string, string>> = {
  en: {},
  hinglish: {
    today: 'aaj',
    tomorrow: 'kal',
    yesterday: 'beeta hua kal',
    'day after tomorrow': 'parso',
    'day before yesterday': 'parso (beeta hua)',
  },
  hi: {
    today: 'आज',
    tomorrow: 'कल',
    yesterday: 'बीता हुआ कल',
    'day after tomorrow': 'परसों',
    'day before yesterday': 'बीता हुआ परसों',
  },
};

const TEXT = {
  en: {
    sunday: 'No classes. It is a Sunday, so enjoy the break! 😴',
    holiday: (r: string) => `No classes. It is a holiday: **${r}** 🎉`,
    before: (d: string) => `There is no class schedule on file for this date. The current timetable starts from ${d}.`,
    lunch: 'Lunch',
    activity: 'After Lecture 3',
    forSection: (s: string) => `Section ${s}`,
    offline: 'I am in offline mode right now, but this part I can answer for sure. ✨',
    nothing:
      "I'm in offline mode right now and can only answer questions about dates, classes, notes, assignments and notices. Please try again in a little while for a full answer. 🚀",
  },
  hinglish: {
    sunday: 'Koi class nahi hai. Sunday hai, aaram karo! 😴',
    holiday: (r: string) => `Koi class nahi hai. Holiday hai: **${r}** 🎉`,
    before: (d: string) => `Is date ke liye koi class schedule available nahi hai. Current timetable ${d} se start hota hai.`,
    lunch: 'Lunch',
    activity: 'Lecture 3 ke baad',
    forSection: (s: string) => `Section ${s}`,
    offline: 'Abhi main offline mode me hu, par ye jawab pakka sahi hai. ✨',
    nothing:
      'Abhi main offline mode me hu, to sirf dates, classes, notes, assignments aur notices ke sawal answer kar paungi. Thodi der baad try karo, full jawab milega. 🚀',
  },
  hi: {
    sunday: 'कोई क्लास नहीं है। रविवार है, आराम करो! 😴',
    holiday: (r: string) => `कोई क्लास नहीं है। छुट्टी है: **${r}** 🎉`,
    before: (d: string) => `इस तारीख के लिए कोई क्लास शेड्यूल उपलब्ध नहीं है। मौजूदा टाइमटेबल ${d} से शुरू होता है।`,
    lunch: 'लंच',
    activity: 'लेक्चर 3 के बाद',
    forSection: (s: string) => `सेक्शन ${s}`,
    offline: 'अभी मैं ऑफ़लाइन मोड में हूँ, लेकिन ये जवाब पक्का सही है। ✨',
    nothing:
      'अभी मैं ऑफ़लाइन मोड में हूँ, इसलिए सिर्फ़ तारीख़, क्लास, नोट्स, असाइनमेंट और नोटिस के सवालों का जवाब दे सकती हूँ। थोड़ी देर बाद फिर कोशिश करो। 🚀',
  },
} as const;

function renderFacts(f: DateFacts, lang: Lang): string {
  const body = renderFactsBase(f, lang);
  if (!f.exams?.length) return body;
  const ex = f.exams.map((e) => `${e.label}${e.totalDays > 1 ? ` (day ${e.dayNo}/${e.totalDays})` : ''}`).join(', ');
  return `${body}\n- 🎓 ${lang === 'en' ? 'Official calendar' : lang === 'hi' ? 'आधिकारिक कैलेंडर' : 'Official calendar'}: **${ex}**`;
}

function renderFactsBase(f: DateFacts, lang: Lang): string {
  const t = TEXT[lang];
  const day = lang === 'hi' ? HI_DAYS[f.weekday] ?? f.weekday : f.weekday;
  const rel = f.relative ? REL[lang][f.relative] ?? f.relative : '';
  const title = `**${day}, ${f.label.split(', ')[1]}**${rel ? ` (${rel})` : ''} · ${t.forSection(f.section)}`;

  if (f.status === 'sunday') return `${title}\n${t.sunday}`;
  if (f.status === 'holiday') return `${title}\n${t.holiday(f.reason ?? 'Holiday')}`;
  if (f.status === 'before_start') return `${title}\n${t.before('24 Aug 2026')}`;

  const lines = [title, ''];
  for (const b of f.blocks) {
    const items = b.periods
      .map((p) => {
        const tag = p.kind === 'lab' ? ' 🧪' : p.kind === 'tutorial' ? ' 📝' : '';
        const extra = [p.faculty, p.room].filter(Boolean).join(', ');
        return `${p.title}${tag}${extra ? ` (${extra})` : ''}`;
      })
      .join(' + ');
    lines.push(`- **${b.label}** · ${b.time}: ${items}`);
  }
  lines.push(`- 🍽️ ${t.lunch}: ${f.lunch}`);
  if (f.activity) lines.push(`- ✨ ${t.activity}: **${f.activity}**`);
  return lines.join('\n');
}

const SCHEDULE_INTENT =
  /(class|classes|timetable|time table|schedule|lecture|lab\b|period|kaun\s*sa\s*din|kaunsa\s*din|konsa\s*din|which day|what day|din hai|क्लास|टाइमटेबल|कौन सा दिन|कौनसा दिन|दिन)/i;
const WEEK_INTENT = /(week|hafte|hafta|weekly|सप्ताह|हफ्ते)/i;

export interface LocalReply {
  text: string;
  /** true when this came from the offline engine rather than the AI */
  offline: true;
}

const EXAM_INTENT = /(mst|mid\s*-?\s*sem|midsem|end\s*-?\s*sem|endsem|exam|pariksha|परीक्षा|semester|registration|next sem|2nd sem|3rd sem)/i;

function examAnswer(today: string, lang: Lang): string {
  const head =
    lang === 'en' ? 'Official exam and semester dates (IES notice, session 2026-27, First Year):'
    : lang === 'hi' ? 'आधिकारिक परीक्षा और सेमेस्टर तिथियाँ (IES नोटिस, सत्र 2026-27, प्रथम वर्ष):'
    : 'Official exam aur semester dates (IES notice, session 2026-27, First Year):';
  const rows = ACADEMIC_EVENTS.filter((e) => e.id !== 's1-reg').map((e) => {
    const gap = daysBetween(today, e.start);
    const tag = e.end < today ? ' ✅' : gap >= 0 ? ` · ${gap === 0 ? 'today' : `${gap} days left`}` : ' · ongoing';
    return `- **${e.label}**: ${rangeText(e)}${tag}`;
  });
  const next = upcomingEvents(today, 1)[0];
  const foot =
    lang === 'en' ? `Paper-wise timetable is not in ORBIT yet. Next up: ${next ? next.label : 'nothing'}.`
    : `Paper-wise timetable abhi ORBIT me nahi hai. Agla: ${next ? next.label : '-'}.`;
  return `${head}\n${rows.join('\n')}\n\n${foot}`;
}

export function localAnswer(
  rawText: string,
  ctx: { section: Section; holidays: { date: string; reason: string }[]; nowMs?: number },
): LocalReply {
  const lang = detectLang(rawText);
  const t = TEXT[lang];
  const today = todayKeyIst(ctx.nowMs);
  const dates = parseDatesFromText(rawText, today);
  const wantsSchedule = SCHEDULE_INTENT.test(rawText);

  if (!dates.length && EXAM_INTENT.test(rawText)) return { text: examAnswer(today, lang), offline: true };

  if (dates.length || wantsSchedule) {
    if (!dates.length && WEEK_INTENT.test(rawText)) {
      const lines = (['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as DayName[]).map((d) => {
        const s = getDaySchedule(ctx.section, d);
        const subjects = s.blocks.map((b) => b.periods.map((p) => p.title).join(' + ')).join(' | ');
        return `- **${lang === 'hi' ? HI_DAYS[d] : d}**: ${subjects}`;
      });
      return { text: `${TEXT[lang].forSection(ctx.section)}\n${lines.join('\n')}`, offline: true };
    }

    const keys = dates.length ? dates.slice(0, 3).map((d) => d.key) : [today];
    const body = keys.map((k) => renderFacts(describeDate(k, ctx.section, ctx.holidays, today), lang)).join('\n\n');
    return { text: body, offline: true };
  }

  // Notes, assignments, notices, faculty: the older keyword engine.
  const result = queryOrbitAI(rawText, ctx.section);
  if (!result.isFallback) return { text: result.answer, offline: true };

  return { text: t.nothing, offline: true };
}
