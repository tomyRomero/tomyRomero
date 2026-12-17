// Lightweight deep-link bus so windows stay lazily code-split until opened.

let pendingProject: string | null = null;
export function requestProjectDetail(title: string) {
  pendingProject = title;
  window.dispatchEvent(new CustomEvent('openProjectDetail', { detail: { title } }));
}
export function consumePendingProjectDetail() {
  const value = pendingProject;
  pendingProject = null;
  return value;
}

export type ExperienceSection = 'work' | 'education' | 'certs';

let pendingSection: ExperienceSection | null = null;
export function requestExperienceSection(section: ExperienceSection) {
  pendingSection = section;
  window.dispatchEvent(new Event('openExperienceSection'));
}
export function consumeExperienceSection() {
  const section = pendingSection;
  pendingSection = null;
  return section;
}
