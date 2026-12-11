import { BookOpen, ClipboardList, FileCheck2, FileQuestion, FileText, Library, type LucideIcon } from 'lucide-react';
import { UNIT_SECTIONS, subjectKey, type UnitSectionId } from '@/lib/materials/taxonomy';
import { SUBJECT_ICONS, FALLBACK_ICON } from '@/components/library/subjectLook';

// The folders every subject has. Labels come from taxonomy.ts so the student pages and the admin
// upload form can never disagree about what a folder is called.

export interface FolderInfo {
  id: UnitSectionId;
  label: string;
  blurb: string;
  empty: string;
  Icon: LucideIcon;
  palette: number;
}

const LOOK: Record<UnitSectionId, { blurb: string; empty: string; Icon: LucideIcon; palette: number }> = {
  notes: { blurb: 'Handwritten and typed notes', empty: 'No notes yet.', Icon: FileText, palette: 0 },
  assignments: { blurb: 'Tasks and solved answers', empty: 'No assignments yet.', Icon: ClipboardList, palette: 1 },
  pyq: { blurb: 'Old question papers', empty: 'No previous year questions yet.', Icon: FileQuestion, palette: 3 },
  important: { blurb: 'Most asked questions', empty: 'No important questions yet.', Icon: FileCheck2, palette: 4 },
  slides: { blurb: 'Lecture presentations', empty: 'No lecture slides yet.', Icon: BookOpen, palette: 5 },
  reference: { blurb: 'Books, lab manuals and links', empty: 'No reference material yet.', Icon: Library, palette: 6 },
};

export const FOLDERS: FolderInfo[] = UNIT_SECTIONS.map((s) => ({ id: s.id, label: s.label, ...LOOK[s.id] }));

export const folderInfo = (id: string): FolderInfo | null => FOLDERS.find((f) => f.id === id) ?? null;

export const subjectIcon = (subject: string) => SUBJECT_ICONS[subjectKey(subject)] ?? FALLBACK_ICON;
