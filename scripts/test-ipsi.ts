// Run with:  npx tsx scripts/test-ipsi.ts
// Checks the date and timetable engine behind IPSI. "Today" is fixed to Saturday 28 Nov 2026.
import assert from 'node:assert/strict';
import {
  calendarLookupText,
  describeDate,
  factsToText,
  parseDatesFromText,
  weeklyTimetableText,
} from '../src/lib/ipsi/calendar';
import { buildStableSystem } from '../src/lib/ipsi/prompt';
import { localAnswer } from '../src/lib/ipsi/localAnswer';

const TODAY = '2026-11-28';
let passed = 0;

function check(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (err) {
    console.error(`  FAIL ${name}\n       ${(err as Error).message}`);
    process.exitCode = 1;
  }
}

const keys = (text: string) => parseDatesFromText(text, TODAY).map((d) => d.key);

console.log('Date parsing');
const cases: [string, string[]][] = [
  ['aaj kaunsi classes hain?', ['2026-11-28']],
  ["what's today's timetable", ['2026-11-28']],
  ['kal ka timetable batao', ['2026-11-29']],
  ['kal kya tha?', ['2026-11-27']],
  ['tomorrow', ['2026-11-29']],
  ['yesterday ki classes', ['2026-11-27']],
  ['parso kaun sa din hai', ['2026-11-30']],
  ['day after tomorrow classes', ['2026-11-30']],
  ['15 December ko kaun sa din hai', ['2026-12-15']],
  ['15th dec ko kya hai', ['2026-12-15']],
  ['dec 15 2026', ['2026-12-15']],
  ['15/12/2026 ko class hai kya', ['2026-12-15']],
  ['15-12-2026', ['2026-12-15']],
  ['15/12', ['2026-12-15']],
  ['2026-12-15', ['2026-12-15']],
  ['25 disambar', ['2026-12-25']],
  ['५ दिसंबर को क्या है', ['2026-12-05']],
  ['26 जनवरी को क्लास है?', ['2027-01-26']],
  ['5 jan', ['2027-01-05']],
  ['20 nov ko kya tha', ['2026-11-20']],
  ['monday ko kya hai', ['2026-11-30']],
  ['agle somvar ki class', ['2026-11-30']],
  ['next saturday', ['2026-12-05']],
  ['next friday', ['2026-12-04']],
  ['pichle shukravar', ['2026-11-27']],
  ['mangalvar ko lab hai?', ['2026-12-01']],
  ['बुधवार को कौन सी क्लास है', ['2026-12-02']],
  ['25 tarikh ko kya hai', ['2026-12-25']],
  ['30 tarikh', ['2026-11-30']],
  ['what is on 1 jan 2027', ['2027-01-01']],
  // things that must NOT be read as dates
  ['unit 5-6 ke notes', []],
  ['9.45 baje class hai', []],
  ['I have 5 questions on the topic', []],
  ['explain eigenvalues', []],
  ['Monday and Friday timetable', ['2026-11-30', '2026-12-04']],
];
for (const [text, expected] of cases) {
  check(JSON.stringify(text), () => assert.deepEqual(keys(text), expected));
}

console.log('\nWeekdays are computed independently and compared');
for (const key of ['2026-08-24', '2026-11-28', '2026-12-15', '2027-01-26', '2027-03-08']) {
  check(`weekday of ${key}`, () => {
    const expected = new Date(`${key}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    assert.equal(describeDate(key, 'DS-1', [], TODAY).weekday, expected);
  });
}

console.log('\nClasses per day');
check('DS-1 Monday 30 Nov: LA, O&MP (+tutorial), EG, activity Training', () => {
  const f = describeDate('2026-11-30', 'DS-1', [], TODAY);
  assert.equal(f.status, 'classes');
  assert.equal(f.blocks[0].periods[0].title, 'Linear Algebra');
  assert.equal(f.blocks[1].periods.length, 2);
  assert.equal(f.blocks[1].periods[1].kind, 'tutorial');
  assert.equal(f.blocks[2].periods[0].title, 'Engineering Graphics');
  assert.equal(f.activity, 'Training');
});
check('DS-2 Monday differs from DS-1 (BCE first)', () => {
  assert.equal(describeDate('2026-11-30', 'DS-2', [], TODAY).blocks[0].periods[0].title, 'Basic Civil Engineering');
});
check('Saturday 28 Nov is a remedial day', () => {
  const f = describeDate(TODAY, 'DS-1', [], TODAY);
  assert.equal(f.status, 'classes');
  assert.equal(f.relative, 'today');
  assert.ok(f.blocks.every((b) => b.periods[0].kind === 'remedial'));
});
check('Sunday has no classes', () => assert.equal(describeDate('2026-11-29', 'DS-1', [], TODAY).status, 'sunday'));
check('Admin holiday overrides a working day', () => {
  const f = describeDate('2026-12-15', 'DS-1', [{ date: '2026-12-15', reason: 'Fest day' }], TODAY);
  assert.equal(f.status, 'holiday');
  assert.equal(f.reason, 'Fest day');
});
check('Before 24 Aug 2026 there is no timetable', () =>
  assert.equal(describeDate('2026-08-10', 'DS-1', [], TODAY).status, 'before_start'));
check('Lab rooms come through', () => {
  const f = describeDate('2026-12-02', 'DS-1', [], TODAY); // Wednesday
  const lab = f.blocks[2].periods[0];
  assert.equal(lab.kind, 'lab');
  assert.equal(lab.room, 'O-406');
});

console.log('\nReference tables for the prompt');
check('calendar lookup lists Dec 2026 Tuesdays 1,8,15,22,29', () =>
  assert.match(calendarLookupText(), /December 2026: .*Tue 1,8,15,22,29/));
check('weekly timetable mentions all six days', () => {
  const t = weeklyTimetableText('DS-1');
  for (const d of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']) assert.ok(t.includes(`- ${d}:`));
});

console.log('\nOfficial academic calendar (IES notice 2026-27)');
check('MST-I is Thu 22 to Sat 24 Oct 2026, day 1 of 3 on 22 Oct', () => {
  const f = describeDate('2026-10-22', 'DS-1', [], TODAY);
  assert.equal(f.weekday, 'Thursday');
  assert.equal(f.exams?.[0].dayNo, 1);
  assert.equal(f.exams?.[0].totalDays, 3);
  assert.equal(describeDate('2026-10-24', 'DS-2', [], TODAY).exams?.[0].dayNo, 3);
  assert.equal(describeDate('2026-10-25', 'DS-1', [], TODAY).exams?.length, 0);
});
check('MST-II 9-11 Dec 2026 (Wed-Fri), End Sem 22 Dec 2026 (Tue)', () => {
  assert.equal(describeDate('2026-12-09', 'DS-1', [], TODAY).weekday, 'Wednesday');
  assert.equal(describeDate('2026-12-11', 'DS-1', [], TODAY).exams?.length, 1);
  const e = describeDate('2026-12-22', 'DS-1', [], TODAY);
  assert.equal(e.weekday, 'Tuesday');
  assert.match(e.exams![0].label, /End Semester/);
});
check('2nd Sem dates: 18 Jan 2027 Mon, MST 3-5 Mar, 22-24 Apr, End Sem 4 May, 3rd sem 1 Jul', () => {
  assert.match(factsToText(describeDate('2027-01-18', 'DS-1', [], TODAY)), /2nd Sem commencement/);
  assert.equal(describeDate('2027-03-04', 'DS-1', [], TODAY).exams?.[0].dayNo, 2);
  assert.equal(describeDate('2027-04-24', 'DS-1', [], TODAY).weekday, 'Saturday');
  assert.equal(describeDate('2027-05-04', 'DS-1', [], TODAY).exams?.length, 1);
  assert.equal(describeDate('2027-07-01', 'DS-1', [], TODAY).exams?.length, 1);
});
check('academic calendar text goes into the stable prompt', () => {
  const t = buildStableSystem();
  assert.match(t, /MST-I.*Thu 22 Oct 2026 to Sat 24 Oct 2026/);
  assert.match(t, /NOT in ORBIT yet/);
});
check('offline mode answers "MST kab hai"', () => {
  const r = localAnswer('MST kab hai?', { section: 'DS-1', holidays: [], nowMs: Date.parse('2026-11-29T05:00:00Z') });
  assert.match(r.text, /22 Oct 2026/);
  assert.match(r.text, /Mon 18 Jan 2027|18 Jan 2027/);
});

console.log('\nSample output');
console.log(factsToText(describeDate('2026-12-02', 'DS-1', [], TODAY)));
console.log(`\n${passed} checks passed${process.exitCode ? ', some FAILED' : ''}`);
