import type { Exercise } from "./domain";
import content from "./exercise-guide-content.json" with { type: "json" };

export type TechniquePhase = {
  title: string;
  cue: string;
  image: "start" | "work";
};
export type ExerciseGuide = {
  name: string;
  group: Exercise["group"];
  equipment: string;
  pattern: string;
  summary: string;
  primary: string[];
  supporting: string[];
  phases: TechniquePhase[];
  formChecks: string[];
  commonMistakes: { mistake: string; correction: string }[];
  easier: string;
  harder: string;
  practice: string;
  reference: { label: string; url: string };
  layout: "vertical" | "horizontal";
};

// Checked-in editorial data is verified against the exercise catalogue and
// media files in the integration suite, without loading Zod on public pages.
export const exerciseGuides = content as Record<string, ExerciseGuide>;

export function exerciseSlug(name: string) {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return (
    slug ||
    `exercise-${Array.from(name)
      .map((char) => char.codePointAt(0)!.toString(16))
      .join("-")}`
  );
}
const nameToken = (name: string) =>
  Array.from(name)
    .map((char) => char.codePointAt(0)!.toString(16))
    .join("-");
export function routeSlug(
  exercise: Pick<Exercise, "name">,
  items: Exercise[] = [],
) {
  const slug = exerciseSlug(exercise.name);
  return items.filter((item) => exerciseSlug(item.name) === slug).length > 1
    ? `${slug}~${nameToken(exercise.name)}`
    : slug;
}
export function exercisePath(
  exercise: Pick<Exercise, "name">,
  items: Exercise[] = [],
) {
  return `/exercises/${encodeURIComponent(routeSlug(exercise, items))}`;
}
export function findExercise(items: Exercise[], slug: string) {
  return items.find((exercise) => routeSlug(exercise, items) === slug);
}
export function guideFor(exercise: Exercise) {
  const slug = exerciseSlug(exercise.name);
  if (!Object.hasOwn(exerciseGuides, slug)) return null;
  const guide = exerciseGuides[slug];
  return guide &&
    guide.name.toLowerCase() === exercise.name.toLowerCase() &&
    guide.group === exercise.group &&
    guide.equipment === exercise.equipment
    ? guide
    : null;
}
export function mediaFor(exercise: Exercise) {
  if (!guideFor(exercise)) return null;
  const slug = exerciseSlug(exercise.name);
  return {
    video: `/exercise-media/${slug}.mp4`,
    poster: `/exercise-media/${slug}.webp`,
    captions: `/exercise-media/${slug}.vtt`,
    duration: 14,
  };
}
