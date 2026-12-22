import type { Exercise, Profile, Workspace } from "../shared/domain";

// Synthetic supervision encodes catalog relevance. No real fitness outcomes or personal data are used.
const focuses: Profile["focus"][] = [
  "Build strength",
  "Improve endurance",
  "Stay active",
  "Improve mobility",
];
const groups: Exercise["group"][] = [
  "Lower body",
  "Upper body",
  "Core",
  "Cardio",
];
const preferences: Record<
  Profile["focus"],
  Record<Exercise["group"], number>
> = {
  "Build strength": {
    "Lower body": 0.95,
    "Upper body": 0.9,
    Core: 0.67,
    Cardio: 0.28,
  },
  "Improve endurance": {
    "Lower body": 0.58,
    "Upper body": 0.38,
    Core: 0.63,
    Cardio: 0.96,
  },
  "Stay active": {
    "Lower body": 0.76,
    "Upper body": 0.69,
    Core: 0.72,
    Cardio: 0.85,
  },
  "Improve mobility": {
    "Lower body": 0.82,
    "Upper body": 0.59,
    Core: 0.91,
    Cardio: 0.5,
  },
};
type Example = { x: number[]; y: number };
const sigmoid = (x: number) =>
  1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x))));
const predict = (weights: number[], x: number[]) =>
  sigmoid(weights.reduce((n, weight, i) => n + weight * x[i], 0));
function fit(samples: Example[]) {
  const weights = Array(samples[0].x.length).fill(0) as number[];
  for (let epoch = 0; epoch < 180; epoch++) {
    const gradient = weights.map(() => 0);
    for (const { x, y } of samples) {
      const residual = predict(weights, x) - y;
      for (let i = 0; i < weights.length; i++) gradient[i] += residual * x[i];
    }
    for (let i = 0; i < weights.length; i++)
      weights[i] -= (0.65 * gradient[i]) / samples.length;
  }
  return weights;
}
function features(
  focus: Profile["focus"],
  group: Exercise["group"],
  advanced: boolean,
  equipment: boolean,
) {
  return [
    1,
    ...focuses.flatMap((f) =>
      groups.map((g) => Number(focus === f && group === g)),
    ),
    Number(advanced),
    Number(equipment),
  ];
}
function examples() {
  const train: Example[] = [];
  const test: Example[] = [];
  for (const focus of focuses)
    for (const group of groups)
      for (const advanced of [false, true])
        for (const equipment of [false, true]) {
          const relevance = Math.max(
            0.02,
            Math.min(
              0.98,
              preferences[focus][group] -
                (advanced ? 0.12 : 0) -
                (equipment && focus === "Stay active" ? 0.08 : 0),
            ),
          );
          for (let i = 0; i < 20; i++) {
            const sample = {
              x: features(focus, group, advanced, equipment),
              y: Number((i + 0.5) / 20 < relevance),
            };
            (i % 5 === 4 ? test : train).push(sample);
          }
        }
  return { train, test };
}
const data = examples();
const weights = fit(data.train);
function engagementExamples() {
  const train: Example[] = [];
  const test: Example[] = [];
  for (let gap = 0; gap <= 7; gap++)
    for (let target = 1; target <= 7; target++)
      for (let count = 0; count <= target; count++) {
        const x = [1, gap / 7, Math.min(count / target, 1), target / 7];
        const y = Number(gap >= 3 && count < target);
        ((gap + target + count) % 5 === 0 ? test : train).push({ x, y });
      }
  return { train, test };
}
const engagementData = engagementExamples();
const engagementWeights = fit(engagementData.train);
export function modelEvaluation() {
  const correct = data.test.filter(
    ({ x, y }) => Number(predict(weights, x) >= 0.5) === y,
  ).length;
  const baseline = data.test.filter(({ y }) => y === 1).length;
  return {
    trainingExamples: data.train.length,
    evaluationExamples: data.test.length,
    syntheticAccuracy: correct / data.test.length,
    alwaysPositiveBaseline: baseline / data.test.length,
    engagement: {
      trainingExamples: engagementData.train.length,
      evaluationExamples: engagementData.test.length,
      syntheticAccuracy:
        engagementData.test.filter(
          ({ x, y }) => Number(predict(engagementWeights, x) >= 0.5) === y,
        ).length / engagementData.test.length,
    },
    provenance:
      "Deterministic synthetic exercise relevance examples; no clinical or real-world performance evaluation.",
  };
}
export function engagementReminder(workspace: Workspace, date: string) {
  if (!workspace.records.workouts.length) return { show: false };
  const now = Date.parse(date);
  const past = workspace.records.workouts.filter((w) => w.date <= date);
  if (!past.length) return { show: false };
  const days = Math.min(
    7,
    Math.max(
      0,
      (now - Math.max(...past.map((w) => Date.parse(w.date)))) / 86400000,
    ),
  );
  const weekly = past.filter(
    (w) => now - Date.parse(w.date) < 7 * 86400000,
  ).length;
  const target = workspace.profile.weeklyTarget;
  const show =
    weekly < target &&
    days >= 2 &&
    predict(engagementWeights, [
      1,
      days / 7,
      Math.min(weekly / target, 1),
      target / 7,
    ]) >= 0.5;
  return { show };
}
export function buildRoutine(
  profile: Profile,
  group: string,
  catalog: Exercise[],
) {
  const pool = catalog.filter(
    (e) =>
      (profile.experience !== "Beginner" || e.level === "Beginner") &&
      (profile.experience === "Advanced" || e.level !== "Advanced") &&
      (group === "Full body" || group === e.group),
  );
  const ranked = [...pool].sort((a, b) => score(b) - score(a));
  function score(exercise: Exercise) {
    return predict(
      weights,
      features(
        profile.focus,
        exercise.group,
        exercise.level !== "Beginner",
        !["None", "Bodyweight"].includes(exercise.equipment),
      ),
    );
  }
  // A full-body draft preserves movement variety before filling remaining slots by relevance.
  const selected =
    group === "Full body"
      ? groups
          .flatMap((g) => ranked.find((e) => e.group === g) ?? [])
          .slice(0, 4)
      : [];
  for (const exercise of ranked)
    if (selected.length < 5 && !selected.includes(exercise))
      selected.push(exercise);
  return {
    name: `${group} foundations`,
    description: `Draft ranked from your ${profile.focus.toLowerCase()} focus and ${profile.experience.toLowerCase()} experience. Review the movements, start comfortably and adjust to your ability.`,
    days: Math.min(profile.weeklyTarget, 4),
    exercises: selected.map((e) => e.name),
  };
}
