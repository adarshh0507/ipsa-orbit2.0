import type { Section } from '../../types';

// What the browser sends to /api/ipsi. The notices, assignments, notes and faculty details live in the
// browser (orbitStore), so the browser packs the part IPSI needs and the server checks it before use.
// The timetable, the calendar and "what time is it" are NOT trusted from the browser: the server
// works those out itself.

export interface IpsiImage {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  /** Base64, without the "data:...;base64," prefix */
  data: string;
}

export interface IpsiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  /** A photo of a question. Only student messages carry one, and only the newest is kept. */
  image?: IpsiImage;
}

export interface IpsiNotice {
  title: string;
  category: string;
  date: string;
  description: string;
  priority: string;
  pinned: boolean;
}

export interface IpsiAssignment {
  title: string;
  subject: string;
  faculty: string;
  dueIso: string;
  priority: string;
  description: string;
  maxMarks?: number;
  submitted: boolean;
}

export interface IpsiResource {
  title: string;
  subject: string;
  type: string;
  unit?: string;
  faculty: string;
  section: string;
}

export interface IpsiFaculty {
  name: string;
  title: string;
  department: string;
  email: string;
  cabin: string;
  officeHours: string;
  teaches: string[];
}

export interface IpsiPolicy {
  title: string;
  category: string;
  text: string;
}

export interface IpsiClientData {
  section: Section;
  studentName: string;
  holidays: { date: string; reason: string }[];
  notices: IpsiNotice[];
  assignments: IpsiAssignment[];
  resources: IpsiResource[];
  faculty: IpsiFaculty[];
  policies: IpsiPolicy[];
  labs: { name: string; location: string; faculty: string }[];
}

export interface IpsiRequestBody {
  messages: IpsiChatMessage[];
  data: IpsiClientData;
}

export const IPSI_LIMITS = {
  maxMessages: 16, // how much of the conversation is sent to the model
  maxMessageChars: 4000,
  maxImageChars: 2_000_000, // base64 length of one photo, about 1.5 MB
  maxTextBytes: 120_000, // everything in the request apart from the photo
  maxBodyBytes: 2_120_000,
} as const;

// ---------------------------------------------------------------------------------------------
// Checking what arrives from the browser
// ---------------------------------------------------------------------------------------------

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max).trim() : '');
const bool = (v: unknown): boolean => v === true;
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : {};

const IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];

function sanitizeImage(raw: unknown): IpsiImage | undefined {
  const { mimeType, data } = obj(raw);
  if (typeof mimeType !== 'string' || !IMAGE_TYPES.includes(mimeType)) return undefined;
  if (typeof data !== 'string' || !data || data.length > IPSI_LIMITS.maxImageChars) return undefined;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return undefined;
  return { mimeType: mimeType as IpsiImage['mimeType'], data };
}

export function sanitizeMessages(raw: unknown): IpsiChatMessage[] | null {
  const out: IpsiChatMessage[] = [];
  for (const item of list(raw, 200)) {
    const m = obj(item);
    const role = m.role === 'assistant' ? 'assistant' : m.role === 'user' ? 'user' : null;
    const content = str(m.content, IPSI_LIMITS.maxMessageChars);
    if (!role || !content) continue;
    const image = role === 'user' ? sanitizeImage(m.image) : undefined;
    out.push(image ? { role, content, image } : { role, content });
  }
  const recent = out.slice(-IPSI_LIMITS.maxMessages);
  // The model needs the conversation to start with the student and end with the student.
  while (recent.length && recent[0].role !== 'user') recent.shift();
  if (!recent.length || recent[recent.length - 1].role !== 'user') return null;
  // Two messages from the same side in a row are merged (this can happen after a failed reply).
  const merged: IpsiChatMessage[] = [];
  for (const m of recent) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) {
      last.content = `${last.content}\n\n${m.content}`.slice(0, IPSI_LIMITS.maxMessageChars);
      if (m.image) last.image = m.image;
    } else merged.push({ ...m });
  }
  // One photo per request: the newest one, so follow-up questions about it still work.
  let kept = false;
  for (let i = merged.length - 1; i >= 0; i--) {
    if (kept) delete merged[i].image;
    else if (merged[i].image) kept = true;
  }
  return merged;
}

export function sanitizeClientData(raw: unknown): IpsiClientData {
  const d = obj(raw);
  const section: Section = d.section === 'DS-2' ? 'DS-2' : 'DS-1';

  return {
    section,
    studentName: str(d.studentName, 60),
    holidays: list(d.holidays, 120)
      .map((h) => ({ date: str(obj(h).date, 10), reason: str(obj(h).reason, 120) }))
      .filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.date)),
    notices: list(d.notices, 12).map((n) => {
      const o = obj(n);
      return {
        title: str(o.title, 160),
        category: str(o.category, 30),
        date: str(o.date, 30),
        description: str(o.description, 600),
        priority: str(o.priority, 12),
        pinned: bool(o.pinned),
      };
    }),
    assignments: list(d.assignments, 25).map((a) => {
      const o = obj(a);
      return {
        title: str(o.title, 160),
        subject: str(o.subject, 60),
        faculty: str(o.faculty, 80),
        dueIso: str(o.dueIso, 40),
        priority: str(o.priority, 12),
        description: str(o.description, 400),
        maxMarks: typeof o.maxMarks === 'number' && Number.isFinite(o.maxMarks) ? o.maxMarks : undefined,
        submitted: bool(o.submitted),
      };
    }),
    resources: list(d.resources, 40).map((r) => {
      const o = obj(r);
      return {
        title: str(o.title, 180),
        subject: str(o.subject, 60),
        type: str(o.type, 30),
        unit: str(o.unit, 40) || undefined,
        faculty: str(o.faculty, 80),
        section: str(o.section, 8),
      };
    }),
    faculty: list(d.faculty, 20).map((f) => {
      const o = obj(f);
      return {
        name: str(o.name, 80),
        title: str(o.title, 80),
        department: str(o.department, 80),
        email: str(o.email, 100),
        cabin: str(o.cabin, 100),
        officeHours: str(o.officeHours, 100),
        teaches: list(o.teaches, 10).map((t) => str(t, 60)).filter(Boolean),
      };
    }),
    policies: list(d.policies, 8).map((p) => {
      const o = obj(p);
      return { title: str(o.title, 160), category: str(o.category, 60), text: str(o.text, 1800) };
    }),
    labs: list(d.labs, 10).map((l) => {
      const o = obj(l);
      return { name: str(o.name, 100), location: str(o.location, 100), faculty: str(o.faculty, 120) };
    }),
  };
}
