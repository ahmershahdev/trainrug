import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Goal,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  MessageCircle,
  Moon,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Utensils,
  X,
  Pencil,
  BookOpen,
  ClipboardList,
} from "lucide-react";
import type {
  Kind,
  Workspace,
  User,
  Profile,
  Row,
  Exercise,
} from "../shared/domain";
import { today, localDate } from "../shared/date";
import { request, ApiError, type Snapshot } from "./api";
import { Brand, ExerciseLibrary, message } from "./main";

const nav = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "workouts", label: "Workouts", icon: Dumbbell },
  { key: "plans", label: "Training plans", icon: ClipboardList },
  { key: "nutrition", label: "Nutrition", icon: Utensils },
  { key: "recovery", label: "Recovery", icon: Moon },
  { key: "progress", label: "Progress", icon: ChartNoAxesCombined },
  { key: "goals", label: "Goals & habits", icon: Goal },
  { key: "coaching", label: "Coaching", icon: MessageCircle },
  { key: "events", label: "Community", icon: CalendarDays },
  { key: "settings", label: "Settings", icon: Settings },
];
type Item = { id: string; updatedAt: string } & Record<string, unknown>;
type Values = Record<string, unknown>;
type Field = {
  key: string;
  label: string;
  type?: "number" | "date" | "textarea" | "select" | "checkbox";
  placeholder?: string;
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  optional?: boolean;
};
const dateField: Field = { key: "date", label: "Date", type: "date" };
const stringField = (
  key: string,
  label: string,
  placeholder: string,
  optional = false,
): Field => ({ key, label, placeholder, optional });
const numeric = (
  key: string,
  label: string,
  min = 0,
  max = 100000,
  step = 1,
): Field => ({
  key,
  label,
  type: "number",
  min,
  max,
  step,
  placeholder: `e.g. ${Math.max(min, 10)}`,
});
const select = (key: string, label: string, options: string[]): Field => ({
  key,
  label,
  type: "select",
  options,
});
const descriptions: Record<
  Kind,
  { title: string; singular: string; fields: Field[]; initial: Values }
> = {
  workouts: {
    title: "Workout history",
    singular: "workout",
    fields: [
      stringField("name", "Workout name", "e.g. Full body strength"),
      dateField,
      numeric("duration", "Duration (minutes)", 1, 360),
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        placeholder: "How did the session feel?",
        optional: true,
      },
    ],
    initial: {
      name: "",
      date: today(),
      duration: 30,
      sets: [{ exercise: "Goblet squat", count: 3, reps: 10, weight: 0 }],
      notes: "",
    },
  },
  nutrition: {
    title: "Meal log",
    singular: "meal",
    fields: [
      stringField("name", "Meal or food", "e.g. Chicken and rice"),
      dateField,
      select("meal", "Meal type", ["Breakfast", "Lunch", "Dinner", "Snack"]),
      numeric("calories", "Calories (kcal)", 0, 10000),
      numeric("protein", "Protein (g)", 0, 500, 0.1),
      numeric("carbs", "Carbs (g)", 0, 1000, 0.1),
      numeric("fat", "Fat (g)", 0, 500, 0.1),
    ],
    initial: {
      name: "",
      date: today(),
      meal: "Breakfast",
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    },
  },
  hydration: {
    title: "Water intake",
    singular: "water log",
    fields: [dateField, numeric("amount", "Water (ml)", 1, 3000)],
    initial: { date: today(), amount: 250 },
  },
  recovery: {
    title: "Sleep history",
    singular: "sleep log",
    fields: [
      dateField,
      numeric("hours", "Hours slept", 0.1, 24, 0.1),
      select("quality", "Sleep quality", ["Poor", "Fair", "Good", "Excellent"]),
    ],
    initial: { date: today(), hours: 8, quality: "Good" },
  },
  progress: {
    title: "Body metrics",
    singular: "measurement",
    fields: [
      dateField,
      numeric("weight", "Body weight (kg)", 1, 500, 0.1),
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        placeholder: "Optional context",
        optional: true,
      },
    ],
    initial: { date: today(), weight: 70, notes: "" },
  },
  goals: {
    title: "Personal goals",
    singular: "goal",
    fields: [
      stringField("name", "Goal", "e.g. Complete 12 workouts"),
      numeric("target", "Target", 1),
      numeric("current", "Current progress"),
      stringField("unit", "Unit", "e.g. sessions, kg, minutes"),
      { key: "deadline", label: "Target date", type: "date" },
    ],
    initial: {
      name: "",
      target: 12,
      current: 0,
      unit: "sessions",
      deadline: today(),
    },
  },
  plans: {
    title: "Your training plans",
    singular: "plan",
    fields: [
      stringField("name", "Plan name", "e.g. Strength foundations"),
      {
        key: "description",
        label: "Description",
        type: "textarea",
        placeholder: "A short description of your routine",
      },
      numeric("days", "Sessions per week", 1, 7),
      {
        key: "exercises",
        label: "Exercises (one per line)",
        type: "textarea",
        placeholder: "Goblet squat\nPush-up\nPlank",
      },
    ],
    initial: { name: "", description: "", exercises: [], days: 3 },
  },
  habits: {
    title: "Habit tracker",
    singular: "habit",
    fields: [
      stringField("name", "Habit", "e.g. Walk for 20 minutes"),
      dateField,
      { key: "done", label: "Completed", type: "checkbox" },
    ],
    initial: { name: "", date: today(), done: false },
  },
  schedule: {
    title: "Scheduled sessions",
    singular: "scheduled session",
    fields: [
      stringField("name", "Session name", "e.g. Upper body strength"),
      dateField,
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        optional: true,
        placeholder: "Training plan or equipment",
      },
    ],
    initial: { name: "", date: today(), notes: "" },
  },
  feedback: {
    title: "Your feedback",
    singular: "feedback",
    fields: [
      stringField("subject", "Subject", "e.g. Exercise library suggestion"),
      {
        key: "message",
        label: "Message",
        type: "textarea",
        placeholder: "Tell us what could be better…",
      },
    ],
    initial: { subject: "", message: "" },
  },
};
function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}
function fmt(n: number) {
  return new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(n);
}
function FieldInput({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const id = React.useId();
  const val = Array.isArray(value) ? value.join("\n") : String(value ?? "");
  if (field.type === "checkbox")
    return (
      <label className="check-label" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
        />
        {field.label}
      </label>
    );
  return (
    <label htmlFor={id}>
      {field.label}
      {field.type === "select" ? (
        <select id={id} value={val} onChange={(e) => onChange(e.target.value)}>
          {field.options?.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : field.type === "textarea" ? (
        <textarea
          id={id}
          value={val}
          placeholder={field.placeholder}
          required={!field.optional}
          rows={4}
          maxLength={1500}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          id={id}
          type={field.type || "text"}
          value={val}
          placeholder={field.placeholder}
          required={!field.optional}
          min={field.min}
          max={field.max}
          step={field.step}
          maxLength={field.type ? undefined : 120}
          onChange={(e) =>
            onChange(
              field.type === "number"
                ? e.target.value === ""
                  ? ""
                  : Number(e.target.value)
                : e.target.value,
            )
          }
        />
      )}
    </label>
  );
}
function RecordEditor({
  kind,
  row,
  initial,
  onClose,
  onSave,
}: {
  kind: Kind;
  row?: Item;
  initial?: Values;
  onClose: () => void;
  onSave: (value: Values) => Promise<void>;
}) {
  const spec = descriptions[kind];
  const [values, setValues] = useState<Values>(() =>
    row
      ? Object.fromEntries(
          Object.entries(row).filter(
            ([key]) => !["id", "updatedAt"].includes(key),
          ),
        )
      : structuredClone(
          initial ?? {
            ...spec.initial,
            ...(Object.hasOwn(spec.initial, "date") ? { date: today() } : {}),
            ...(Object.hasOwn(spec.initial, "deadline")
              ? { deadline: today() }
              : {}),
          },
        ),
  );
  const [catalog, setCatalog] = useState<Exercise[]>([]);
  useEffect(() => {
    if (kind === "workouts")
      request<Exercise[]>("/exercises")
        .then(setCatalog)
        .catch((e) => setError(message(e)));
  }, [kind]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sets = values.sets as
    | { exercise: string; count: number; reps: number; weight: number }[]
    | undefined;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = { ...values };
      if (kind === "plans" && typeof payload.exercises === "string")
        payload.exercises = payload.exercises
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
      await onSave(payload);
      onClose();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="editor-title"
    >
      <form onSubmit={submit}>
        <DialogTitle id="editor-title">
          <div className="dialog-head">
            {row ? "Edit" : "Add"} {spec.singular}
            <button
              type="button"
              className="icon-button"
              aria-label="Close"
              onClick={onClose}
            >
              <X />
            </button>
          </div>
        </DialogTitle>
        <DialogContent>
          <div className="form-grid">
            {spec.fields.map((field) => (
              <FieldInput
                key={field.key}
                field={field}
                value={values[field.key]}
                onChange={(value) =>
                  setValues((v) => ({ ...v, [field.key]: value }))
                }
              />
            ))}
          </div>
          {sets && (
            <div className="set-editor">
              <h3>Exercises & sets</h3>
              {sets.map((set, i) => (
                <div className="set-row" key={i}>
                  <label>
                    Exercise
                    <select
                      value={set.exercise}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          sets: sets.map((s, j) =>
                            j === i ? { ...s, exercise: e.target.value } : s,
                          ),
                        }))
                      }
                    >
                      {[
                        ...new Set([
                          ...catalog.map((e) => e.name),
                          set.exercise,
                        ]),
                      ].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  {(["count", "reps", "weight"] as const).map((key) => (
                    <label key={key}>
                      {key === "count"
                        ? "Sets"
                        : key === "weight"
                          ? "kg"
                          : "Reps"}
                      <input
                        type="number"
                        required
                        min={key === "weight" ? 0 : 1}
                        max={key === "count" ? 30 : key === "reps" ? 200 : 1000}
                        step={key === "weight" ? 0.1 : 1}
                        value={set[key]}
                        onChange={(e) =>
                          setValues((v) => ({
                            ...v,
                            sets: sets.map((s, j) =>
                              j === i
                                ? { ...s, [key]: Number(e.target.value) }
                                : s,
                            ),
                          }))
                        }
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove exercise ${i + 1}`}
                    disabled={sets.length === 1}
                    onClick={() =>
                      setValues((v) => ({
                        ...v,
                        sets: sets.filter((_, j) => i !== j),
                      }))
                    }
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="inline-action"
                disabled={sets.length >= 30}
                onClick={() =>
                  setValues((v) => ({
                    ...v,
                    sets: [
                      ...sets,
                      { exercise: "Push-up", count: 3, reps: 10, weight: 0 },
                    ],
                  }))
                }
              >
                <Plus size={17} /> Add exercise
              </button>
            </div>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {busy ? "Saving…" : "Save record"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
function summary(kind: Kind, row: Item) {
  switch (kind) {
    case "workouts":
      return `${row.duration} min · ${(row.sets as { count: number }[]).reduce((n, s) => n + s.count, 0)} sets`;
    case "nutrition":
      return `${row.meal} · ${row.calories} kcal · ${row.protein}g protein`;
    case "hydration":
      return `${row.amount} ml`;
    case "recovery":
      return `${row.hours} hours · ${row.quality}`;
    case "progress":
      return `${row.weight} kg`;
    case "goals":
      return `${row.current} / ${row.target} ${row.unit}`;
    case "plans":
      return `${row.days} days/week · ${(row.exercises as string[]).length} movements`;
    case "habits":
      return row.done ? "Completed" : "To do";
    case "schedule":
      return String(row.notes || "Planned workout");
    case "feedback":
      return String(row.message);
  }
}
function rowTitle(kind: Kind, row: Item) {
  return String(
    row.name ??
      row.subject ??
      (kind === "hydration"
        ? "Water intake"
        : kind === "recovery"
          ? "Sleep"
          : kind === "progress"
            ? "Body weight"
            : "Record"),
  );
}
function RecordList({
  kind,
  workspace,
  edit,
  remove,
  extra,
}: {
  kind: Kind;
  workspace: Workspace;
  edit: (kind: Kind, row?: Item, initial?: Values) => void;
  remove: (kind: Kind, row: Item) => void;
  extra?: (row: Item) => React.ReactNode;
}) {
  const rows = [...(workspace.records[kind] as unknown as Item[])].sort(
    (a, b) =>
      String(b.date ?? b.updatedAt).localeCompare(
        String(a.date ?? a.updatedAt),
      ),
  );
  const [query, setQuery] = useState("");
  const filtered = rows.filter((r) =>
    `${rowTitle(kind, r)} ${summary(kind, r)}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <section className="panel record-panel">
      <div className="panel-head">
        <h2>{descriptions[kind].title}</h2>
        <button className="action dark small" onClick={() => edit(kind)}>
          <Plus size={17} /> Add {descriptions[kind].singular}
        </button>
      </div>
      {rows.length > 5 && (
        <input
          className="record-search"
          type="search"
          placeholder={`Search ${descriptions[kind].title.toLowerCase()}…`}
          aria-label="Search records"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <div>
        {filtered.length ? (
          filtered.map((r) => (
            <article className="record-row" key={r.id}>
              <div className="row-mark">
                <span>
                  {kind === "habits" && r.done ? (
                    <Check size={20} />
                  ) : kind === "nutrition" ? (
                    <Utensils size={20} />
                  ) : kind === "hydration" ? (
                    <Droplets size={20} />
                  ) : kind === "recovery" ? (
                    <Moon size={20} />
                  ) : kind === "goals" ? (
                    <Goal size={20} />
                  ) : (
                    <Activity size={20} />
                  )}
                </span>
              </div>
              <div className="record-main">
                <strong>{rowTitle(kind, r)}</strong>
                <small>
                  {summary(kind, r)}
                  {r.date ? ` · ${formatDate(String(r.date))}` : ""}
                  {r.deadline ? ` · Due ${formatDate(String(r.deadline))}` : ""}
                </small>
                {kind === "goals" && (
                  <progress
                    value={Math.min(Number(r.current), Number(r.target))}
                    max={Number(r.target)}
                  />
                )}
                {kind === "plans" && (
                  <p>
                    {String(r.description)} ·{" "}
                    {(r.exercises as string[]).join(", ")}
                  </p>
                )}
              </div>
              <div className="row-actions">
                {extra?.(r)}
                <button
                  className="icon-button"
                  aria-label={`Edit ${rowTitle(kind, r)}`}
                  title="Edit"
                  onClick={() => edit(kind, r)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  className="icon-button danger"
                  aria-label={`Delete ${rowTitle(kind, r)}`}
                  title="Delete"
                  onClick={() => remove(kind, r)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))
        ) : (
          <div className="empty">
            <Activity size={30} />
            <strong>
              {rows.length
                ? "No matching records yet."
                : `Your ${descriptions[kind].title.toLowerCase()} starts here.`}
            </strong>
            <p>
              {rows.length
                ? "Try a different search."
                : `Add your first ${descriptions[kind].singular} to begin.`}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
function Stat({
  label,
  value,
  unit,
  icon: Icon,
  caption,
  children,
}: {
  label: string;
  value: string | number;
  unit?: string;
  icon: typeof Activity;
  caption: string;
  children?: React.ReactNode;
}) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <Icon size={20} />
      </div>
      <div className="stat-value">
        {value}
        <small>{unit}</small>
      </div>
      <p>{caption}</p>
      {children}
    </article>
  );
}
function ActivityChart({ workspace }: { workspace: Workspace }) {
  const [offset, setOffset] = useState(0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - offset * 7 - 6 + i);
    const key = localDate(d);
    return {
      key,
      label: d.toLocaleDateString("en", { weekday: "short" }),
      minutes: workspace.records.workouts
        .filter((r) => r.date === key)
        .reduce((n, r) => n + r.duration, 0),
    };
  });
  const max = Math.max(60, ...days.map((d) => d.minutes));
  return (
    <section className="panel activity-panel">
      <div className="panel-head">
        <div>
          <h2>Training activity</h2>
          <p className="muted">Minutes trained per day</p>
        </div>
        <div className="week-control">
          <button
            className="icon-button"
            title="Previous week"
            aria-label="Previous week"
            onClick={() => setOffset(offset + 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span>
            {offset === 0
              ? "Last 7 days"
              : `${offset} week${offset === 1 ? "" : "s"} ago`}
          </span>
          <button
            className="icon-button"
            title="Next week"
            aria-label="Next week"
            disabled={!offset}
            onClick={() => setOffset(offset - 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="chart">
        <div className="chart-axis">
          <span>{max}m</span>
          <span>{Math.round(max / 2)}m</span>
          <span>0m</span>
        </div>
        <div className="chart-bars">
          {days.map((d) => (
            <div key={d.key} className="bar-column">
              <svg
                role="img"
                aria-label={`${d.label}: ${d.minutes} minutes`}
                viewBox="0 0 52 130"
                preserveAspectRatio="none"
              >
                <rect
                  x="8"
                  y="0"
                  width="36"
                  height="130"
                  rx="5"
                  fill="#edf0e7"
                />
                <rect
                  x="8"
                  y={130 - (d.minutes / max) * 130}
                  width="36"
                  height={(d.minutes / max) * 130}
                  rx="5"
                  fill={d.key === today() ? "#a4d635" : "#28382b"}
                />
              </svg>
              <span>{d.label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="chart-footer">
        <span>
          <i /> Training minutes
        </span>
        <strong>{days.reduce((n, d) => n + d.minutes, 0)} min total</strong>
      </div>
    </section>
  );
}
function WeightChart({ workspace }: { workspace: Workspace }) {
  const rows = [...workspace.records.progress].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const min = Math.min(...rows.map((r) => r.weight)) - 1,
    max = Math.max(...rows.map((r) => r.weight)) + 1;
  const points = rows.map(
    (r, i) =>
      `${30 + (i * 540) / Math.max(1, rows.length - 1)},${170 - ((r.weight - min) / (max - min)) * 140}`,
  );
  return (
    <section className="panel weight-panel">
      <div className="panel-head">
        <div>
          <h2>Weight trend</h2>
          <p className="muted">Your measurements over time</p>
        </div>
        <strong>{rows.length ? `${fmt(rows.at(-1)!.weight)} kg` : "—"}</strong>
      </div>
      {rows.length ? (
        <>
          <svg
            role="img"
            aria-label="Recorded body weight trend in kilograms"
            viewBox="0 0 600 195"
          >
            <path
              d="M30 30H570M30 100H570M30 170H570"
              stroke="#e4e6dc"
              strokeDasharray="6 6"
            />
            <polyline
              points={points.join(" ")}
              stroke="#49804b"
              fill="none"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {points.map((p, i) => {
              const [cx, cy] = p.split(",");
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r="5"
                  fill="#a4d635"
                  stroke="#28382b"
                >
                  <title>
                    {rows[i].date}: {rows[i].weight} kg
                  </title>
                </circle>
              );
            })}
          </svg>
          <div className="chart-footer">
            <span>{formatDate(rows[0].date)}</span>
            <span>{formatDate(rows.at(-1)!.date)}</span>
          </div>
        </>
      ) : (
        <div className="empty">Add a measurement to see your trend.</div>
      )}
    </section>
  );
}
function RestTimer() {
  const [remaining, setRemaining] = useState(60);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running || remaining === 0) return;
    const deadline = Date.now() + remaining * 1000;
    const interval = setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) setRunning(false);
    }, 200);
    return () => clearInterval(interval);
  }, [running, remaining]);
  return (
    <section className="panel timer-panel">
      <div>
        <h2>Rest timer</h2>
        <p className="muted">Recover between your sets.</p>
      </div>
      <strong>
        {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
      </strong>
      <div className="filters">
        {[30, 60, 90, 120].map((s) => (
          <button
            key={s}
            onClick={() => {
              setRemaining(s);
              setRunning(false);
            }}
          >
            {s}s
          </button>
        ))}
      </div>
      <Button
        variant="contained"
        onClick={() => {
          if (!remaining) setRemaining(60);
          setRunning(!running);
        }}
      >
        {running ? "Pause" : "Start timer"}
      </Button>
    </section>
  );
}
function TrainingCalendar({
  workspace,
  edit,
}: {
  workspace: Workspace;
  edit: (kind: Kind, row?: Item, initial?: Values) => void;
}) {
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const firstDay = (month.getDay() + 6) % 7;
  const count = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  const days = Array.from(
    { length: Math.ceil((firstDay + count) / 7) * 7 },
    (_, i) => i - firstDay + 1,
  );
  function shift(offset: number) {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + offset, 1));
  }
  return (
    <section className="panel calendar-panel">
      <div className="panel-head">
        <div>
          <h2>Training calendar</h2>
          <p className="muted">
            Schedule a session or review completed training.
          </p>
        </div>
        <div className="week-control">
          <button
            className="icon-button"
            aria-label="Previous month"
            onClick={() => shift(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <strong>
            {month.toLocaleDateString("en", { month: "long", year: "numeric" })}
          </strong>
          <button
            className="icon-button"
            aria-label="Next month"
            onClick={() => shift(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span className="calendar-weekday" key={d}>
            {d}
          </span>
        ))}
        {days.map((d, i) => {
          if (d < 1 || d > count)
            return <span key={`blank-${i}`} className="calendar-blank" />;
          const key = localDate(
            new Date(month.getFullYear(), month.getMonth(), d),
          );
          const logged = workspace.records.workouts.filter(
            (r) => r.date === key,
          );
          const planned = workspace.records.schedule.filter(
            (r) => r.date === key,
          );
          return (
            <button
              key={key}
              className={`calendar-day ${key === today() ? "calendar-today" : ""}`}
              aria-label={`${formatDate(key)}, ${logged.length} logged, ${planned.length} scheduled. Schedule workout`}
              onClick={() =>
                edit("schedule", undefined, { name: "", date: key, notes: "" })
              }
            >
              <strong>{d}</strong>
              {logged.length > 0 && (
                <span className="calendar-complete">
                  {logged.length} logged
                </span>
              )}
              {planned.length > 0 && (
                <span className="calendar-planned">
                  {planned.length} planned
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
function Milestones({ workspace }: { workspace: Workspace }) {
  const workouts = workspace.records.workouts.length;
  const habits = workspace.records.habits.filter((h) => h.done).length;
  const goals = workspace.records.goals.filter(
    (g) => g.current >= g.target,
  ).length;
  const achievements = [
    {
      name: "First step",
      description: "Log your first workout",
      earned: workouts >= 1,
      icon: Footprints,
    },
    {
      name: "Building rhythm",
      description: "Complete five workouts",
      earned: workouts >= 5,
      icon: Dumbbell,
    },
    {
      name: "Habits in motion",
      description: "Complete five habits",
      earned: habits >= 5,
      icon: Check,
    },
    {
      name: "Goal reached",
      description: "Complete a personal goal",
      earned: goals >= 1,
      icon: Goal,
    },
  ];
  return (
    <section className="panel">
      <h2>Training milestones</h2>
      <div className="milestone-grid">
        {achievements.map((a) => (
          <article
            key={a.name}
            className={`milestone ${a.earned ? "achieved" : ""}`}
          >
            <a.icon size={25} />
            <strong>{a.name}</strong>
            <small>{a.description}</small>
            <span>{a.earned ? "Earned" : "In progress"}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
type EventInfo = {
  id: string;
  name: string;
  description: string;
  type: string;
  capacity: number;
  booked: number;
  enrolled: boolean;
};
function Community() {
  const [events, setEvents] = useState<EventInfo[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const busyRef = useRef(false);
  useEffect(() => {
    request<EventInfo[]>("/events")
      .then(setEvents)
      .catch((e) => setError(message(e)));
  }, []);
  async function join(e: EventInfo) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(e.id);
    setError("");
    const submit = () =>
      request<{ enrolled: boolean; booked: number }>(
        `/events/${e.id}`,
        "POST",
        { join: !e.enrolled },
      );
    try {
      let result;
      try {
        result = await submit();
      } catch (error) {
        // The API applies the desired membership state atomically. Retrying
        // that same state is safe if the first response was lost in transit.
        if (!(error instanceof TypeError)) throw error;
        result = await submit();
      }
      setEvents((list) =>
        list.map((item) => (item.id === e.id ? { ...item, ...result } : item)),
      );
    } catch (e) {
      setError(message(e));
    } finally {
      busyRef.current = false;
      setBusy("");
    }
  }
  return (
    <>
      {error && <Alert severity="error">{error}</Alert>}
      <div className="community-grid">
        {events.map((e) => (
          <article className="panel event-card" key={e.id}>
            <div className="event-visual">
              <CalendarDays size={44} strokeWidth={1.3} />
              <span>{e.type}</span>
            </div>
            <h2>{e.name}</h2>
            <p>{e.description}</p>
            <progress max={e.capacity} value={e.booked} />
            <small>
              {e.booked} / {e.capacity} enrolled
            </small>
            <Button
              variant="contained"
              disabled={!!busy || (!e.enrolled && e.booked >= e.capacity)}
              onClick={() => join(e)}
            >
              {e.enrolled ? "Leave event" : "Join event"}
            </Button>
          </article>
        ))}
      </div>
    </>
  );
}
type CoachData = {
  people: { id: string; name: string; focus?: string; workouts?: number }[];
  messages: {
    _id: string;
    from: string;
    to: string;
    body: string;
    createdAt: string;
  }[];
  programs: {
    _id: string;
    name: string;
    description: string;
    days: number;
    exercises: string[];
    member: string;
    trainer: string;
  }[];
};
function Coaching({
  user,
  edit,
}: {
  user: User;
  edit: (kind: Kind, row?: Item, initial?: Values) => void;
}) {
  const [data, setData] = useState<CoachData>();
  const [selected, setSelected] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState({
    name: "",
    description: "",
    days: 3,
    exercises: "",
  });
  const refresh = () =>
    request<CoachData>("/coaching").then((d) => {
      setData(d);
      setSelected((s) =>
        d.people.some((p) => p.id === s) ? s : (d.people[0]?.id ?? ""),
      );
    });
  useEffect(() => {
    refresh().catch((e) => setError(message(e)));
  }, []);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await request("/coaching/message", "POST", {
        to: selected,
        body,
        operation: crypto.randomUUID(),
      });
      setBody("");
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function assign(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await request("/coaching/program", "POST", {
        member: selected,
        operation: crypto.randomUUID(),
        plan: {
          ...plan,
          exercises: plan.exercises.split("\n").filter((s) => s.trim()),
        },
      });
      setPlan({ name: "", description: "", days: 3, exercises: "" });
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {error && <Alert severity="error">{error}</Alert>}
      <section className="panel">
        <h2>
          {user.role === "trainer" ? "Your connected members" : "Your trainer"}
        </h2>
        {data?.people.length ? (
          <label className="form-stack">
            Choose a conversation
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              {data.people.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                  {p.focus ? ` · ${p.focus} · ${p.workouts} workouts` : ""}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="empty">
            <MessageCircle size={34} />
            <strong>
              {user.demo
                ? "Explore coaching with a verified account."
                : "No coaching connection yet."}
            </strong>
            <p>
              {user.role === "trainer"
                ? "Members can connect using your email and their consent."
                : "Connect a trainer by email and grant consent in your profile settings."}
            </p>
            {user.role !== "trainer" && (
              <a className="action dark small" href="/app/settings">
                Profile settings <ArrowRight size={17} />
              </a>
            )}
          </div>
        )}
      </section>
      {selected && (
        <>
          <section className="panel">
            <h2>Messages</h2>
            <div className="messages">
              {data?.messages
                .filter((m) => m.from === selected || m.to === selected)
                .map((m) => (
                  <div
                    className={`message ${m.from === user.id ? "mine" : ""}`}
                    key={m._id}
                  >
                    {m.body}
                    <small>{new Date(m.createdAt).toLocaleString()}</small>
                  </div>
                ))}
            </div>
            <form className="form-stack" onSubmit={send}>
              <label>
                Message
                <textarea
                  required
                  maxLength={1500}
                  value={body}
                  placeholder="Write a message…"
                  onChange={(e) => setBody(e.target.value)}
                />
              </label>
              <Button variant="contained" type="submit" disabled={busy}>
                Send message
              </Button>
            </form>
          </section>
          <section className="panel">
            <h2>Assigned programs</h2>
            {data?.programs
              .filter((p) => p.member === selected || p.trainer === selected)
              .map((p) => (
                <article className="record-row" key={p._id}>
                  <div className="record-main">
                    <strong>{p.name}</strong>
                    <p>
                      {p.description} · {p.exercises.join(", ")}
                    </p>
                  </div>
                  {user.role !== "trainer" && (
                    <button
                      className="action dark small"
                      onClick={() =>
                        edit("plans", undefined, {
                          name: p.name,
                          description: p.description,
                          exercises: p.exercises,
                          days: p.days,
                        })
                      }
                    >
                      Save plan
                    </button>
                  )}
                </article>
              ))}
            {user.role === "trainer" && (
              <form className="form-stack" onSubmit={assign}>
                <label>
                  Program name
                  <input
                    required
                    placeholder="e.g. Strength foundations"
                    value={plan.name}
                    onChange={(e) => setPlan({ ...plan, name: e.target.value })}
                  />
                </label>
                <label>
                  Description
                  <textarea
                    required
                    placeholder="Program details"
                    value={plan.description}
                    onChange={(e) =>
                      setPlan({ ...plan, description: e.target.value })
                    }
                  />
                </label>
                <label>
                  Exercises, one per line
                  <textarea
                    required
                    placeholder="Goblet squat"
                    value={plan.exercises}
                    onChange={(e) =>
                      setPlan({ ...plan, exercises: e.target.value })
                    }
                  />
                </label>
                <label>
                  Weekly sessions
                  <input
                    type="number"
                    min="1"
                    max="7"
                    value={plan.days}
                    onChange={(e) =>
                      setPlan({ ...plan, days: Number(e.target.value) })
                    }
                  />
                </label>
                <Button type="submit" variant="contained" disabled={busy}>
                  Assign program
                </Button>
              </form>
            )}
          </section>
        </>
      )}
    </>
  );
}
function SettingsPanel({
  workspace,
  save,
}: {
  workspace: Workspace;
  save: (profile: Profile) => Promise<void>;
}) {
  const [profile, setProfile] = useState(workspace.profile);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setProfile(workspace.profile), [workspace.profile]);
  const fields: Field[] = [
    stringField("name", "Display name", "e.g. Alex Morgan"),
    select("focus", "Fitness focus", [
      "Build strength",
      "Improve endurance",
      "Stay active",
      "Improve mobility",
    ]),
    select("experience", "Experience", [
      "Beginner",
      "Intermediate",
      "Advanced",
    ]),
    numeric("weeklyTarget", "Weekly workout target", 1, 7),
    numeric("waterTarget", "Daily water target (ml)", 500, 6000),
    stringField(
      "trainerEmail",
      "Trainer email (optional)",
      "trainer@example.com",
      true,
    ),
    {
      key: "consent",
      label: "Allow my connected trainer to view my training summary",
      type: "checkbox",
    },
  ];
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await save(profile);
      setNotice("Profile updated.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="panel">
        <h2>Personal profile</h2>
        <p className="muted">
          Set your training targets and manage coach access.
        </p>
        <form onSubmit={submit} className="form-stack">
          <div className="form-grid">
            {fields.map((field) => (
              <FieldInput
                key={field.key}
                field={field}
                value={profile[field.key as keyof Profile]}
                onChange={(value) =>
                  setProfile((p) => ({ ...p, [field.key]: value }))
                }
              />
            ))}
          </div>
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success">{notice}</Alert>}
          <Button type="submit" variant="contained" disabled={busy}>
            Save profile
          </Button>
        </form>
      </section>
      <section className="panel">
        <h2>Data & privacy</h2>
        <p>Download a copy of your personal workspace records and profile.</p>
        <button
          className="action dark small"
          onClick={() => download("trainrung-workspace.json", workspace)}
        >
          <ArrowDownToLine size={18} /> Export workspace
        </button>
        <p>
          <a href="/privacy">Read privacy policy</a>
        </p>
      </section>
    </>
  );
}
function download(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
type AdminData = {
  catalog: { version: number; items: Exercise[] };
  accounts: {
    id: string;
    name: string;
    email: string;
    role: string;
    suspended: boolean;
    verified: boolean;
    version: number;
    feedback: Row<"feedback">[];
  }[];
  audits: { _id: string; action: string; createdAt: string }[];
  stats: { members: number; workouts: number; demos: number };
};
function CatalogAdmin({
  catalog,
  refresh,
}: {
  catalog: AdminData["catalog"];
  refresh: () => Promise<void>;
}) {
  const [selection, setSelection] = useState("");
  const blank: Exercise = {
    name: "",
    group: "Lower body",
    equipment: "",
    level: "Beginner",
    instruction: "",
  };
  const [draft, setDraft] = useState<Exercise>(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const fields: Field[] = [
    stringField("name", "Exercise name", "e.g. Lateral step"),
    select("group", "Muscle group", [
      "Lower body",
      "Upper body",
      "Core",
      "Cardio",
    ]),
    stringField("equipment", "Equipment", "e.g. Bodyweight"),
    select("level", "Experience level", [
      "Beginner",
      "Intermediate",
      "Advanced",
    ]),
    {
      key: "instruction",
      label: "Movement instructions",
      type: "textarea",
      placeholder: "Clear movement cues and setup",
    },
  ];
  function choose(name: string) {
    setSelection(name);
    setDraft(catalog.items.find((e) => e.name === name) ?? blank);
    setError("");
  }
  async function save(remove = false) {
    setBusy(true);
    setError("");
    try {
      await request("/admin/catalog", "POST", {
        version: catalog.version,
        previousName: selection || undefined,
        value: remove ? undefined : draft,
      });
      await refresh();
      choose("");
    } catch (e) {
      setError(message(e));
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }
  return (
    <section className="panel">
      <h2>Exercise catalog</h2>
      <p>
        Maintain the public movement library and routine builder source catalog.
      </p>
      <label>
        Choose an exercise
        <select value={selection} onChange={(e) => choose(e.target.value)}>
          <option value="">Add new exercise</option>
          {catalog.items.map((e) => (
            <option key={e.name}>{e.name}</option>
          ))}
        </select>
      </label>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="form-grid">
          {fields.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={draft[field.key as keyof Exercise]}
              onChange={(value) =>
                setDraft((v) => ({ ...v, [field.key]: value }))
              }
            />
          ))}
        </div>
        {error && <Alert severity="error">{error}</Alert>}
        <div className="row-actions">
          <Button type="submit" variant="contained" disabled={busy}>
            {selection ? "Update exercise" : "Add exercise"}
          </Button>
          {selection && (
            <Button
              color="error"
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              Remove exercise
            </Button>
          )}
        </div>
      </form>
      {confirm && (
        <Dialog open onClose={() => setConfirm(false)}>
          <DialogTitle>Remove {selection}?</DialogTitle>
          <DialogContent>
            This removes the exercise from the public catalog. Existing workout
            records retain their exercise names.
          </DialogContent>
          <DialogActions>
            <Button color="inherit" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button color="error" onClick={() => save(true)} disabled={busy}>
              Remove
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </section>
  );
}
function Admin() {
  const [data, setData] = useState<AdminData>();
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () => request<AdminData>("/admin").then(setData);
  useEffect(() => {
    refresh().catch((e) => setError(message(e)));
  }, []);
  async function modify(
    a: AdminData["accounts"][number],
    changes: { role?: string; suspended?: boolean },
  ) {
    setBusy(true);
    setError("");
    try {
      await request(`/admin/${a.id}`, "PATCH", {
        role: a.role,
        suspended: a.suspended,
        version: a.version,
        ...changes,
      });
      await refresh();
    } catch (e) {
      setError(message(e));
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {error && <Alert severity="error">{error}</Alert>}
      {data && (
        <>
          <div className="stats-grid">
            <Stat
              icon={Activity}
              label="Accounts"
              value={data.stats.members}
              caption="Registered users"
            />
            <Stat
              icon={Dumbbell}
              label="Workouts"
              value={data.stats.workouts}
              caption="Logged sessions"
            />
            <Stat
              icon={Footprints}
              label="Demo workspaces"
              value={data.stats.demos}
              caption="Synthetic data"
            />
          </div>
          <section className="panel">
            <div className="panel-head">
              <h2>Account management</h2>
              <button
                className="action dark small"
                onClick={() => download("trainrung-admin-report.json", data)}
              >
                <ArrowDownToLine size={17} /> Export report
              </button>
            </div>
            <input
              type="search"
              aria-label="Search accounts"
              placeholder="Search by name or email…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {data.accounts
              .filter((a) =>
                `${a.name} ${a.email}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((a) => (
                <article key={a.id} className="record-row">
                  <div className="record-main">
                    <strong>{a.name}</strong>
                    <small>
                      {a.email} ·{" "}
                      {a.verified ? "Verified" : "Pending verification"}
                    </small>
                  </div>
                  {a.role === "admin" ? (
                    <span>Administrator</span>
                  ) : (
                    <>
                      <select
                        aria-label={`Role for ${a.name}`}
                        value={a.role}
                        disabled={busy}
                        onChange={(e) => modify(a, { role: e.target.value })}
                      >
                        <option value="member">Member</option>
                        <option value="trainer">Trainer</option>
                      </select>
                      <button
                        className="action dark small"
                        disabled={busy}
                        onClick={() => modify(a, { suspended: !a.suspended })}
                      >
                        {a.suspended ? "Restore" : "Suspend"}
                      </button>
                    </>
                  )}
                </article>
              ))}
          </section>
          <CatalogAdmin catalog={data.catalog} refresh={refresh} />
          <section className="panel">
            <h2>Member feedback</h2>
            {data.accounts.flatMap((a) =>
              a.feedback.map((f) => (
                <article className="record-row" key={f.id}>
                  <div className="record-main">
                    <strong>{f.subject}</strong>
                    <small>{a.name}</small>
                    <p>{f.message}</p>
                  </div>
                </article>
              )),
            )}
          </section>
          <section className="panel">
            <h2>Access audit</h2>
            {data.audits.map((a) => (
              <article className="record-row" key={a._id}>
                <div className="record-main">
                  <strong>{a.action}</strong>
                  <small>{new Date(a.createdAt).toLocaleString()}</small>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </>
  );
}
const pageTitles: Record<string, [string, string]> = {
  overview: ["Your overview", "A little better, every day."],
  workouts: ["Workouts", "Plan, log and review your training sessions."],
  plans: ["Training plans", "Build routines that fit your goals."],
  nutrition: ["Nutrition", "Track the fuel that powers your day."],
  recovery: ["Recovery", "Hydrate, rest and come back stronger."],
  progress: ["Progress", "See what your consistency is building."],
  goals: ["Goals & habits", "Make small steps add up."],
  coaching: ["Coaching", "Connect with a trainer and work toward your goals."],
  events: ["Community", "Join a class, workshop or challenge."],
  settings: ["Settings", "Make Trainrung work for you."],
  admin: ["Administration", "Manage access, feedback and platform activity."],
};
export function Dashboard({
  user,
  workspace,
  update,
}: {
  user: User;
  workspace: Workspace;
  update: (s: Snapshot) => void;
}) {
  const [page, setPage] = useState(
    location.pathname.split("/")[2] || "overview",
  );
  const [mobile, setMobile] = useState(false);
  const [editor, setEditor] = useState<{
    kind: Kind;
    row?: Item;
    initial?: Values;
  }>();
  const [deleting, setDeleting] = useState<{ kind: Kind; row: Item }>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [library, setLibrary] = useState(false);
  const [group, setGroup] = useState("Full body");
  const [checkIn, setCheckIn] = useState(false);
  useEffect(() => {
    if (location.pathname !== "/app/workouts") return;
    const name = new URLSearchParams(location.search).get("exercise");
    if (!name) return;
    let active = true;
    request<Exercise[]>("/exercises")
      .then((catalog) => {
        if (!active) return;
        const selected = catalog.find((exercise) => exercise.name === name);
        history.replaceState({}, "", "/app/workouts");
        if (!selected) {
          setError(
            "This movement is no longer available. Choose an exercise from the library.",
          );
          return;
        }
        setEditor(
          (current) =>
            current ?? {
              kind: "workouts",
              initial: {
                ...descriptions.workouts.initial,
                name: `${selected.name} session`,
                date: today(),
                sets: [
                  { exercise: selected.name, count: 1, reps: 1, weight: 0 },
                ],
              },
            },
        );
      })
      .catch((error) => {
        if (active) setError(message(error));
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!mobile) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobile(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [mobile]);
  useEffect(() => {
    if (page !== "overview") return;
    let active = true;
    request<{ show: boolean }>(`/recommend/check-in?date=${today()}`)
      .then((data) => {
        if (active) setCheckIn(data.show);
      })
      .catch(() => {
        if (active) setCheckIn(false);
      });
    return () => {
      active = false;
    };
  }, [page, workspace.version]);
  useEffect(() => {
    const listener = () =>
      setPage(location.pathname.split("/")[2] || "overview");
    window.addEventListener("popstate", listener);
    return () => window.removeEventListener("popstate", listener);
  }, []);
  useEffect(() => {
    document.title = `${pageTitles[page]?.[0] ?? "Workspace"} — Trainrung`;
  }, [page]);
  function navigate(key: string) {
    history.pushState({}, "", `/app/${key}`);
    setPage(key);
    setMobile(false);
    setLibrary(false);
    setError("");
    setNotice("");
    window.scrollTo(0, 0);
  }
  function edit(kind: Kind, row?: Item, initial?: Values) {
    setEditor({ kind, row, initial });
  }
  async function mutate(kind: Kind | "profile", value?: unknown, id?: string) {
    if (busyRef.current) throw new Error("A save is already in progress.");
    busyRef.current = true;
    setBusy(true);
    try {
      const result = await request<Snapshot>(
        `/workspace/${kind}`,
        kind === "profile" ? "PATCH" : "POST",
        {
          version: workspace.version,
          operation: crypto.randomUUID(),
          id,
          value,
        },
      );
      update(result);
      setNotice("Changes saved.");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        const latest = await request<Snapshot>("/workspace");
        update(latest);
      }
      throw e;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function remove() {
    if (!deleting) return;
    try {
      await mutate(deleting.kind, undefined, deleting.row.id);
      setDeleting(undefined);
    } catch (e) {
      setError(message(e));
      setDeleting(undefined);
    }
  }
  async function signOut() {
    try {
      await request("/auth/logout", "POST");
      location.assign("/");
    } catch (e) {
      setError(message(e));
    }
  }
  async function recommendPlan() {
    setBusy(true);
    try {
      const draft = await request<Values>("/recommend", "POST", { group });
      edit("plans", undefined, draft);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const records = workspace.records;
  const day = today();
  const weekDate = new Date();
  weekDate.setDate(weekDate.getDate() - 6);
  const weekStart = localDate(weekDate);
  const weekly = records.workouts.filter(
    (w) => w.date >= weekStart && w.date <= day,
  );
  const water = records.hydration
    .filter((r) => r.date === day)
    .reduce((n, r) => n + r.amount, 0);
  const meals = records.nutrition.filter((r) => r.date === day);
  const sleep = records.recovery
    .filter((r) => r.date === day)
    .reduce((n, r) => n + r.hours, 0);
  const calories = meals.reduce((n, r) => n + r.calories, 0);
  const list = (kind: Kind, extra?: (r: Item) => React.ReactNode) => (
    <RecordList
      kind={kind}
      workspace={workspace}
      edit={edit}
      remove={(k, r) => setDeleting({ kind: k, row: r })}
      extra={extra}
    />
  );
  const activePage = pageTitles[page] ? page : "overview";
  const currentDate = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());
  return (
    <div className="workspace">
      <aside
        id="workspace-menu"
        className={`sidebar ${mobile ? "sidebar-open" : ""}`}
      >
        <div className="sidebar-brand">
          <Brand />
          <button
            className="icon-button mobile-menu"
            aria-label="Close menu"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
        </div>
        <div className="sidebar-bag-zipper" aria-hidden="true" />
        <div className="sidebar-caption">WORKSPACE</div>
        <nav aria-label="Workspace navigation">
          {[
            ...nav,
            ...(user.role === "admin"
              ? [{ key: "admin", label: "Administration", icon: ShieldCheck }]
              : []),
          ].map((item) => (
            <a
              key={item.key}
              href={`/app/${item.key}`}
              aria-current={activePage === item.key ? "page" : undefined}
              className={activePage === item.key ? "active" : ""}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
                  e.preventDefault();
                  navigate(item.key);
                }
              }}
            >
              <item.icon size={20} />
              <span>{item.label}</span>
              {activePage === item.key && <span className="nav-dot" />}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-avatar">
            {workspace.profile.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <strong>{workspace.profile.name}</strong>
            <small>{user.demo ? "Demo member" : user.role}</small>
          </div>
          <button
            className="icon-button"
            title="Sign out"
            aria-label="Sign out"
            onClick={signOut}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <main className="workspace-main">
        <header className="workspace-top">
          <button
            className="gym-bag-trigger mobile-menu workspace-bag-trigger"
            aria-label="Open navigation"
            aria-expanded={mobile}
            aria-controls="workspace-menu"
            onClick={() => setMobile(true)}
          >
            <span className="bag-icon" aria-hidden="true">
              <MoreHorizontal size={20} />
            </span>
          </button>
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <ChevronRight size={14} />
            <button onClick={() => navigate("overview")}>Workspace</button>
            <ChevronRight size={14} />
            <span aria-current="page">{pageTitles[activePage][0]}</span>
          </nav>
          <div className="top-right">
            <span>{currentDate}</span>
            <div className="profile-avatar" aria-label={workspace.profile.name}>
              {workspace.profile.name.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>
        <div className="workspace-body">
          <div className="page-head">
            <div>
              <span className="eyebrow">
                <span className="status-dot" />
                {user.demo ? "DEMO WORKSPACE" : "YOUR TRAINING WORKSPACE"}
              </span>
              <h1>
                {activePage === "overview"
                  ? `Ready, ${workspace.profile.name.split(" ")[0]}.`
                  : pageTitles[activePage][0]}
              </h1>
              <p>{pageTitles[activePage][1]}</p>
            </div>
            {activePage === "overview" && (
              <button className="action dark" onClick={() => edit("workouts")}>
                <Plus size={20} /> Log workout
              </button>
            )}
          </div>
          {error && (
            <Alert severity="error" onClose={() => setError("")}>
              {error}
            </Alert>
          )}
          {notice && (
            <Alert severity="success" onClose={() => setNotice("")}>
              {notice}
            </Alert>
          )}
          {activePage === "overview" && (
            <>
              <div className="dashboard-hero">
                <div>
                  <span className="eyebrow light">
                    <span className="status-dot" /> YOUR WEEKLY TARGET
                  </span>
                  <h2>KEEP SHOWING UP.</h2>
                  <p>
                    {weekly.length} of {workspace.profile.weeklyTarget} workouts
                    completed this week.
                  </p>
                  <progress
                    value={Math.min(
                      weekly.length,
                      workspace.profile.weeklyTarget,
                    )}
                    max={workspace.profile.weeklyTarget}
                  />
                  <button
                    className="action lime small"
                    onClick={() => navigate("plans")}
                  >
                    View training plans <ArrowUpRight size={17} />
                  </button>
                </div>
                <div className="hero-number">
                  {String(weekly.length).padStart(2, "0")}
                  <small>
                    {" "}
                    / {String(workspace.profile.weeklyTarget).padStart(2, "0")}
                  </small>
                </div>
              </div>
              {checkIn && (
                <section className="panel panel-head">
                  <div>
                    <h2>Pick up your rhythm.</h2>
                    <p className="muted">
                      Your weekly activity is below your target. Consider
                      planning a comfortable next session.
                    </p>
                  </div>
                  <button
                    className="action dark small"
                    onClick={() => navigate("plans")}
                  >
                    View plans <ArrowRight size={17} />
                  </button>
                </section>
              )}
              <div className="stats-grid">
                <Stat
                  label="Sessions"
                  icon={Dumbbell}
                  value={weekly.length}
                  unit={` / ${workspace.profile.weeklyTarget}`}
                  caption="Last 7 days"
                />
                <Stat
                  label="Training time"
                  icon={Clock}
                  value={weekly.reduce((n, w) => n + w.duration, 0)}
                  unit=" min"
                  caption="Last 7 days"
                />
                <Stat
                  label="Water today"
                  icon={Droplets}
                  value={fmt(water / 1000)}
                  unit=" L"
                  caption={`Target ${fmt(workspace.profile.waterTarget / 1000)} L`}
                >
                  <progress
                    max={workspace.profile.waterTarget}
                    value={Math.min(water, workspace.profile.waterTarget)}
                  />
                </Stat>
                <Stat
                  label="Sleep today"
                  icon={Moon}
                  value={fmt(sleep)}
                  unit=" hrs"
                  caption="Logged recovery"
                />
              </div>
              <div className="dashboard-grid">
                <ActivityChart workspace={workspace} />
                <section className="panel quick-panel">
                  <h2>Today's check-in</h2>
                  <p className="muted">Small actions build momentum.</p>
                  <button onClick={() => edit("hydration")}>
                    <span className="quick-icon water">
                      <Droplets />
                    </span>
                    <span>
                      <strong>Log water</strong>
                      <small>{fmt(water / 1000)} L today</small>
                    </span>
                    <Plus size={18} />
                  </button>
                  <button onClick={() => edit("nutrition")}>
                    <span className="quick-icon food">
                      <Utensils />
                    </span>
                    <span>
                      <strong>Log a meal</strong>
                      <small>{calories} kcal today</small>
                    </span>
                    <Plus size={18} />
                  </button>
                  <button onClick={() => edit("recovery")}>
                    <span className="quick-icon sleep">
                      <Moon />
                    </span>
                    <span>
                      <strong>Log sleep</strong>
                      <small>{sleep} hours today</small>
                    </span>
                    <Plus size={18} />
                  </button>
                </section>
              </div>
              {(records.schedule.some((s) => s.date >= day) ||
                records.goals.some(
                  (g) => g.current < g.target && g.deadline <= day,
                )) && (
                <section className="panel">
                  <h2>Upcoming & due</h2>
                  {records.schedule
                    .filter((s) => s.date >= day)
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .slice(0, 3)
                    .map((s) => (
                      <article className="record-row" key={s.id}>
                        <div className="row-mark">
                          <CalendarDays size={20} />
                        </div>
                        <div className="record-main">
                          <strong>{s.name}</strong>
                          <small>
                            {s.date === day ? "Today" : formatDate(s.date)}
                          </small>
                        </div>
                        <button
                          className="inline-action"
                          onClick={() => navigate("workouts")}
                        >
                          View calendar <ChevronRight size={16} />
                        </button>
                      </article>
                    ))}
                  {records.goals
                    .filter((g) => g.current < g.target && g.deadline <= day)
                    .map((g) => (
                      <article className="record-row" key={g.id}>
                        <div className="row-mark">
                          <Goal size={20} />
                        </div>
                        <div className="record-main">
                          <strong>{g.name}</strong>
                          <small>
                            {g.deadline === day
                              ? "Due today"
                              : "Target date passed"}
                          </small>
                        </div>
                        <button
                          className="inline-action"
                          onClick={() => navigate("goals")}
                        >
                          Review goal <ChevronRight size={16} />
                        </button>
                      </article>
                    ))}
                </section>
              )}
              <section className="panel">
                <div className="panel-head">
                  <h2>Recent workouts</h2>
                  <button
                    className="inline-action"
                    onClick={() => navigate("workouts")}
                  >
                    View all <ArrowRight size={17} />
                  </button>
                </div>
                {[...records.workouts]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 3)
                  .map((r) => (
                    <article className="record-row" key={r.id}>
                      <div className="row-mark">
                        <Dumbbell size={20} />
                      </div>
                      <div className="record-main">
                        <strong>{r.name}</strong>
                        <small>
                          {formatDate(r.date)} · {r.duration} min ·{" "}
                          {r.sets.reduce((n, s) => n + s.count, 0)} sets
                        </small>
                      </div>
                      <button
                        className="icon-button"
                        aria-label={`Edit ${r.name}`}
                        onClick={() => edit("workouts", r as unknown as Item)}
                      >
                        <ChevronRight />
                      </button>
                    </article>
                  ))}
                {!records.workouts.length && (
                  <div className="empty">
                    Your first session is the start of your story.
                  </div>
                )}
              </section>
            </>
          )}
          {activePage === "workouts" && (
            <>
              <div className="dashboard-grid">
                <ActivityChart workspace={workspace} />
                <RestTimer />
              </div>
              <TrainingCalendar workspace={workspace} edit={edit} />
              {list("schedule", (r) => (
                <button
                  className="action dark small"
                  onClick={() =>
                    edit("workouts", undefined, {
                      ...descriptions.workouts.initial,
                      name: r.name,
                      date: today(),
                      notes: r.notes,
                      scheduleId: r.id,
                    })
                  }
                >
                  Log session
                </button>
              ))}
              <div className="panel-head library-toggle">
                <h2>Movement library</h2>
                <Button
                  onClick={() => setLibrary(!library)}
                  endIcon={<BookOpen size={18} />}
                  color="inherit"
                >
                  {library ? "Hide library" : "Browse exercises"}
                </Button>
              </div>
              {library && <ExerciseLibrary compact />}
              {list("workouts")}
            </>
          )}
          {activePage === "plans" && (
            <>
              <section className="panel recommendation">
                <div>
                  <span className="eyebrow">
                    <Sparkles size={17} /> ROUTINE BUILDER
                  </span>
                  <h2>Find a routine for your goals.</h2>
                  <p>
                    Generate a personalized draft from the exercise library and
                    review it before saving.
                  </p>
                </div>
                <div className="recommend-form">
                  <label>
                    Focus area
                    <select
                      value={group}
                      onChange={(e) => setGroup(e.target.value)}
                    >
                      {[
                        "Full body",
                        "Upper body",
                        "Lower body",
                        "Core",
                        "Cardio",
                      ].map((g) => (
                        <option key={g}>{g}</option>
                      ))}
                    </select>
                  </label>
                  <Button
                    variant="contained"
                    disabled={busy}
                    onClick={recommendPlan}
                  >
                    Create draft <Sparkles size={17} />
                  </Button>
                </div>
              </section>
              {list("plans", (r) => (
                <button
                  className="action dark small"
                  onClick={() =>
                    edit("workouts", undefined, {
                      ...descriptions.workouts.initial,
                      name: r.name,
                      date: today(),
                      sets: (r.exercises as string[]).map((exercise) => ({
                        exercise,
                        reps: 10,
                        count: 3,
                        weight: 0,
                      })),
                    })
                  }
                >
                  Log session
                </button>
              ))}
            </>
          )}
          {activePage === "nutrition" && (
            <>
              <div className="stats-grid">
                {[
                  {
                    label: "Calories",
                    value: calories,
                    unit: " kcal",
                    icon: Flame,
                  },
                  ...(["protein", "carbs", "fat"] as const).map((m) => ({
                    label: m[0].toUpperCase() + m.slice(1),
                    value: fmt(meals.reduce((n, r) => n + r[m], 0)),
                    unit: " g",
                    icon: Utensils,
                  })),
                ].map((s) => (
                  <Stat key={s.label} {...s} caption="Today’s intake" />
                ))}
              </div>
              {list("nutrition")}
            </>
          )}
          {activePage === "recovery" && (
            <>
              <div className="stats-grid">
                <Stat
                  label="Hydration"
                  value={fmt(water / 1000)}
                  unit=" L"
                  icon={Droplets}
                  caption={`Target ${fmt(workspace.profile.waterTarget / 1000)} L`}
                >
                  <progress
                    max={workspace.profile.waterTarget}
                    value={Math.min(water, workspace.profile.waterTarget)}
                  />
                </Stat>
                <Stat
                  label="Sleep"
                  value={fmt(sleep)}
                  unit=" hrs"
                  icon={Moon}
                  caption="Today’s sleep"
                />
              </div>
              {list("hydration")}
              {list("recovery")}
            </>
          )}
          {activePage === "progress" && (
            <>
              <WeightChart workspace={workspace} />
              <section className="panel">
                <h2>Personal bests</h2>
                {[
                  ...new Set(
                    records.workouts.flatMap((w) =>
                      w.sets.map((s) => s.exercise),
                    ),
                  ),
                ]
                  .map((name) => ({
                    name,
                    best: Math.max(
                      0,
                      ...records.workouts.flatMap((w) =>
                        w.sets
                          .filter((s) => s.exercise === name)
                          .map((s) => s.weight),
                      ),
                    ),
                  }))
                  .filter((e) => e.best > 0)
                  .map((e) => (
                    <article className="record-row" key={e.name}>
                      <div className="record-main">
                        <strong>{e.name}</strong>
                      </div>
                      <strong>{e.best} kg</strong>
                    </article>
                  ))}
                {!records.workouts.length && (
                  <p className="muted">
                    Log weighted sets to see personal bests.
                  </p>
                )}
              </section>
              {list("progress")}
            </>
          )}
          {activePage === "goals" && (
            <>
              <Milestones workspace={workspace} />
              {list("goals")}
              {list("habits", (r) => (
                <button
                  className="action small dark"
                  disabled={busy}
                  onClick={() =>
                    mutate(
                      "habits",
                      { name: r.name, date: r.date, done: !r.done },
                      r.id,
                    ).catch((e) => setError(message(e)))
                  }
                >
                  {r.done ? "Undo" : "Complete"}
                </button>
              ))}
            </>
          )}
          {activePage === "coaching" && <Coaching user={user} edit={edit} />}
          {activePage === "events" && <Community />}
          {activePage === "settings" && (
            <>
              <SettingsPanel
                workspace={workspace}
                save={(p) => mutate("profile", p)}
              />
              {list("feedback")}
            </>
          )}
          {activePage === "admin" &&
            (user.role === "admin" ? (
              <Admin />
            ) : (
              <Alert severity="error">Administrator access required.</Alert>
            ))}
          <footer className="workspace-footer">
            <span>Trainrung · One step at a time.</span>
            <a href="/privacy">Privacy</a>
          </footer>
        </div>
      </main>
      {editor && (
        <RecordEditor
          key={`${editor.kind}-${editor.row?.id ?? "new"}`}
          {...editor}
          onClose={() => setEditor(undefined)}
          onSave={(value) => mutate(editor.kind, value, editor.row?.id)}
        />
      )}
      {deleting && (
        <Dialog open onClose={() => setDeleting(undefined)}>
          <DialogTitle>
            Delete {descriptions[deleting.kind].singular}?
          </DialogTitle>
          <DialogContent>
            This will permanently remove the selected record from your
            workspace.
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleting(undefined)} color="inherit">
              Cancel
            </Button>
            <Button color="error" onClick={remove} disabled={busy}>
              Delete
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  );
}
