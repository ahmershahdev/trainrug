import { useEffect, useState } from "react";
import { Alert } from "@mui/material";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CirclePlay,
  Clock3,
  Dumbbell,
  Filter,
  Search,
  ShieldCheck,
  Target,
  X,
} from "lucide-react";
import type { Exercise } from "../shared/domain";
import {
  exercisePath,
  exerciseSlug,
  findExercise,
  guideFor,
  mediaFor,
} from "../shared/exercise-guides";
import { request, type Session } from "./api";
import { Breadcrumb, message } from "./main";

const categories = ["All", "Upper body", "Lower body", "Core", "Cardio"];
const levels = ["All levels", "Beginner", "Intermediate", "Advanced"];
const formatDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function useCatalog() {
  const [catalog, setCatalog] = useState<Exercise[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    request<Exercise[]>("/exercises")
      .then((items) => {
        if (active) setCatalog(items);
      })
      .catch((error) => {
        if (active) setError(message(error));
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  return { catalog, error, retry: () => setAttempt((value) => value + 1) };
}
function ExerciseCard({
  exercise,
  catalog,
  compact = false,
}: {
  exercise: Exercise;
  catalog: Exercise[];
  compact?: boolean;
}) {
  const guide = guideFor(exercise);
  const media = mediaFor(exercise);
  const path = exercisePath(exercise, catalog);
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="movement-card">
      <a
        className={`movement-media ${media ? "" : "movement-fallback"}`}
        href={path}
        aria-label={`View ${exercise.name} exercise guide`}
      >
        {media ? (
          <img
            src={media.poster}
            alt={`${exercise.name} illustrated form positions`}
            loading="lazy"
            width="960"
            height="540"
          />
        ) : (
          <Dumbbell size={48} strokeWidth={1.5} />
        )}
        <span className="movement-group">{exercise.group}</span>
        {media && (
          <span className="media-duration">
            <CirclePlay size={15} />
            {formatDuration(media.duration)}
          </span>
        )}
      </a>
      <div className="movement-content">
        <div className="movement-meta">
          <span>{exercise.equipment}</span>
          <span>{exercise.level}</span>
        </div>
        <h3>
          <a href={path}>{exercise.name}</a>
        </h3>
        <p className="movement-muscles">
          {guide ? guide.primary.join(" · ") : exercise.group}
        </p>
        {compact ? (
          <>
            <button
              className="inline-action"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "Hide instructions" : "Quick technique"}
              <ChevronRight size={17} />
            </button>
            {expanded && (
              <p className="movement-quick">{exercise.instruction}</p>
            )}
            <a className="movement-link" href={path}>
              Full guide <ArrowUpRight size={17} />
            </a>
          </>
        ) : (
          <a className="movement-link" href={path}>
            Movement guide <ArrowUpRight size={17} />
          </a>
        )}
      </div>
    </article>
  );
}
export function ExerciseLibrary({ compact = false }: { compact?: boolean }) {
  const { catalog, error, retry } = useCatalog();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [equipment, setEquipment] = useState("All equipment");
  const [level, setLevel] = useState("All levels");
  const items = catalog ?? [];
  const equipmentOptions = [
    "All equipment",
    ...Array.from(new Set(items.map((e) => e.equipment))).sort((a, b) =>
      a.localeCompare(b),
    ),
  ];
  const search = query.trim().toLowerCase();
  const results = items.filter((exercise) => {
    const guide = guideFor(exercise);
    return (
      (category === "All" || exercise.group === category) &&
      (equipment === "All equipment" || exercise.equipment === equipment) &&
      (level === "All levels" || exercise.level === level) &&
      [
        exercise.name,
        exercise.group,
        exercise.equipment,
        exercise.level,
        guide?.pattern,
        ...(guide?.primary ?? []),
        ...(guide?.supporting ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search)
    );
  });
  const active =
    query !== "" ||
    category !== "All" ||
    equipment !== "All equipment" ||
    level !== "All levels";
  const featured =
    items.find((e) => exerciseSlug(e.name) === "goblet-squat" && mediaFor(e)) ??
    items.find((e) => mediaFor(e));
  const featuredMedia = featured ? mediaFor(featured) : null;
  const Container = compact ? "section" : "main";
  function reset() {
    setQuery("");
    setCategory("All");
    setEquipment("All equipment");
    setLevel("All levels");
  }
  return (
    <Container
      className={
        compact ? "movement-library compact-library" : "movement-library"
      }
    >
      {!compact && (
        <section
          className={
            catalog && !featuredMedia
              ? "movement-hero movement-hero-text"
              : "movement-hero"
          }
        >
          <div className="movement-hero-content">
            <Breadcrumb label="Exercise library" />
            <span className="eyebrow">
              <span className="status-dot" /> THE MOVEMENT LIBRARY
            </span>
            <h1>
              TRAIN WITH
              <br />
              <em>PURPOSE.</em>
            </h1>
            <p>
              Understand each movement before you perform it. Explore
              step-by-step technique guides, target muscles, and original
              illustrated training clips.
            </p>
            <a href="#movement-catalog" className="action lime">
              Explore exercises <ArrowRight size={20} />
            </a>
          </div>
          {featured && featuredMedia ? (
            <a
              href={exercisePath(featured, items)}
              className="movement-feature"
              aria-label={`Featured ${featured.name} guide`}
            >
              <img
                src={featuredMedia.poster}
                alt={`${featured.name} illustrated setup and working position`}
                width="960"
                height="540"
              />
              <div className="feature-caption">
                <div>
                  <span>FEATURED MOVEMENT</span>
                  <h2>{featured.name}</h2>
                  <small>
                    {featured.group} · {featured.equipment}
                  </small>
                </div>
                <span className="feature-play">
                  <CirclePlay size={30} />
                </span>
              </div>
            </a>
          ) : !catalog ? (
            <div className="movement-feature movement-feature-placeholder" />
          ) : null}
        </section>
      )}
      <section
        id={compact ? undefined : "movement-catalog"}
        className={
          compact
            ? "movement-catalog compact-catalog"
            : "movement-catalog section-wrap"
        }
      >
        {!compact && (
          <div className="movement-catalog-title">
            <div>
              <span className="eyebrow">FIND YOUR NEXT MOVE</span>
              <h2>Exercise library</h2>
            </div>
            <p>Filter by muscle group, equipment or experience level.</p>
          </div>
        )}
        <div className="movement-controls">
          <label className="movement-search">
            <Search size={20} />
            <input
              type="search"
              aria-label="Search exercises"
              placeholder="Search exercise, muscle or equipment…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="icon-button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                <X size={17} />
              </button>
            )}
          </label>
          <div className="movement-selects">
            <label>
              Equipment
              <select
                aria-label="Equipment"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
              >
                {equipmentOptions.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Experience
              <select
                aria-label="Experience"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                {levels.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="movement-group-bar" aria-label="Filter by muscle group">
          {categories.map((c) => (
            <button
              key={c}
              className={c === category ? "selected" : ""}
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              {c}
              <span>
                {items.filter((e) => c === "All" || e.group === c).length}
              </span>
            </button>
          ))}
        </div>
        <div className="movement-results">
          <p aria-live="polite">
            {results.length} movement{results.length === 1 ? "" : "s"}{" "}
            {active ? "matching your filters" : "available"}
          </p>
          {active && (
            <button className="inline-action" onClick={reset}>
              <X size={16} /> Clear filters
            </button>
          )}
        </div>
        {error && (
          <Alert
            severity="error"
            action={
              <button className="inline-action" onClick={retry}>
                Retry
              </button>
            }
          >
            {error}
          </Alert>
        )}
        {!catalog && !error && (
          <div
            className="movement-skeleton-grid"
            aria-label="Loading exercises"
          >
            {[1, 2, 3].map((n) => (
              <div key={n} />
            ))}
          </div>
        )}
        <div className="movement-grid">
          {results.map((exercise) => (
            <ExerciseCard
              key={exercise.name}
              exercise={exercise}
              catalog={items}
              compact={compact}
            />
          ))}
        </div>
        {catalog && !results.length && (
          <div className="empty movement-empty">
            <Filter size={30} />
            <h3>No matching movements</h3>
            <p>
              Try a different search, or clear the filters to see the complete
              library.
            </p>
            <button className="action dark small" onClick={reset}>
              Clear filters
            </button>
          </div>
        )}
        {!compact && (
          <div className="movement-note">
            <ShieldCheck size={23} />
            <p>
              Use the guides to learn the movement, choose a comfortable range
              and progress gradually. The clips are AI-illustrated positions
              with timed cues. Seek qualified guidance if you experience pain or
              have an injury.
            </p>
          </div>
        )}
      </section>
    </Container>
  );
}

function VideoGuide({ exercise }: { exercise: Exercise }) {
  const media = mediaFor(exercise);
  const [failed, setFailed] = useState(false);
  if (!media) return null;
  return (
    <section className="guide-video-panel">
      <div className="guide-video-title">
        <span>
          <CirclePlay size={17} /> TECHNIQUE VIDEO
        </span>
        <span>
          <Clock3 size={15} />
          {formatDuration(media.duration)}
        </span>
      </div>
      {failed ? (
        <div className="guide-video-error">
          <Dumbbell size={36} />
          <p>
            The video could not be loaded. The movement steps below are
            available to read.
          </p>
          <button
            className="action lime small"
            onClick={() => setFailed(false)}
          >
            Retry video
          </button>
        </div>
      ) : (
        <video
          controls
          playsInline
          preload="none"
          poster={media.poster}
          onError={() => setFailed(true)}
          aria-label={`${exercise.name} illustrated technique guide`}
        >
          <source src={media.video} type="video/mp4" />
          <track
            src={media.captions}
            kind="captions"
            srcLang="en"
            label="English coaching cues"
          />
          <p>
            Your browser cannot play this video. Use the written movement guide
            below.
          </p>
        </video>
      )}
      <p>
        <span className="status-dot" /> AI-illustrated key positions · timed,
        silent coaching cues
      </p>
    </section>
  );
}
export function ExerciseDetail({
  slug,
  session,
}: {
  slug: string;
  session: Session | null;
}) {
  const { catalog, error, retry } = useCatalog();
  const exercise = catalog ? findExercise(catalog, slug) : null;
  const guide = exercise ? guideFor(exercise) : null;
  if (error)
    return (
      <main className="section-wrap">
        <Alert severity="error">{error}</Alert>
        <button className="action dark" onClick={retry}>
          Retry
        </button>
      </main>
    );
  if (!catalog)
    return (
      <main className="center-screen">
        <Dumbbell size={32} />
        <p role="status">Loading movement guide…</p>
      </main>
    );
  if (!exercise)
    return (
      <main className="center-screen">
        <h1>Movement not found.</h1>
        <p>This exercise may have been removed or renamed.</p>
        <a href="/exercises" className="action dark">
          Back to exercise library
          <ArrowRight />
        </a>
      </main>
    );
  const related = catalog
    .filter((e) => e.name !== exercise.name)
    .sort(
      (a, b) =>
        Number(b.group === exercise.group) - Number(a.group === exercise.group),
    )
    .slice(0, 3);
  const workoutUrl = `/app/workouts?exercise=${encodeURIComponent(exercise.name)}`;
  return (
    <main className="exercise-guide">
      <div className="guide-wrap">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <ChevronRight size={14} />
          <a href="/exercises">Exercise library</a>
          <ChevronRight size={14} />
          <span aria-current="page">{exercise.name}</span>
        </nav>
        <a href="/exercises" className="guide-back">
          <ArrowLeft size={16} /> All exercises
        </a>
        <div className="guide-intro">
          <div>
            <div className="guide-tags">
              <span>{exercise.group}</span>
              <span>{exercise.level}</span>
              {guide && <span>{guide.pattern}</span>}
            </div>
            <h1>{exercise.name}</h1>
            <p>{guide?.summary ?? exercise.instruction}</p>
          </div>
          <a
            href={
              session?.user
                ? workoutUrl
                : `/login?next=${encodeURIComponent(workoutUrl)}`
            }
            className="action dark guide-log"
          >
            Log this exercise <ArrowUpRight size={19} />
          </a>
        </div>
        <div className="guide-top-grid">
          <VideoGuide exercise={exercise} />
          <aside className="guide-facts">
            <h2>Movement overview</h2>
            <div>
              <span>
                <Dumbbell size={18} /> Equipment
              </span>
              <strong>{exercise.equipment}</strong>
            </div>
            <div>
              <span>
                <Activity size={18} /> Difficulty
              </span>
              <strong>{exercise.level}</strong>
            </div>
            {guide && (
              <>
                <div>
                  <span>
                    <Target size={18} /> Primary muscles
                  </span>
                  <strong>{guide.primary.join(", ")}</strong>
                </div>
                <div>
                  <span>
                    <Activity size={18} /> Supporting muscles
                  </span>
                  <strong>{guide.supporting.join(", ")}</strong>
                </div>
              </>
            )}
            <p>{exercise.instruction}</p>
          </aside>
        </div>
        {guide && (
          <>
            <section className="guide-section">
              <div className="guide-section-heading">
                <span className="eyebrow">
                  <span className="status-dot" /> FORM GUIDE
                </span>
                <h2>How to perform the movement</h2>
              </div>
              <div className="guide-steps">
                {guide.phases.map((phase, i) => (
                  <article key={phase.title}>
                    <span className="guide-step-number">0{i + 1}</span>
                    <div>
                      <h3>{phase.title}</h3>
                      <p>{phase.cue}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
            <div className="guide-details-grid">
              <section className="guide-detail-card">
                <h2>Form checklist</h2>
                {guide.formChecks.map((check) => (
                  <p key={check} className="guide-check">
                    <Check size={20} />
                    {check}
                  </p>
                ))}
                <div className="guide-practice">
                  <h3>Practice suggestion</h3>
                  <p>{guide.practice}</p>
                </div>
              </section>
              <section className="guide-detail-card">
                <h2>Common mistakes</h2>
                {guide.commonMistakes.map((item) => (
                  <article className="guide-mistake" key={item.mistake}>
                    <h3>
                      <X size={17} />
                      {item.mistake}
                    </h3>
                    <p>{item.correction}</p>
                  </article>
                ))}
              </section>
            </div>
            <section className="guide-section">
              <h2>Adjust the challenge</h2>
              <div className="guide-variation-grid">
                <article>
                  <span className="eyebrow">EASIER VARIATION</span>
                  <h3>Build control</h3>
                  <p>{guide.easier}</p>
                </article>
                <article>
                  <span className="eyebrow">PROGRESSION</span>
                  <h3>Increase gradually</h3>
                  <p>{guide.harder}</p>
                </article>
              </div>
            </section>
            <div className="guide-source">
              <ShieldCheck size={23} />
              <div>
                <strong>Technique reference</strong>
                <p>
                  Original written cues, with AI-illustrated exercise positions.{" "}
                  <a
                    href={guide.reference.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {guide.reference.label} <ArrowUpRight size={14} />
                  </a>
                </p>
              </div>
            </div>
          </>
        )}
        {related.length > 0 && (
          <section className="guide-section">
            <div className="guide-section-heading">
              <h2>Explore related movements</h2>
              <a className="inline-action" href="/exercises">
                All exercises <ArrowRight size={18} />
              </a>
            </div>
            <div className="movement-grid">
              {related.map((e) => (
                <ExerciseCard exercise={e} catalog={catalog} key={e.name} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
