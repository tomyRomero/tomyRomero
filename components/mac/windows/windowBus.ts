// Lightweight deep-link bus so windows stay lazily code-split until opened.

let pendingProject: string | null = null;
// null returns to the list
export function requestProjectDetail(title: string | null) {
  pendingProject = title;
  window.dispatchEvent(new CustomEvent('openProjectDetail', { detail: { title } }));
}
export function consumePendingProjectDetail() {
  const value = pendingProject;
  pendingProject = null;
  return value;
}

export function typeInTerminal(command: string) {
  window.dispatchEvent(new CustomEvent('typeInTerminal', { detail: command }));
}

export type ExperienceSection = 'work' | 'education' | 'certs';

let pendingSection: { section: ExperienceSection; pick: number } | null = null;
export function requestExperienceSection(section: ExperienceSection, pick = 0) {
  pendingSection = { section, pick };
  window.dispatchEvent(new Event('openExperienceSection'));
}
export function consumeExperienceSection() {
  const target = pendingSection;
  pendingSection = null;
  return target;
}

let pendingSkill: string | null = null;
export function requestSkill(name: string) {
  pendingSkill = name;
  window.dispatchEvent(new Event('openSkill'));
}
export function consumeSkill() {
  const name = pendingSkill;
  pendingSkill = null;
  return name;
}
