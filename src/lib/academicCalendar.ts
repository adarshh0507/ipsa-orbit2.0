// Official academic calendar for the First Year, session 2026-27.
// Source: IPS Academy IES notice DIR/IPSA/IES/2026-27/, dated 06/05/2026
// ("Schedule of Mid Semester and End Semester Examinations for Academic Session 2026-27 (First Year)").
// The scanned notice is kept at /notices/exam-schedule-2026-27.jpg.
// This file is the single source of truth: IPSI's prompt, the date engine and the seeded notice all read it.

export type AcademicEventKind = 'registration' | 'classes_start' | 'mst' | 'end_sem' | 'next_sem';

export interface AcademicEvent {
  id: string;
  semester: 1 | 2;
  kind: AcademicEventKind;
  label: string;
  /** first day, YYYY-MM-DD */
  start: string;
  /** last day (same as start for single-day events) */
  end: string;
  /** set when the notice gives no exact date */
  note?: string;
}

export const ACADEMIC_NOTICE = {
  ref: 'DIR/IPSA/IES/2026-27/',
  issuedOn: '2026-05-06',
  session: '2026-27',
  image: '/notices/exam-schedule-2026-27.jpg',
  imageName: 'IES_Exam_Schedule_2026-27_First_Year.jpg',
};

export const ACADEMIC_EVENTS: AcademicEvent[] = [
  { id: 's1-reg', semester: 1, kind: 'registration', label: '1st Sem registration', start: '2026-08-17', end: '2026-08-17', note: 'As per DTE (no exact date in the notice)' },
  { id: 's1-start', semester: 1, kind: 'classes_start', label: '1st Sem commencement of classes', start: '2026-08-17', end: '2026-08-17' },
  { id: 's1-mst1', semester: 1, kind: 'mst', label: '1st Sem MST-I (Mid Semester Test 1)', start: '2026-10-22', end: '2026-10-24' },
  { id: 's1-mst2', semester: 1, kind: 'mst', label: '1st Sem MST-II (Mid Semester Test 2)', start: '2026-12-09', end: '2026-12-11' },
  { id: 's1-end', semester: 1, kind: 'end_sem', label: '1st Sem End Semester Exam commences', start: '2026-12-22', end: '2026-12-22' },
  { id: 's2-reg', semester: 2, kind: 'registration', label: '2nd Sem registration', start: '2027-01-15', end: '2027-01-18' },
  { id: 's2-start', semester: 2, kind: 'classes_start', label: '2nd Sem commencement of classes (2nd Sem begins)', start: '2027-01-18', end: '2027-01-18' },
  { id: 's2-mst1', semester: 2, kind: 'mst', label: '2nd Sem MST-I (Mid Semester Test 1)', start: '2027-03-03', end: '2027-03-05' },
  { id: 's2-mst2', semester: 2, kind: 'mst', label: '2nd Sem MST-II (Mid Semester Test 2)', start: '2027-04-22', end: '2027-04-24' },
  { id: 's2-end', semester: 2, kind: 'end_sem', label: '2nd Sem End Semester Exam commences', start: '2027-05-04', end: '2027-05-04' },
  { id: 's3-start', semester: 2, kind: 'next_sem', label: '3rd Sem begins (next semester)', start: '2027-07-01', end: '2027-07-01' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parts(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d, wd: DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] };
}

export function shortDate(key: string): string {
  const { y, m, d, wd } = parts(key);
  return `${wd.slice(0, 3)} ${d} ${MONTHS[m - 1]} ${y}`;
}

export function rangeText(e: AcademicEvent): string {
  if (e.start === e.end) return shortDate(e.start);
  const a = parts(e.start);
  const b = parts(e.end);
  return `${shortDate(e.start)} to ${shortDate(e.end)} (${b.d - a.d + 1} days)`;
}

// MST-II (1st Sem) paper-wise timetable. Source: IPS Academy notice "Time-Table (IInd Mid Sem Test)", dated 30/11/2026,
// signed by the MST Coordinator and Head. The notice is addressed to "I Year (CE, CSE: CD-1, CSE: CD-2)".
// The scanned notice is kept at /notices/mst2-timetable-2026-12.png.
export const MST2_NOTICE = {
  issuedOn: '2026-11-30',
  image: '/notices/mst2-timetable-2026-12.png',
  imageName: 'MST-II_Timetable_30-11-2026.png',
  appliesTo: 'I Year (CE, CSE: CD-1, CSE: CD-2)',
};

export interface MstPaper {
  date: string; // YYYY-MM-DD
  day: string;
  time: string;
  code: string;
  subject: string;
}

export const MST2_PAPERS: MstPaper[] = [
  { date: '2026-12-09', day: 'Wednesday', time: '10:15 AM - 11:45 AM', code: 'MA01', subject: 'Linear Algebra' },
  { date: '2026-12-09', day: 'Wednesday', time: '01:15 PM - 02:45 PM', code: 'PY01', subject: 'Optics & Modern Physics' },
  { date: '2026-12-10', day: 'Thursday', time: '10:15 AM - 11:45 AM', code: 'ME01', subject: 'Engineering Graphics & Visualization' },
  { date: '2026-12-10', day: 'Thursday', time: '01:15 PM - 02:45 PM', code: 'CE01', subject: 'Basic Civil Engineering' },
  { date: '2026-12-11', day: 'Friday', time: '10:15 AM - 11:45 AM', code: 'EC01', subject: 'Basic Electronics Engg.' },
  { date: '2026-12-11', day: 'Friday', time: '01:15 PM - 02:45 PM', code: 'CS01', subject: 'Programming for Problem Solving' },
];

// Final (End Semester) exam timetable, B.Tech I/II Semester, December 2026. Source: IPS Academy notice signed by the
// Controller of Examinations and the Principal. The notice lists two groups; ORBIT students are in Group A, so only
// Group A papers are listed here (Group B belongs to other departments).
export const END_SEM_NOTICE: { issuedOn?: string; image?: string; imageName?: string; appliesTo?: string } = {
  image: '/notices/end-sem-timetable-2026-12.jpg',
  imageName: 'End_Sem_Timetable_Dec_2026.jpg',
  appliesTo: 'B.Tech I/II Semester, Group A',
};

const endSemPaper = (date: string, day: string, code: string, subject: string): MstPaper => ({
  date, day, time: '10:00 AM - 01:00 PM', code, subject,
});

export const END_SEM_PAPERS: MstPaper[] = [
  endSemPaper('2026-12-22', 'Tuesday', 'MA01', 'Linear Algebra'),
  endSemPaper('2026-12-24', 'Thursday', 'CE01', 'Basic Civil Engineering'),
  endSemPaper('2026-12-29', 'Tuesday', 'PY01', 'Optics & Modern Physics'),
  endSemPaper('2026-12-31', 'Thursday', 'CS01', 'Programming for Problem Solving'),
  endSemPaper('2027-01-04', 'Monday', 'ME01', 'Engineering Graphics & Visualization'),
  endSemPaper('2027-01-06', 'Wednesday', 'EC01', 'Basic Electronics Engineering'),
];

/** Last day of the exams: until then the dashboard shows the exam timetable instead of daily classes. */
export const END_SEM_LAST_DAY = END_SEM_PAPERS[END_SEM_PAPERS.length - 1].date;

function paperLines(papers: MstPaper[]): string[] {
  return papers.map((x) => `- ${shortDate(x.date)}, ${x.time}: ${x.code} ${x.subject}`);
}

export function mst2TimetableText(): string {
  return [
    `MST-II (1st Sem) paper-wise timetable. Official notice dated 30 Nov 2026, signed by the MST Coordinator and Head. Addressed to ${MST2_NOTICE.appliesTo}. Attendance is compulsory.`,
    ...paperLines(MST2_PAPERS),
  ].join('\n');
}

export function endSemTimetableText(): string {
  if (END_SEM_PAPERS.length === 0) return '';
  return ['End Semester (1st Sem) paper-wise timetable for Group A, which is the group of ORBIT students.', ...paperLines(END_SEM_PAPERS)].join('\n');
}

/** Event(s) that fall on a date. For MST ranges also says which day of the test it is. */
export function eventsOnDate(key: string): { event: AcademicEvent; dayNo: number; totalDays: number }[] {
  return ACADEMIC_EVENTS.filter((e) => key >= e.start && key <= e.end && !(e.id === 's1-reg')).map((e) => {
    const totalDays = Math.round((Date.parse(e.end) - Date.parse(e.start)) / 86400000) + 1;
    const dayNo = Math.round((Date.parse(key) - Date.parse(e.start)) / 86400000) + 1;
    return { event: e, dayNo, totalDays };
  });
}

/** Text block for IPSI's system prompt. */
export function academicCalendarText(): string {
  const lines = [
    `Official notice ${ACADEMIC_NOTICE.ref} dated 06 May 2026, issued by IPS Academy, Institute of Engineering & Science (IES), signed by the Controller of Examination, Dean Administration and Principal. Applies to First Year (both DS-1 and DS-2).`,
    'MST = Mid Semester Test (MST-I is the first mid-sem, MST-II the second).',
  ];
  for (const sem of [1, 2] as const) {
    lines.push(`${sem === 1 ? '1st' : '2nd'} semester:`);
    for (const e of ACADEMIC_EVENTS.filter((x) => x.semester === sem && x.kind !== 'next_sem')) {
      lines.push(`- ${e.label}: ${rangeText(e)}${e.note ? ` [${e.note}]` : ''}`);
    }
  }
  const next = ACADEMIC_EVENTS.find((e) => e.kind === 'next_sem');
  if (next) lines.push(`- ${next.label}: ${rangeText(next)}`);
  lines.push(
    '1st Sem registration is "As per DTE" (no exact date given). 2nd Sem registration is 15-18 Jan 2027.',
    'The official calendar notice gives only date windows. The paper-wise timetable for MST-II (1st Sem) IS in ORBIT, see below. Any rooms or syllabus are NOT in ORBIT. Never invent it; say it will come from the college and to watch the Notices page.',
    mst2TimetableText(),
    endSemTimetableText() || 'The End-Sem paper-wise timetable has not been published in ORBIT yet.',
    'During MST/End-Sem days the regular lecture timetable may not run as usual. Do not claim lectures are held or cancelled on those days; say the exam window is official and to confirm the daily plan with the department/notice.',
    'The notice says classes commenced 17 Aug 2026, while the ORBIT weekly timetable is effective from 24 Aug 2026. Mention this only if a student asks about it.',
  );
  return lines.join('\n');
}

/** "Next upcoming events" helper used by offline mode. */
export function upcomingEvents(fromKey: string, limit = 3): AcademicEvent[] {
  return ACADEMIC_EVENTS.filter((e) => e.end >= fromKey && e.id !== 's1-reg').slice(0, limit);
}
