/** Colours given to courses (in order). Chosen to read well on the dark background. */
export const COURSE_COLORS = ['#d4af37', '#9b6bff', '#38bdf8', '#f472b6', '#34d399', '#fb923c', '#a3e635', '#f87171', '#22d3ee', '#c084fc']

export function nextCourseColor(used: string[]): string {
  return COURSE_COLORS.find((c) => !used.includes(c)) ?? COURSE_COLORS[used.length % COURSE_COLORS.length]
}
