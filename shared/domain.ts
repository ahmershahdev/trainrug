import { z } from "zod";
import { localDate } from "./date";
export { today } from "./date";

export const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) =>
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    "Enter a valid date",
  );
export const text = (max = 120) => z.string().trim().min(1).max(max);
const number = (max: number, min = 0) => z.number().finite().min(min).max(max);
export const role = z.enum(["member", "trainer", "admin"]);
export type Role = z.infer<typeof role>;
export const profileSchema = z
  .object({
    name: text(70),
    focus: z.enum([
      "Build strength",
      "Improve endurance",
      "Stay active",
      "Improve mobility",
    ]),
    experience: z.enum(["Beginner", "Intermediate", "Advanced"]),
    weeklyTarget: z.number().int().min(1).max(7),
    waterTarget: z.number().int().min(500).max(6000),
    consent: z.boolean(),
    trainerEmail: z.union([z.email().max(254), z.literal("")]),
  })
  .strict();
export const schemas = {
  workouts: z
    .object({
      name: text(),
      date,
      duration: number(360, 1),
      scheduleId: z
        .string()
        .regex(/^[a-zA-Z0-9-]{1,100}$/)
        .optional(),
      sets: z
        .array(
          z
            .object({
              exercise: text(),
              reps: z.number().int().min(1).max(200),
              weight: number(1000),
              count: z.number().int().min(1).max(30),
            })
            .strict(),
        )
        .min(1)
        .max(30),
      notes: z.string().trim().max(500),
    })
    .strict(),
  nutrition: z
    .object({
      name: text(),
      date,
      calories: number(10000),
      protein: number(500),
      carbs: number(1000),
      fat: number(500),
      meal: z.enum(["Breakfast", "Lunch", "Dinner", "Snack"]),
    })
    .strict(),
  hydration: z
    .object({ date, amount: z.number().int().min(1).max(3000) })
    .strict(),
  recovery: z
    .object({
      date,
      hours: number(24, 0.1),
      quality: z.enum(["Poor", "Fair", "Good", "Excellent"]),
    })
    .strict(),
  progress: z
    .object({ date, weight: number(500, 1), notes: z.string().trim().max(500) })
    .strict(),
  goals: z
    .object({
      name: text(),
      target: number(100000, 1),
      current: number(100000),
      unit: text(24),
      deadline: date,
    })
    .strict(),
  plans: z
    .object({
      name: text(),
      description: text(1000),
      exercises: z.array(text()).min(1).max(30),
      days: z.number().int().min(1).max(7),
    })
    .strict(),
  habits: z.object({ name: text(), date, done: z.boolean() }).strict(),
  schedule: z
    .object({ name: text(), date, notes: z.string().trim().max(500) })
    .strict(),
  feedback: z.object({ subject: text(), message: text(1500) }).strict(),
};
export type Kind = keyof typeof schemas;
export type Row<K extends Kind> = z.infer<(typeof schemas)[K]> & {
  id: string;
  updatedAt: string;
};
export type Records = { [K in Kind]: Row<K>[] };
export type Profile = z.infer<typeof profileSchema>;
export type Workspace = { profile: Profile; records: Records; version: number };
export type User = {
  id: string;
  email: string;
  role: Role;
  demo: boolean;
  verified: boolean;
};
export const kinds = Object.keys(schemas) as Kind[];
export const emptyRecords = (): Records => ({
  workouts: [],
  nutrition: [],
  hydration: [],
  recovery: [],
  progress: [],
  goals: [],
  plans: [],
  habits: [],
  schedule: [],
  feedback: [],
});
export const defaultProfile = (name: string): Profile => ({
  name,
  focus: "Build strength",
  experience: "Beginner",
  weeklyTarget: 4,
  waterTarget: 2200,
  consent: false,
  trainerEmail: "",
});

export const exerciseSchema = z
  .object({
    name: text(90),
    group: z.enum(["Lower body", "Upper body", "Core", "Cardio"]),
    equipment: text(60),
    level: z.enum(["Beginner", "Intermediate", "Advanced"]),
    instruction: text(1200),
  })
  .strict();
export type Exercise = z.infer<typeof exerciseSchema>;
export const exercises: Exercise[] = [
  {
    name: "Goblet squat",
    group: "Lower body",
    equipment: "Dumbbell",
    level: "Beginner",
    instruction:
      "Hold a weight close to your chest. Sit between your hips, keep your knees tracking over your toes, then stand.",
  },
  {
    name: "Push-up",
    group: "Upper body",
    equipment: "Bodyweight",
    level: "Beginner",
    instruction:
      "Keep your body in a straight line. Lower your chest with control and press the floor away.",
  },
  {
    name: "Romanian deadlift",
    group: "Lower body",
    equipment: "Dumbbell",
    level: "Intermediate",
    instruction:
      "Hinge at the hips with soft knees and a neutral back. Lower the weights close to your legs and return to standing.",
  },
  {
    name: "Single-arm row",
    group: "Upper body",
    equipment: "Dumbbell",
    level: "Beginner",
    instruction:
      "Brace your torso. Pull your elbow towards your hip, pause, then lower the weight slowly.",
  },
  {
    name: "Plank",
    group: "Core",
    equipment: "Bodyweight",
    level: "Beginner",
    instruction:
      "Support yourself on your forearms and toes. Brace your abdomen and breathe steadily.",
  },
  {
    name: "Reverse lunge",
    group: "Lower body",
    equipment: "Bodyweight",
    level: "Beginner",
    instruction:
      "Step backwards, lower both knees with control, and drive through your front foot to return.",
  },
  {
    name: "Overhead press",
    group: "Upper body",
    equipment: "Dumbbell",
    level: "Intermediate",
    instruction:
      "Brace your trunk and press the weights above your shoulders, then lower them with control.",
  },
  {
    name: "Brisk walk",
    group: "Cardio",
    equipment: "None",
    level: "Beginner",
    instruction:
      "Walk at a comfortable, purposeful pace while keeping your shoulders relaxed.",
  },
  {
    name: "Dead bug",
    group: "Core",
    equipment: "Bodyweight",
    level: "Beginner",
    instruction:
      "Lie on your back and slowly extend opposite arm and leg while keeping your lower back supported.",
  },
  {
    name: "Hip bridge",
    group: "Lower body",
    equipment: "Bodyweight",
    level: "Beginner",
    instruction:
      "With knees bent and feet planted, lift your hips by contracting your glutes. Lower slowly.",
  },
  {
    name: "Bird dog",
    group: "Core",
    equipment: "Bodyweight",
    level: "Beginner",
    instruction:
      "From hands and knees, extend opposite arm and leg without rotating your hips.",
  },
  {
    name: "Step-up",
    group: "Lower body",
    equipment: "Bench",
    level: "Beginner",
    instruction:
      "Step onto a stable low platform, stand tall, and lower one foot at a time.",
  },
];
export const events = [
  {
    id: "foundation",
    name: "Strength foundations",
    description: "Practice fundamental movement patterns and build confidence.",
    type: "Workshop",
    capacity: 20,
  },
  {
    id: "mobility",
    name: "Mobility reset",
    description: "Gentle movement for a more comfortable training week.",
    type: "Class",
    capacity: 15,
  },
  {
    id: "consistency",
    name: "Four-week consistency",
    description: "Build a regular training rhythm at your own pace.",
    type: "Challenge",
    capacity: 50,
  },
];

export function demoWorkspace(name = "Alex"): Workspace {
  const records = emptyRecords();
  const stamp = new Date().toISOString();
  const day = (offset: number) =>
    localDate(new Date(Date.now() - offset * 86400000));
  const meta = (id: string) => ({ id, updatedAt: stamp });
  records.workouts = [0, 2, 4, 7, 9, 12].map((offset, i) => ({
    ...meta(`workout-${i}`),
    name: i % 2 ? "Lower body strength" : "Full body strength",
    date: day(offset),
    duration: 35 + i * 3,
    sets: [
      {
        exercise: "Goblet squat",
        reps: 10,
        weight: 18 + (5 - i) * 2,
        count: 3,
      },
      { exercise: "Single-arm row", reps: 12, weight: 12, count: 3 },
    ],
    notes: "",
  }));
  records.nutrition = [
    {
      ...meta("meal-1"),
      name: "Oats, banana & yogurt",
      date: day(0),
      calories: 480,
      protein: 26,
      carbs: 63,
      fat: 14,
      meal: "Breakfast",
    },
    {
      ...meta("meal-2"),
      name: "Chicken & rice bowl",
      date: day(0),
      calories: 650,
      protein: 45,
      carbs: 74,
      fat: 18,
      meal: "Lunch",
    },
  ];
  records.hydration = [{ ...meta("water-1"), date: day(0), amount: 1250 }];
  records.recovery = [
    { ...meta("sleep-1"), date: day(0), hours: 7.5, quality: "Good" },
  ];
  records.progress = [0, 7, 14, 21, 28].map((offset, i) => ({
    ...meta(`progress-${i}`),
    date: day(offset),
    weight: 72 + i * 0.5,
    notes: "",
  }));
  records.goals = [
    {
      ...meta("goal-1"),
      name: "Train four times a week",
      target: 4,
      current: 3,
      unit: "sessions",
      deadline: localDate(new Date(Date.now() + 7 * 86400000)),
    },
  ];
  records.plans = [
    {
      ...meta("plan-1"),
      name: "Strength foundations",
      description: "A balanced full-body routine for steady progress.",
      exercises: ["Goblet squat", "Push-up", "Single-arm row", "Plank"],
      days: 3,
    },
  ];
  records.habits = [
    {
      ...meta("habit-1"),
      name: "Stretch for 10 minutes",
      date: day(0),
      done: false,
    },
  ];
  return {
    profile: {
      ...defaultProfile(name),
      experience: "Intermediate",
      consent: true,
    },
    records,
    version: 0,
  };
}
