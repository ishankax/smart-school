// Structure shared by all three languages: which pages exist, their icons, pictures and order.
// Words live in src/i18n/<lang>.ts; this file never holds user-facing text.
export const LANGS = ['si', 'en', 'ta'] as const;
export type Lang = (typeof LANGS)[number];
export const LOCALE: Record<Lang, string> = { si: 'si-LK', en: 'en-LK', ta: 'ta-LK' };
export const ORIGIN = 'https://eschool.edu.lk';
export const APP = '/app/';

/** Feature pages, in menu order. `photo` and `screen` are file names (no extension) in src/assets/. */
export const FEATURES = [
  { slug: 'library', icon: 'ph:books-duotone', photo: 'library', screen: 'library', tone: 'teal' },
  { slug: 'lessons', icon: 'ph:chalkboard-teacher-duotone', photo: 'lessons', screen: 'lesson', tone: 'indigo' },
  { slug: 'curriculum', icon: 'ph:tree-structure-duotone', photo: 'curriculum', screen: 'curriculum', tone: 'teal' },
  { slug: 'games', icon: 'ph:game-controller-duotone', photo: 'games', screen: 'games', tone: 'orange' },
  { slug: 'practice', icon: 'ph:exam-duotone', photo: 'practice', screen: 'practice', tone: 'indigo' },
  { slug: 'papers', icon: 'ph:files-duotone', photo: 'papers', screen: 'papers', tone: 'sun' },
  { slug: 'labs', icon: 'ph:flask-duotone', photo: 'labs', screen: 'labs', tone: 'green' },
  { slug: 'explore', icon: 'ph:globe-hemisphere-east-duotone', photo: 'explore', screen: 'explore', tone: 'teal' },
  { slug: 'smartboard', icon: 'ph:projector-screen-chart-duotone', photo: 'smartboard', screen: 'smartboard', tone: 'indigo' },
  { slug: 'teachers', icon: 'ph:clipboard-text-duotone', photo: 'teachers', screen: 'teacher', tone: 'teal' },
  { slug: 'parents', icon: 'ph:users-three-duotone', photo: 'parents', screen: 'parent', tone: 'orange' },
  { slug: 'schools', icon: 'ph:buildings-duotone', photo: 'schools', screen: 'school', tone: 'sun' },
  { slug: 'safety', icon: 'ph:shield-check-duotone', photo: 'safety', screen: 'settings', tone: 'green' },
  { slug: 'languages', icon: 'ph:translate-duotone', photo: 'languages', screen: 'themes', tone: 'indigo' },
  { slug: 'mobile', icon: 'ph:device-mobile-duotone', photo: 'mobile', screen: 'phone', tone: 'teal' },
] as const;
export type FeatureSlug = (typeof FEATURES)[number]['slug'];

/** Role pages, with the features each one leads with. */
export const ROLES = [
  { slug: 'students', icon: 'ph:backpack-duotone', photo: 'students', features: ['lessons', 'games', 'practice', 'labs', 'explore', 'papers'] },
  { slug: 'parents', icon: 'ph:heart-duotone', photo: 'parents', features: ['parents', 'library', 'papers', 'safety', 'languages', 'mobile'] },
  { slug: 'teachers', icon: 'ph:chalkboard-duotone', photo: 'teachers', features: ['teachers', 'curriculum', 'smartboard', 'library', 'labs', 'lessons'] },
  { slug: 'schools', icon: 'ph:graduation-cap-duotone', photo: 'schools', features: ['schools', 'teachers', 'safety', 'curriculum', 'smartboard', 'parents'] },
] as const;
export type RoleSlug = (typeof ROLES)[number]['slug'];

export const HELP = ['start', 'child-account', 'link-child', 'teacher-class', 'school-join', 'payments', 'emails', 'delete-account', 'slow-internet'] as const;
export type HelpSlug = (typeof HELP)[number];

export const LEGAL = ['privacy', 'terms', 'child-safety', 'cookies'] as const;
export type LegalSlug = (typeof LEGAL)[number];

/** Grades shown on the home page catalogue strip (primary first; the library also holds Grades 6 to 13). */
export const GRADES = [1, 2, 3, 4, 5] as const;

/** Counts on live D1 (13 Dec 2026), rounded down. The /learn pages show exact live numbers. */
export const COUNTS = { documents: 9000, papers: 7000, units: 4000, videos: 400, syllabi: 380, lessons: 8000 };
