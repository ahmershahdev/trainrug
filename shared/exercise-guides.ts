import { z } from "zod";
import { exerciseSchema, type Exercise } from "./domain";
import content from "./exercise-guide-content.json" with { type: "json" };

const techniquePhaseSchema = z.object({
  title: z.string().min(1),
  cue: z.string().min(1),
  image: z.enum(["start", "work"]),
});
const guideSchema = exerciseSchema
  .pick({ name: true, group: true, equipment: true })
  .extend({
    pattern: z.string().min(1),
    summary: z.string().min(1),
    primary: z.array(z.string()).min(1),
    supporting: z.array(z.string()).min(1),
    phases: z.array(techniquePhaseSchema).length(3),
    formChecks: z.array(z.string()).min(1),
    commonMistakes: z
      .array(z.object({ mistake: z.string(), correction: z.string() }))
      .min(1),
    easier: z.string().min(1),
    harder: z.string().min(1),
    practice: z.string().min(1),
    reference: z.object({ label: z.string().min(1), url: z.url() }),
    layout: z.enum(["vertical", "horizontal"]),
  });

export type TechniquePhase = z.infer<typeof techniquePhaseSchema>;
export type ExerciseGuide = z.infer<typeof guideSchema>;
export const exerciseGuides = z.record(z.string(), guideSchema).parse(content);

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
  const guide = exerciseGuides[exerciseSlug(exercise.name)];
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
