// Shared (browser + server) names for units, material categories and sections.
// The notes browser, the upload forms and the API all read from this one file.

export const UNITS = [1, 2, 3, 4, 5] as const;
export type UnitNo = (typeof UNITS)[number];

export const SECTION_CHOICES = ['DS-1', 'DS-2', 'Both'] as const;
export type SectionChoice = (typeof SECTION_CHOICES)[number];

// Categories an admin can pick when uploading a Study Material.
// "assignment" is listed so admins find it, but assignments are saved through the
// Assignments page so a question and its solution always stay together (one source of truth).
export const MATERIAL_CATEGORIES = [
  { id: 'notes', label: 'Notes' },
  { id: 'assignment', label: 'Assignment' },
  { id: 'pyq', label: 'Previous Year Paper' },
  { id: 'slides', label: 'Lecture Slides' },
  { id: 'lab_manual', label: 'Lab Manual' },
  { id: 'reference', label: 'Reference Material' },
  { id: 'important', label: 'Important Questions' },
] as const;

export type MaterialCategory = Exclude<(typeof MATERIAL_CATEGORIES)[number]['id'], 'assignment'>;
export const STORED_CATEGORIES: MaterialCategory[] = ['notes', 'pyq', 'slides', 'lab_manual', 'reference', 'important'];

export const categoryName = (id: string) => MATERIAL_CATEGORIES.find((c) => c.id === id)?.label ?? id;

// The sections shown on a unit page, in order. Lab manuals sit with reference material.
export const UNIT_SECTIONS = [
  { id: 'notes', label: 'Notes', categories: ['notes'] },
  { id: 'assignments', label: 'Assignments', categories: [] },
  { id: 'pyq', label: 'Previous Year Questions', categories: ['pyq'] },
  { id: 'important', label: 'Important Questions', categories: ['important'] },
  { id: 'slides', label: 'Lecture Slides', categories: ['slides'] },
  { id: 'reference', label: 'Reference Materials', categories: ['reference', 'lab_manual'] },
] as const;
export type UnitSectionId = (typeof UNIT_SECTIONS)[number]['id'];

export const unitLabel = (unit: number | null | undefined) => (unit ? `Unit ${unit}` : 'Not unit-specific');

export function parseUnit(value: unknown): UnitNo | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? (n as UnitNo) : null;
}

export function parseSection(value: unknown): SectionChoice | null {
  return typeof value === 'string' && (SECTION_CHOICES as readonly string[]).includes(value) ? (value as SectionChoice) : null;
}

// A student sees their own section plus anything made for both. Unknown section: only "both".
export function sectionVisible(itemSection: string | null | undefined, studentSection: string | null | undefined): boolean {
  const s = itemSection || 'Both';
  if (s === 'Both') return true;
  return s === studentSection;
}

// Subjects are free text. Compare them without caring about capital letters or extra spaces.
export const subjectKey = (name: string) => name.replace(/\s+/g, ' ').trim().toLowerCase();

// Known subject names first (so spelling stays tidy), then any other subject found in the data.
export function buildSubjects(known: string[], found: string[]): string[] {
  const map = new Map<string, string>();
  for (const name of [...known, ...found]) {
    const key = subjectKey(name);
    if (key && !map.has(key)) map.set(key, name.replace(/\s+/g, ' ').trim());
  }
  return Array.from(map.values());
}
