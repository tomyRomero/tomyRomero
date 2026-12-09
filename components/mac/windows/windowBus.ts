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

let pendingSkillCat: string | null = null;
export function requestSkillCategory(cat: string) {
  pendingSkillCat = cat;
  window.dispatchEvent(new CustomEvent('openSkillCategory', { detail: { cat } }));
}
export function consumePendingSkillCategory() {
  const value = pendingSkillCat;
  pendingSkillCat = null;
  return value;
}
