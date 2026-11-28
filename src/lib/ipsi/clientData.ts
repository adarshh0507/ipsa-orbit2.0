import { INITIAL_LABS, orbitStore } from '../store';
import type { Section } from '../../types';
import type { IpsiClientData } from './types';

// Packs what IPSI needs to know about this student's college life into one object. It is read from the
// same store as the rest of the app, at the moment the student sends a message, so a notice the admin
// added a minute ago is already included.

export function collectIpsiData(section: Section, studentName: string, userId?: string): IpsiClientData {
  const subjects = orbitStore.getSubjects();
  const faculty = orbitStore.getFaculty();
  const mappings = orbitStore.getFacultyMappings();
  const submitted = new Set(
    orbitStore
      .getStudentAssignments()
      .filter((s) => s.status === 'submitted' && (!userId || s.student_id === userId))
      .map((s) => s.assignment_id),
  );

  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name ?? '';
  const facultyName = (id: string) => faculty.find((f) => f.id === id)?.name ?? '';
  const inSection = (s: Section | 'Both') => s === 'Both' || s === section;

  return {
    section,
    studentName,
    holidays: orbitStore.getHolidays().map((h) => ({ date: h.date, reason: h.reason })),
    notices: orbitStore
      .getAnnouncements()
      .filter((a) => inSection(a.target_section))
      .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.created_at.localeCompare(a.created_at))
      .map((a) => ({
        title: a.title,
        category: a.category,
        date: a.date,
        description: a.description,
        priority: a.priority,
        pinned: a.is_pinned,
      })),
    assignments: orbitStore
      .getAssignments()
      .filter((a) => a.is_published && inSection(a.section))
      .map((a) => ({
        title: a.title,
        subject: subjectName(a.subject_id),
        faculty: facultyName(a.faculty_id),
        dueIso: a.due_date,
        priority: a.priority,
        description: a.description,
        maxMarks: a.max_marks,
        submitted: submitted.has(a.id),
      })),
    resources: orbitStore
      .getResources()
      .filter((r) => r.is_published && inSection(r.section))
      .map((r) => ({
        title: r.title,
        subject: subjectName(r.subject_id),
        type: r.resource_type.replace(/_/g, ' '),
        unit: r.unit_or_module,
        faculty: facultyName(r.faculty_id),
        section: r.section,
      })),
    faculty: faculty.map((f) => ({
      name: f.name,
      title: f.title,
      department: f.department,
      email: f.email,
      cabin: f.cabin,
      officeHours: f.office_hours,
      teaches: mappings
        .filter((m) => m.faculty_id === f.id && m.section === section)
        .map((m) => subjectName(m.subject_id))
        .filter(Boolean),
    })),
    policies: orbitStore
      .getKnowledgeDocs()
      .filter((k) => k.is_published && inSection(k.section))
      .map((k) => ({ title: k.title, category: k.category, text: k.extracted_text })),
    labs: INITIAL_LABS.map((l) => ({ name: l.name, location: l.location, faculty: l.faculty })),
  };
}
