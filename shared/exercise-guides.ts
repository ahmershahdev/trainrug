import type { Exercise } from "./domain";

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

const ace = "https://www.acefitness.org/resources/everyone/exercise-library/";
const acePatterns =
  "https://www.acefitness.org/resources/everyone/blog/7887/the-10-best-exercises-for-men/";
export const exerciseGuides: Record<string, ExerciseGuide> = {
  "goblet-squat": {
    name: "Goblet squat",
    group: "Lower body",
    equipment: "Dumbbell",
    pattern: "Squat",
    summary:
      "A front-loaded squat that develops the legs and hips while encouraging an upright, controlled position.",
    primary: ["Quadriceps", "Glutes"],
    supporting: ["Adductors", "Core"],
    phases: [
      {
        title: "Set your stance",
        cue: "Hold one dumbbell close to your chest. Place your feet about shoulder-width apart with a comfortable toe angle.",
        image: "start",
      },
      {
        title: "Lower with control",
        cue: "Bend your hips and knees together. Keep your whole foot planted and let your knees follow your toes.",
        image: "work",
      },
      {
        title: "Stand tall",
        cue: "Press the floor away and return to standing. Keep the dumbbell close and finish without leaning back.",
        image: "start",
      },
    ],
    formChecks: [
      "Keep your weight balanced across your feet.",
      "Maintain a comfortable, neutral trunk position.",
      "Only descend as far as you can control.",
    ],
    commonMistakes: [
      {
        mistake: "Heels lifting off the floor",
        correction: "Reduce the depth and keep your feet firmly planted.",
      },
      {
        mistake: "Knees collapsing inwards",
        correction: "Allow the knees to follow the direction of your toes.",
      },
    ],
    easier: "Practice a bodyweight squat to a stable chair.",
    harder: "Gradually add resistance while keeping the same controlled depth.",
    practice:
      "Start with a few controlled repetitions at a comfortable weight.",
    reference: {
      label: "ACE — fundamental movement patterns",
      url: acePatterns,
    },
    layout: "vertical",
  },
  "push-up": {
    name: "Push-up",
    group: "Upper body",
    equipment: "Bodyweight",
    pattern: "Horizontal push",
    summary:
      "A bodyweight pressing movement that trains the chest and arms while challenging trunk stability.",
    primary: ["Chest", "Triceps"],
    supporting: ["Anterior shoulders", "Core"],
    phases: [
      {
        title: "Create a strong plank",
        cue: "Place your hands just outside shoulder width. Extend your legs and maintain a steady line from head to heels.",
        image: "start",
      },
      {
        title: "Lower as one unit",
        cue: "Bend your elbows diagonally back as your chest approaches the floor. Keep hips and shoulders moving together.",
        image: "work",
      },
      {
        title: "Press the floor away",
        cue: "Return to the starting position under control, keeping your trunk firm and your neck relaxed.",
        image: "start",
      },
    ],
    formChecks: [
      "Keep the neck in line with your spine.",
      "Maintain an aligned trunk throughout the movement.",
      "Use a comfortable elbow angle rather than flaring the elbows directly sideways.",
    ],
    commonMistakes: [
      {
        mistake: "Hips sagging or lifting",
        correction:
          "Brace your trunk and use an elevated surface if necessary.",
      },
      {
        mistake: "Dropping quickly to the floor",
        correction: "Slow the lowering phase and use a manageable depth.",
      },
    ],
    easier: "Perform an incline push-up against a stable elevated surface.",
    harder:
      "Lower the incline progressively, then add a slower lowering phase.",
    practice:
      "Choose a variation that lets you finish every repetition with control.",
    reference: { label: "ACE — exercise library", url: ace },
    layout: "horizontal",
  },
  "romanian-deadlift": {
    name: "Romanian deadlift",
    group: "Lower body",
    equipment: "Dumbbell",
    pattern: "Hip hinge",
    summary:
      "A hip-hinge movement that emphasizes the hamstrings and glutes, using a modest knee bend and stable trunk.",
    primary: ["Hamstrings", "Glutes"],
    supporting: ["Spinal erectors", "Core"],
    phases: [
      {
        title: "Prepare to hinge",
        cue: "Stand tall with light dumbbells in front of your thighs, feet about hip width apart and knees softly bent.",
        image: "start",
      },
      {
        title: "Send your hips back",
        cue: "Hinge from the hips, keep your back comfortable and neutral, and lower the weights close to your legs.",
        image: "work",
      },
      {
        title: "Return through your hips",
        cue: "Drive through your feet and extend your hips to stand upright. Keep the weights close throughout.",
        image: "start",
      },
    ],
    formChecks: [
      "Keep the weights close to your thighs and shins.",
      "Maintain a small knee bend without turning the hinge into a squat.",
      "Stop the descent before your back position changes.",
    ],
    commonMistakes: [
      {
        mistake: "Reaching for the floor at all costs",
        correction: "Shorten your range to a comfortable hamstring stretch.",
      },
      {
        mistake: "Letting the dumbbells drift away",
        correction: "Keep the weights near your legs to control the load.",
      },
    ],
    easier:
      "Learn the hip hinge without weights, using a wall as a target for your hips.",
    harder: "Add load gradually after mastering the hinge and stable trunk.",
    practice:
      "Use light dumbbells and prioritize a consistent range over lifting heavy.",
    reference: {
      label: "ACE — fundamental movement patterns",
      url: acePatterns,
    },
    layout: "vertical",
  },
  "single-arm-row": {
    name: "Single-arm row",
    group: "Upper body",
    equipment: "Dumbbell",
    pattern: "Horizontal pull",
    summary:
      "A supported unilateral row for the upper back, with the trunk stabilized by a bench or other sturdy support.",
    primary: ["Latissimus dorsi", "Mid back"],
    supporting: ["Biceps", "Rear shoulders", "Core"],
    phases: [
      {
        title: "Set up with support",
        cue: "Support your free hand and, if comfortable, your same-side knee on a sturdy bench. Let the dumbbell hang under your shoulder.",
        image: "start",
      },
      {
        title: "Row towards your hip",
        cue: "Draw your working elbow back beside your body. Keep the hips and shoulders steady without twisting.",
        image: "work",
      },
      {
        title: "Lower deliberately",
        cue: "Straighten the working arm slowly to the starting position, keeping your back steady. Repeat on the other side.",
        image: "start",
      },
    ],
    formChecks: [
      "Use a stable bench and secure foot placement.",
      "Keep the working shoulder away from the ear.",
      "Avoid rotating your torso to finish a repetition.",
    ],
    commonMistakes: [
      {
        mistake: "Pulling with a torso twist",
        correction:
          "Choose a lighter load and limit the range to a steady position.",
      },
      {
        mistake: "Shrugging towards the ear",
        correction:
          "Keep the shoulder relaxed and pull the elbow towards the hip.",
      },
    ],
    easier: "Use a lighter dumbbell and stronger bench support.",
    harder: "Try a brief pause at the top without turning your torso.",
    practice: "Perform both sides with a manageable load and consistent form.",
    reference: {
      label: "ACE — single-arm row",
      url: ace + "126/single-arm-row/",
    },
    layout: "horizontal",
  },
  plank: {
    name: "Plank",
    group: "Core",
    equipment: "Bodyweight",
    pattern: "Anti-extension hold",
    summary:
      "A forearm-supported isometric hold that practices keeping the torso stable while breathing normally.",
    primary: ["Abdominals", "Deep trunk muscles"],
    supporting: ["Shoulders", "Glutes", "Quadriceps"],
    phases: [
      {
        title: "Find your support",
        cue: "Set your forearms on a mat with elbows under your shoulders. Begin with knees supported if needed.",
        image: "start",
      },
      {
        title: "Hold a steady line",
        cue: "Extend your legs into a forearm plank and keep your trunk aligned. Breathe normally without holding your breath.",
        image: "work",
      },
      {
        title: "Lower and reset",
        cue: "Gently lower your knees and rest. Finish the hold as soon as you can no longer maintain a comfortable position.",
        image: "start",
      },
    ],
    formChecks: [
      "Keep elbows under shoulders.",
      "Maintain a comfortable line through hips and trunk.",
      "Continue to breathe while holding the position.",
    ],
    commonMistakes: [
      {
        mistake: "Lower back sagging",
        correction: "Use the knees-down variation or shorten the hold.",
      },
      {
        mistake: "Holding your breath",
        correction: "Breathe steadily and keep the hold manageable.",
      },
    ],
    easier: "Hold a forearm plank with knees supported.",
    harder:
      "Extend the duration gradually while preserving alignment and breathing.",
    practice:
      "Begin with brief, controlled holds and stop when your alignment changes.",
    reference: { label: "ACE — front plank", url: ace + "32/front-plank/" },
    layout: "horizontal",
  },
  "reverse-lunge": {
    name: "Reverse lunge",
    group: "Lower body",
    equipment: "Bodyweight",
    pattern: "Single-leg squat",
    summary:
      "A backward-stepping single-leg exercise for practicing leg strength, balance and controlled lowering.",
    primary: ["Quadriceps", "Glutes"],
    supporting: ["Hamstrings", "Calves", "Core"],
    phases: [
      {
        title: "Stand and balance",
        cue: "Stand with feet near hip width. Keep your trunk upright and position yourself near stable support if needed.",
        image: "start",
      },
      {
        title: "Step backwards",
        cue: "Place one foot behind you and bend both knees only as far as you can control. Keep the front foot flat.",
        image: "work",
      },
      {
        title: "Return to standing",
        cue: "Press through the front foot to bring the rear leg forward. Balance before repeating on the other side.",
        image: "start",
      },
    ],
    formChecks: [
      "Maintain a comfortable front knee alignment.",
      "Use a steady, controlled backward step.",
      "Work within a range where you can maintain balance.",
    ],
    commonMistakes: [
      {
        mistake: "Front knee turning inward",
        correction: "Align the knee with the direction of the front toes.",
      },
      {
        mistake: "Dropping abruptly into the lunge",
        correction: "Use a smaller step and slower descent.",
      },
    ],
    easier: "Use a stable support and a shallow split squat.",
    harder: "Hold light dumbbells after developing consistent balance.",
    practice: "Alternate sides and keep the depth comfortable.",
    reference: {
      label: "ACE — fundamental movement patterns",
      url: acePatterns,
    },
    layout: "vertical",
  },
  "overhead-press": {
    name: "Overhead press",
    group: "Upper body",
    equipment: "Dumbbell",
    pattern: "Vertical push",
    summary:
      "A standing dumbbell press that develops shoulder and arm strength through a comfortable overhead range.",
    primary: ["Deltoids", "Triceps"],
    supporting: ["Upper chest", "Core"],
    phases: [
      {
        title: "Rack the dumbbells",
        cue: "Stand with a balanced stance, light dumbbells near shoulder height and your wrists above your elbows.",
        image: "start",
      },
      {
        title: "Press upwards",
        cue: "Press the weights overhead in a comfortable path. Keep ribs and hips stacked and avoid excessive leaning.",
        image: "work",
      },
      {
        title: "Lower under control",
        cue: "Return the weights towards your shoulders without losing trunk control. Pause before the next repetition.",
        image: "start",
      },
    ],
    formChecks: [
      "Use a comfortable grip and balanced stance.",
      "Keep your trunk steady throughout the press.",
      "Limit the range to comfortable shoulder movement.",
    ],
    commonMistakes: [
      {
        mistake: "Leaning back to lift the weights",
        correction: "Use lighter weights and keep ribs stacked over hips.",
      },
      {
        mistake: "Lowering too quickly",
        correction: "Control the descent and stay within a comfortable range.",
      },
    ],
    easier:
      "Practice a seated press with very light weights or without resistance.",
    harder: "Gradually increase resistance or use a slower descent.",
    practice:
      "Use light resistance and comfortable shoulder range; stop if you feel pain.",
    reference: {
      label: "ACE — evidence-based shoulder training",
      url: "https://www.acefitness.org/resources/pros/expert-articles/9074/smart-shoulder-solutions-an-evidence-based-approach-to-training-the-deltoids/",
    },
    layout: "vertical",
  },
  "brisk-walk": {
    name: "Brisk walk",
    group: "Cardio",
    equipment: "None",
    pattern: "Locomotion",
    summary:
      "A simple cardiovascular activity that uses purposeful walking at a pace matched to your current ability.",
    primary: ["Quadriceps", "Glutes", "Hamstrings"],
    supporting: ["Calves", "Hip flexors", "Core"],
    phases: [
      {
        title: "Start comfortably",
        cue: "Begin at an easy walking pace on a safe, level route. Look ahead and keep your shoulders relaxed.",
        image: "start",
      },
      {
        title: "Build a natural rhythm",
        cue: "Pick up the pace gradually. Let your arms swing naturally with a gentle bend at the elbows.",
        image: "work",
      },
      {
        title: "Ease back down",
        cue: "Maintain a comfortable stride and gradually reduce your pace as you finish. Keep breathing evenly.",
        image: "start",
      },
    ],
    formChecks: [
      "Look ahead rather than down at your feet.",
      "Keep your neck and shoulders relaxed.",
      "Use a smooth stride without forcing an exaggerated step.",
    ],
    commonMistakes: [
      {
        mistake: "Increasing pace before warming up",
        correction: "Start slowly and raise the pace only as comfortable.",
      },
      {
        mistake: "Overstriding",
        correction: "Use a natural stride and let your arms swing freely.",
      },
    ],
    easier: "Take a shorter, slower walk on level ground.",
    harder: "Add time or moderately quicker intervals gradually.",
    practice:
      "Begin with a comfortable duration. Build time or pace progressively.",
    reference: {
      label: "Mayo Clinic — walking technique",
      url: "https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/walking/art-20046261",
    },
    layout: "vertical",
  },
  "dead-bug": {
    name: "Dead bug",
    group: "Core",
    equipment: "Bodyweight",
    pattern: "Anti-extension control",
    summary:
      "A supine core exercise that combines opposite arm and leg movement with a steady trunk and pelvis.",
    primary: ["Abdominals", "Deep trunk muscles"],
    supporting: ["Hip flexors", "Shoulder stabilizers"],
    phases: [
      {
        title: "Stack arms and knees",
        cue: "Lie on your back, bring your knees above your hips and reach your arms towards the ceiling. Relax your shoulders.",
        image: "start",
      },
      {
        title: "Extend opposite limbs",
        cue: "Slowly reach one arm overhead and the opposite leg away, only as far as you can keep your lower back controlled.",
        image: "work",
      },
      {
        title: "Reset and alternate",
        cue: "Return your limbs towards the starting position and alternate sides. Keep the movement slow and continue breathing.",
        image: "start",
      },
    ],
    formChecks: [
      "Keep your pelvis steady.",
      "Use a shorter reach if your lower back arches.",
      "Breathe normally and move slowly.",
    ],
    commonMistakes: [
      {
        mistake: "Lower back arching as the leg extends",
        correction: "Shorten the reach or keep the knee bent.",
      },
      {
        mistake: "Moving both limbs too quickly",
        correction: "Slow down and reset the trunk before each side.",
      },
    ],
    easier: "Keep your arms still and move one bent leg towards the floor.",
    harder: "Gradually extend the reach while keeping the same trunk control.",
    practice: "Start with a few slow repetitions on each side.",
    reference: {
      label: "ACE — supine dead bug",
      url: ace + "147/supine-dead-bug/",
    },
    layout: "horizontal",
  },
  "hip-bridge": {
    name: "Hip bridge",
    group: "Lower body",
    equipment: "Bodyweight",
    pattern: "Hip extension",
    summary:
      "A floor-based bridge that emphasizes the glutes and hip extension while maintaining comfortable trunk control.",
    primary: ["Glutes"],
    supporting: ["Hamstrings", "Core"],
    phases: [
      {
        title: "Plant your feet",
        cue: "Lie on your back with knees bent, feet flat and comfortable hip-width placement. Leave your arms beside you.",
        image: "start",
      },
      {
        title: "Lift through your hips",
        cue: "Press through your feet and squeeze your glutes to lift the hips until your torso and thighs form a comfortable line.",
        image: "work",
      },
      {
        title: "Lower smoothly",
        cue: "Lower your hips to the mat with control. Keep your knees aligned and your upper back supported.",
        image: "start",
      },
    ],
    formChecks: [
      "Keep feet flat and knees in line.",
      "Lift from the hips without excessively arching the back.",
      "Maintain a gentle brace and steady breathing.",
    ],
    commonMistakes: [
      {
        mistake: "Overarching the lower back at the top",
        correction: "Stop at a comfortable hip extension and keep ribs down.",
      },
      {
        mistake: "Knees drifting inward or outward",
        correction: "Maintain a steady knee position aligned with your feet.",
      },
    ],
    easier: "Use a smaller comfortable hip lift.",
    harder:
      "Pause at the top or try a controlled single-leg progression when ready.",
    practice: "Focus on smooth repetitions and a comfortable hip lift.",
    reference: { label: "ACE — glute bridge", url: ace + "49/glute-bridge/" },
    layout: "horizontal",
  },
  "bird-dog": {
    name: "Bird dog",
    group: "Core",
    equipment: "Bodyweight",
    pattern: "Anti-rotation control",
    summary:
      "A hands-and-knees exercise that practices trunk stability during opposite arm and leg movement.",
    primary: ["Trunk stabilizers", "Glutes"],
    supporting: ["Shoulders", "Back", "Hip stabilizers"],
    phases: [
      {
        title: "Build your base",
        cue: "Begin on hands and knees with wrists near shoulders and knees beneath hips. Keep your neck relaxed.",
        image: "start",
      },
      {
        title: "Reach opposite limbs",
        cue: "Extend one arm forward and the opposite leg back to a comfortable height without turning your pelvis.",
        image: "work",
      },
      {
        title: "Return and switch",
        cue: "Bring your hand and knee back to the mat with control. Reset your position, then repeat on the other side.",
        image: "start",
      },
    ],
    formChecks: [
      "Keep both hips level rather than lifting one side.",
      "Keep the neck in line with the trunk.",
      "Reach the limbs only as far as you can maintain balance.",
    ],
    commonMistakes: [
      {
        mistake: "Rotating the pelvis",
        correction: "Reduce the reach and practice one limb at a time.",
      },
      {
        mistake: "Kicking the leg too high",
        correction:
          "Extend the leg along your body line within a comfortable range.",
      },
    ],
    easier: "Extend one arm or one leg independently.",
    harder: "Pause briefly in the extended position while breathing normally.",
    practice: "Alternate sides slowly with a short pause in each position.",
    reference: { label: "ACE — bird-dog", url: ace + "14/bird-dog/" },
    layout: "horizontal",
  },
  "step-up": {
    name: "Step-up",
    group: "Lower body",
    equipment: "Bench",
    pattern: "Single-leg step",
    summary:
      "A functional stepping exercise for the legs and hips that can be adjusted using a low, stable platform.",
    primary: ["Quadriceps", "Glutes"],
    supporting: ["Hamstrings", "Calves", "Core"],
    phases: [
      {
        title: "Choose a stable step",
        cue: "Use a sturdy, low platform. Stand close and place one entire foot flat on top.",
        image: "start",
      },
      {
        title: "Step up with control",
        cue: "Transfer your weight onto the elevated foot and stand tall without jumping or pushing hard off the floor.",
        image: "work",
      },
      {
        title: "Step down carefully",
        cue: "Lower one foot at a time to the floor, then reset and alternate which leg leads.",
        image: "start",
      },
    ],
    formChecks: [
      "Use a stable platform appropriate to your ability.",
      "Keep the whole lead foot on the platform.",
      "Control the descent and maintain balance.",
    ],
    commonMistakes: [
      {
        mistake: "Using a step that is too high",
        correction: "Choose a lower platform and practice the balance first.",
      },
      {
        mistake: "Jumping off the trailing foot",
        correction: "Use the leading leg and keep the movement deliberate.",
      },
    ],
    easier: "Use a very low step with a stable hand support.",
    harder: "Gradually add load only after maintaining balance and control.",
    practice:
      "Start with a low step and bodyweight, repeating on both legs. The illustrated dumbbells are optional resistance.",
    reference: {
      label: "ACE — foundational movement patterns",
      url: acePatterns,
    },
    layout: "vertical",
  },
};

export function exerciseSlug(name: string) {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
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
