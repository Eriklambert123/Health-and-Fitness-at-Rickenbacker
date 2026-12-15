/* ============================================================
   Iron & Fast — Mobile-First Fitness & Fasting App (v3)
   Features:
     - PIN Login & Multi-User Profiles (Supabase RLS + RPC)
     - Live Fasting Timer & Body Metrics Charts
     - Set-by-Set Workout Logger with Warm-Ups (W)
     - Superset A/B Rotation Mode for Two Workout Partners
     - Floating 90s Auto Rest Timer (timestamp-accurate + audio)
     - Workout Groups, Join Codes, Shared Templates & Daily Lineup
     - Monthly PR Schedule & Benchmark Check-Ins
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.APP_CONFIG || {};
  const IS_CONFIGURED =
    Boolean(CFG.SUPABASE_URL) &&
    Boolean(CFG.SUPABASE_ANON_KEY) &&
    !String(CFG.SUPABASE_URL).includes("YOUR_") &&
    !String(CFG.SUPABASE_ANON_KEY).includes("YOUR_");

  const supabaseClient = IS_CONFIGURED
    ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY)
    : null;

  const RING_CIRCUMFERENCE = 2 * Math.PI * 96;
  const STORAGE_PIN_KEY = "iron_fast_saved_pin";
  const STORAGE_DEMO_DB = "iron_fast_demo_db_v3";
  const STORAGE_DRAFT_PREFIX = "iron_fast_active_workout_v3_";
  const STORAGE_MUTE_KEY = "iron_fast_rest_muted";

  // ============================================================
  // PRE-LOADED EXERCISE LIBRARY (13 MUSCLE GROUPS ACROSS 3 SPLITS)
  // ============================================================
  const EXERCISE_LIBRARY = {
    // --- PUSH (Chest, Shoulders, Triceps, Forearms) ---
    "Chest": [
      { name: "Barbell Bench Press", equip: "Barbell", feel: "Heavy" },
      { name: "Incline Dumbbell Press", equip: "Dumbbell", feel: "Moderate" },
      { name: "Flat Dumbbell Bench Press", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Machine Chest Press", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Cable Chest Fly", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Incline Barbell Press", equip: "Barbell", feel: "Heavy" },
      { name: "Weighted Dips (Chest)", equip: "Bodyweight", feel: "Heavy" },
      { name: "Push-Ups", equip: "Bodyweight", feel: "Joint-Friendly" }
    ],
    "Shoulders": [
      { name: "Overhead Barbell Press", equip: "Barbell", feel: "Heavy" },
      { name: "Seated Dumbbell Shoulder Press", equip: "Dumbbell", feel: "Moderate" },
      { name: "Machine Shoulder Press", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Dumbbell Lateral Raises", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Cable Lateral Raises", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Arnold Press", equip: "Dumbbell", feel: "Moderate" },
      { name: "Rear Delt Cable Fly", equip: "Cable", feel: "Joint-Friendly" }
    ],
    "Triceps": [
      { name: "Rope Tricep Pushdown", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Overhead Cable Tricep Extension", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Skull Crushers (EZ Bar)", equip: "Barbell", feel: "Moderate" },
      { name: "Close-Grip Bench Press", equip: "Barbell", feel: "Heavy" },
      { name: "Dumbbell Overhead Tricep Extension", equip: "Dumbbell", feel: "Moderate" },
      { name: "Bench Dips", equip: "Bodyweight", feel: "Joint-Friendly" }
    ],
    "Forearms": [
      { name: "Farmer's Walk", equip: "Dumbbell", feel: "Heavy" },
      { name: "Reverse Barbell Curl", equip: "Barbell", feel: "Moderate" },
      { name: "Dumbbell Wrist Curls", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Reverse Cable Curl", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Behind-the-Back Barbell Wrist Curl", equip: "Barbell", feel: "Joint-Friendly" },
      { name: "Dead Hang", equip: "Bodyweight", feel: "Joint-Friendly" }
    ],

    // --- LEGS (Quadriceps, Hamstrings, Glutes, Calves) ---
    "Quadriceps": [
      { name: "Barbell Back Squat", equip: "Barbell", feel: "Heavy" },
      { name: "Leg Press", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Goblet Squat", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Bulgarian Split Squat", equip: "Dumbbell", feel: "Moderate" },
      { name: "Hack Squat", equip: "Machine", feel: "Moderate" },
      { name: "Leg Extension", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Walking Lunges", equip: "Dumbbell", feel: "Moderate" }
    ],
    "Hamstrings": [
      { name: "Romanian Deadlift", equip: "Barbell", feel: "Heavy" },
      { name: "Dumbbell Romanian Deadlift", equip: "Dumbbell", feel: "Moderate" },
      { name: "Lying Leg Curl", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Seated Leg Curl", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Good Mornings", equip: "Barbell", feel: "Moderate" },
      { name: "Single-Leg Dumbbell RDL", equip: "Dumbbell", feel: "Joint-Friendly" }
    ],
    "Glutes": [
      { name: "Barbell Hip Thrust", equip: "Barbell", feel: "Heavy" },
      { name: "Glute Bridge", equip: "Bodyweight", feel: "Joint-Friendly" },
      { name: "Cable Pull-Through", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Step-Ups", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Kettlebell Swing", equip: "Dumbbell", feel: "Moderate" },
      { name: "Sumo Squat", equip: "Dumbbell", feel: "Moderate" }
    ],
    "Calves": [
      { name: "Standing Calf Raises", equip: "Machine", feel: "Moderate" },
      { name: "Seated Calf Raises", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Leg Press Calf Raises", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Single-Leg Dumbbell Calf Raise", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Smith Machine Calf Raise", equip: "Machine", feel: "Moderate" }
    ],

    // --- PULL & CORE (Back, Lats, Traps, Biceps, Abdominals) ---
    "Back": [
      { name: "Barbell Row", equip: "Barbell", feel: "Heavy" },
      { name: "Seated Cable Row", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Chest-Supported Dumbbell Row", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Single-Arm Dumbbell Row", equip: "Dumbbell", feel: "Moderate" },
      { name: "T-Bar Row", equip: "Machine", feel: "Heavy" },
      { name: "Face Pulls", equip: "Cable", feel: "Joint-Friendly" }
    ],
    "Lats": [
      { name: "Lat Pulldown", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Pull-Ups", equip: "Bodyweight", feel: "Heavy" },
      { name: "Neutral-Grip Lat Pulldown", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Straight-Arm Cable Pulldown", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Assisted Pull-Ups", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Dumbbell Pullover", equip: "Dumbbell", feel: "Moderate" }
    ],
    "Traps": [
      { name: "Dumbbell Shrugs", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Barbell Shrugs", equip: "Barbell", feel: "Heavy" },
      { name: "Cable Shrugs", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Dumbbell Upright Row", equip: "Dumbbell", feel: "Moderate" },
      { name: "Incline Trap Y-Raises", equip: "Dumbbell", feel: "Joint-Friendly" }
    ],
    "Biceps": [
      { name: "EZ-Bar Curl", equip: "Barbell", feel: "Moderate" },
      { name: "Dumbbell Hammer Curl", equip: "Dumbbell", feel: "Joint-Friendly" },
      { name: "Incline Dumbbell Curl", equip: "Dumbbell", feel: "Moderate" },
      { name: "Cable Bicep Curl", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Preacher Curl", equip: "Machine", feel: "Joint-Friendly" },
      { name: "Concentration Curl", equip: "Dumbbell", feel: "Joint-Friendly" }
    ],
    "Abdominals": [
      { name: "Cable Crunch", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Hanging Knee Raises", equip: "Bodyweight", feel: "Moderate" },
      { name: "Ab Wheel Rollout", equip: "Bodyweight", feel: "Heavy" },
      { name: "Plank (Weighted / Timed)", equip: "Bodyweight", feel: "Joint-Friendly" },
      { name: "Dead Bug", equip: "Bodyweight", feel: "Joint-Friendly" },
      { name: "Pallof Press", equip: "Cable", feel: "Joint-Friendly" },
      { name: "Russian Twists", equip: "Dumbbell", feel: "Moderate" }
    ]
  };

  const SPLIT_ORDER = ["push", "legs", "pull"];

  const ROTATION_SPLITS = {
    push: {
      key: "push",
      label: "Push",
      musclesLabel: "Chest · Shoulders · Triceps · Forearms",
      muscles: ["Chest", "Shoulders", "Triceps", "Forearms"],
      weeks: {
        1: [
          { name: "Barbell Bench Press", muscle: "Chest", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "Dumbbell Lateral Raises", muscle: "Shoulders", superset_group: "A", warmup_sets: 0, working_sets: 3 },
          { name: "Incline Dumbbell Press", muscle: "Chest", superset_group: "B", warmup_sets: 1, working_sets: 3 },
          { name: "Rope Tricep Pushdown", muscle: "Triceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Seated Dumbbell Shoulder Press", muscle: "Shoulders", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Farmer's Walk", muscle: "Forearms", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ],
        2: [
          { name: "Incline Barbell Press", muscle: "Chest", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "Cable Lateral Raises", muscle: "Shoulders", superset_group: "A", warmup_sets: 0, working_sets: 3 },
          { name: "Flat Dumbbell Bench Press", muscle: "Chest", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Overhead Cable Tricep Extension", muscle: "Triceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Arnold Press", muscle: "Shoulders", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Reverse Barbell Curl", muscle: "Forearms", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ],
        3: [
          { name: "Machine Chest Press", muscle: "Chest", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "Rear Delt Cable Fly", muscle: "Shoulders", superset_group: "A", warmup_sets: 0, working_sets: 3 },
          { name: "Cable Chest Fly", muscle: "Chest", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Dumbbell Overhead Tricep Extension", muscle: "Triceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Machine Shoulder Press", muscle: "Shoulders", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Dumbbell Wrist Curls", muscle: "Forearms", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ]
      }
    },
    legs: {
      key: "legs",
      label: "Legs",
      musclesLabel: "Quadriceps · Hamstrings · Glutes · Calves",
      muscles: ["Quadriceps", "Hamstrings", "Glutes", "Calves"],
      weeks: {
        1: [
          { name: "Barbell Back Squat", muscle: "Quadriceps", superset_group: "A", warmup_sets: 2, working_sets: 3 },
          { name: "Lying Leg Curl", muscle: "Hamstrings", superset_group: "A", warmup_sets: 0, working_sets: 3 },
          { name: "Romanian Deadlift", muscle: "Hamstrings", superset_group: "B", warmup_sets: 1, working_sets: 3 },
          { name: "Walking Lunges", muscle: "Quadriceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Barbell Hip Thrust", muscle: "Glutes", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Standing Calf Raises", muscle: "Calves", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ],
        2: [
          { name: "Hack Squat", muscle: "Quadriceps", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "Seated Leg Curl", muscle: "Hamstrings", superset_group: "A", warmup_sets: 0, working_sets: 3 },
          { name: "Bulgarian Split Squat", muscle: "Quadriceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Dumbbell Romanian Deadlift", muscle: "Hamstrings", superset_group: "B", warmup_sets: 1, working_sets: 3 },
          { name: "Cable Pull-Through", muscle: "Glutes", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Seated Calf Raises", muscle: "Calves", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ],
        3: [
          { name: "Leg Press", muscle: "Quadriceps", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "Seated Leg Curl", muscle: "Hamstrings", superset_group: "A", warmup_sets: 0, working_sets: 3 },
          { name: "Goblet Squat", muscle: "Quadriceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Step-Ups", muscle: "Glutes", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Leg Extension", muscle: "Quadriceps", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Leg Press Calf Raises", muscle: "Calves", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ]
      }
    },
    pull: {
      key: "pull",
      label: "Pull & Core",
      musclesLabel: "Back · Lats · Traps · Biceps · Abdominals",
      muscles: ["Back", "Lats", "Traps", "Biceps", "Abdominals"],
      weeks: {
        1: [
          { name: "Barbell Row", muscle: "Back", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "Lat Pulldown", muscle: "Lats", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "EZ-Bar Curl", muscle: "Biceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Dumbbell Shrugs", muscle: "Traps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Face Pulls", muscle: "Back", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Cable Crunch", muscle: "Abdominals", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ],
        2: [
          { name: "Seated Cable Row", muscle: "Back", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "Pull-Ups", muscle: "Lats", superset_group: "A", warmup_sets: 0, working_sets: 3 },
          { name: "Incline Dumbbell Curl", muscle: "Biceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Barbell Shrugs", muscle: "Traps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Dumbbell Hammer Curl", muscle: "Biceps", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Hanging Knee Raises", muscle: "Abdominals", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ],
        3: [
          { name: "Chest-Supported Dumbbell Row", muscle: "Back", superset_group: "A", warmup_sets: 1, working_sets: 3 },
          { name: "Neutral-Grip Lat Pulldown", muscle: "Lats", superset_group: "A", warmup_sets: 0, working_sets: 3 },
          { name: "Preacher Curl", muscle: "Biceps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Cable Shrugs", muscle: "Traps", superset_group: "B", warmup_sets: 0, working_sets: 3 },
          { name: "Straight-Arm Cable Pulldown", muscle: "Lats", superset_group: "C", warmup_sets: 0, working_sets: 3 },
          { name: "Pallof Press", muscle: "Abdominals", superset_group: "C", warmup_sets: 0, working_sets: 3 }
        ]
      }
    }
  };

  function getAllLibraryExercises() {
    const out = [];
    Object.entries(EXERCISE_LIBRARY).forEach(([muscle, list]) => {
      list.forEach((item) => out.push({ ...item, muscle }));
    });
    return out;
  }

  function findExerciseMeta(exName) {
    const target = String(exName || "").trim().toLowerCase();
    if (!target) return null;
    for (const [muscle, list] of Object.entries(EXERCISE_LIBRARY)) {
      const exact = list.find((x) => x.name.toLowerCase() === target);
      if (exact) return { ...exact, muscle };
    }
    // Partial keyword fallback so legacy names like "Bench Press" or "Squat" still map cleanly
    const keywordMap = [
      ["bench", "Chest"], ["chest", "Chest"], ["fly", "Chest"], ["push-up", "Chest"], ["dip", "Chest"],
      ["shoulder", "Shoulders"], ["lateral", "Shoulders"], ["overhead press", "Shoulders"], ["arnold", "Shoulders"], ["delt", "Shoulders"],
      ["tricep", "Triceps"], ["skull", "Triceps"], ["pushdown", "Triceps"],
      ["wrist", "Forearms"], ["farmer", "Forearms"], ["forearm", "Forearms"], ["reverse", "Forearms"], ["hang", "Forearms"],
      ["squat", "Quadriceps"], ["leg press", "Quadriceps"], ["lunge", "Quadriceps"], ["leg ext", "Quadriceps"],
      ["rdl", "Hamstrings"], ["romanian", "Hamstrings"], ["leg curl", "Hamstrings"], ["hamstring", "Hamstrings"], ["good morning", "Hamstrings"],
      ["hip thrust", "Glutes"], ["glute", "Glutes"], ["pull-through", "Glutes"], ["step-up", "Glutes"], ["swing", "Glutes"],
      ["calf", "Calves"], ["calves", "Calves"],
      ["pulldown", "Lats"], ["pull-up", "Lats"], ["pullover", "Lats"], ["lat", "Lats"],
      ["row", "Back"], ["face pull", "Back"], ["deadlift", "Back"],
      ["shrug", "Traps"], ["trap", "Traps"], ["upright", "Traps"],
      ["curl", "Biceps"], ["bicep", "Biceps"],
      ["crunch", "Abdominals"], ["plank", "Abdominals"], ["ab ", "Abdominals"], ["pallof", "Abdominals"], ["knee raise", "Abdominals"], ["dead bug", "Abdominals"], ["twist", "Abdominals"]
    ];
    for (const [kw, muscle] of keywordMap) {
      if (target.includes(kw)) return { name: exName, muscle, equip: "Custom", feel: "Moderate" };
    }
    return { name: exName, muscle: "Chest", equip: "Custom", feel: "Moderate" };
  }

  const COMMON_EXERCISES = getAllLibraryExercises().map((x) => x.name);

  const METRIC_META = {
    weight_lbs: { label: "Weight", unit: "lbs", color: "#10b981" },
    waist_in: { label: "Waist", unit: "in", color: "#38bdf8" },
    chest_in: { label: "Chest", unit: "in", color: "#a78bfa" },
    arms_in: { label: "Arms", unit: "in", color: "#f59e0b" },
    hips_in: { label: "Hips", unit: "in", color: "#f472b6" },
    body_fat_pct: { label: "Body Fat", unit: "%", color: "#fb7185" }
  };

  const state = {
    demoMode: !IS_CONFIGURED,
    pinInput: "",
    activePin: null,
    user: null,
    activeFast: null,
    fasts: [],
    measurements: [],
    sessions: [],
    templates: [],
    groups: [],
    prTests: [],
    timerInterval: null,
    elapsedInterval: null,
    restInterval: null,
    restTimer: {
      active: false,
      endMs: 0,
      totalSec: 90,
      label: "REST TIMER",
      muted: localStorage.getItem(STORAGE_MUTE_KEY) === "1"
    },
    activeWorkout: null,
    tplDraftExercises: [],
    selectedMetric: "weight_lbs",
    selectedDays: 90,
    bodyChart: null,
    workoutChart: null,
    rotation: {
      split: "push",
      week: 1,
      jointFriendly: false,
      autoSplit: "push",
      autoWeek: 1,
      previewExercises: [],
      initializedFromHistory: false
    },
    swapContext: null // { mode: "preview" | "active", indexOrId: ... }
  };

  const $ = (id) => document.getElementById(id);

  // ============================================================
  // DEMO LOCAL STORAGE BACKEND (used only before config.js is set)
  // ============================================================
  function loadDemoDB() {
    const raw = localStorage.getItem(STORAGE_DEMO_DB);
    if (raw) {
      try { return JSON.parse(raw); } catch (_) {}
    }
    const now = Date.now();
    const day = 86400000;
    const fmtDate = (ms) => new Date(ms).toISOString().slice(0, 10);

    const seed = {
      users: [
        {
          id: "demo-1",
          display_name: "Demo Athlete",
          pin_code: "1234",
          default_fast_hours: 16,
          default_rest_sec: 90,
          pr_day_of_month: 1,
          pr_benchmarks: ["Bench Press", "Squat", "Deadlift", "Overhead Press"]
        }
      ],
      fasts: [
        {
          id: "f-1",
          user_id: "demo-1",
          start_time: new Date(now - 2 * day - 17 * 3600000).toISOString(),
          end_time: new Date(now - 2 * day).toISOString(),
          target_hours: 16,
          notes: "Felt strong"
        }
      ],
      measurements: [
        { id: "m-1", user_id: "demo-1", log_date: fmtDate(now - 14 * day), weight_lbs: 202.0, waist_in: 35.6, chest_in: 42.1, arms_in: 15.3, hips_in: 40.2, body_fat_pct: 19.8, notes: null, created_at: new Date(now - 14 * day).toISOString() },
        { id: "m-2", user_id: "demo-1", log_date: fmtDate(now - 1 * day), weight_lbs: 199.4, waist_in: 34.9, chest_in: 42.3, arms_in: 15.5, hips_in: 39.8, body_fat_pct: 19.0, notes: "Morning fasted", created_at: new Date(now - 1 * day).toISOString() }
      ],
      groups: [
        {
          id: "grp-1",
          name: "Workout Crew",
          join_code: "CREW24",
          created_by: "demo-1",
          scheduled_template_id: "tpl-1",
          scheduled_date: fmtDate(now),
          created_at: new Date(now - 7 * day).toISOString()
        }
      ],
      group_members: [
        { group_id: "grp-1", user_id: "demo-1" }
      ],
      templates: [
        {
          id: "tpl-1",
          user_id: "demo-1",
          group_id: "grp-1",
          name: "Upper Push/Pull Supersets",
          notes: "Rotate A1/A2 and B1/B2 with partner, 90s rest after each round",
          exercises: [
            { name: "Bench Press", superset_group: "A", warmup_sets: 1, working_sets: 3, target_reps: "8-10", rest_sec: 90 },
            { name: "Barbell Row", superset_group: "A", warmup_sets: 1, working_sets: 3, target_reps: "8-10", rest_sec: 90 },
            { name: "Incline Dumbbell Press", superset_group: "B", warmup_sets: 0, working_sets: 3, target_reps: "10", rest_sec: 90 },
            { name: "Lat Pulldown", superset_group: "B", warmup_sets: 0, working_sets: 3, target_reps: "10", rest_sec: 90 }
          ],
          created_at: new Date(now - 5 * day).toISOString(),
          updated_at: new Date(now - 5 * day).toISOString()
        }
      ],
      sessions: [
        {
          id: "s-1",
          user_id: "demo-1",
          template_id: "tpl-1",
          group_id: "grp-1",
          workout_date: fmtDate(now - 4 * day),
          title: "Upper Push/Pull Supersets",
          split_key: "push",
          rotation_week: 1,
          duration_min: 48,
          notes: "Great rotation pace",
          cardio: [{ activity: "Pickleball", minutes: 60, intensity: "Moderate", notes: "4 games doubles" }],
          created_at: new Date(now - 4 * day).toISOString(),
          sets: [
            { id: "ws-1", exercise: "Bench Press", exercise_order: 1, superset_group: "A", set_number: 1, is_warmup: true, reps: 12, weight_lbs: 135 },
            { id: "ws-2", exercise: "Bench Press", exercise_order: 1, superset_group: "A", set_number: 2, is_warmup: false, reps: 8, weight_lbs: 185 },
            { id: "ws-3", exercise: "Bench Press", exercise_order: 1, superset_group: "A", set_number: 3, is_warmup: false, reps: 8, weight_lbs: 185 },
            { id: "ws-4", exercise: "Bench Press", exercise_order: 1, superset_group: "A", set_number: 4, is_warmup: false, reps: 7, weight_lbs: 185 },
            { id: "ws-5", exercise: "Barbell Row", exercise_order: 2, superset_group: "A", set_number: 1, is_warmup: true, reps: 12, weight_lbs: 95 },
            { id: "ws-6", exercise: "Barbell Row", exercise_order: 2, superset_group: "A", set_number: 2, is_warmup: false, reps: 10, weight_lbs: 155 },
            { id: "ws-7", exercise: "Barbell Row", exercise_order: 2, superset_group: "A", set_number: 3, is_warmup: false, reps: 10, weight_lbs: 155 },
            { id: "ws-8", exercise: "Barbell Row", exercise_order: 2, superset_group: "A", set_number: 4, is_warmup: false, reps: 9, weight_lbs: 155 }
          ]
        }
      ],
      pr_tests: [
        { id: "pr-1", user_id: "demo-1", test_date: fmtDate(now - 35 * day), exercise: "Bench Press", weight_lbs: 215, reps: 1, notes: "Last month baseline", created_at: new Date(now - 35 * day).toISOString() },
        { id: "pr-2", user_id: "demo-1", test_date: fmtDate(now - 5 * day), exercise: "Bench Press", weight_lbs: 225, reps: 1, notes: "Hit two plates!", created_at: new Date(now - 5 * day).toISOString() }
      ]
    };
    localStorage.setItem(STORAGE_DEMO_DB, JSON.stringify(seed));
    return seed;
  }

  function saveDemoDB(db) {
    localStorage.setItem(STORAGE_DEMO_DB, JSON.stringify(db));
  }

  function uid() {
    return "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  async function apiCall(rpcName, params) {
    if (!state.demoMode && supabaseClient) {
      const { data, error } = await supabaseClient.rpc(rpcName, params);
      if (error) throw new Error(error.message || "Request failed");
      return data;
    }

    const db = loadDemoDB();
    const getUser = (pin) => {
      const u = db.users.find((x) => x.pin_code === String(pin || "").trim());
      if (!u) throw new Error("Invalid PIN. (Demo PIN is 1234)");
      return u;
    };

    if (rpcName === "register_user") {
      const name = String(params.p_display_name || "").trim();
      const pin = String(params.p_pin || "").trim();
      if (!/^[0-9]{4,6}$/.test(pin)) throw new Error("PIN must be 4 to 6 digits.");
      if (db.users.some((u) => u.pin_code === pin)) throw new Error("That PIN is already taken.");
      const u = {
        id: uid(),
        display_name: name,
        pin_code: pin,
        default_fast_hours: Number(params.p_default_fast_hours) || 16,
        default_rest_sec: 90,
        pr_day_of_month: 1,
        pr_benchmarks: ["Bench Press", "Squat", "Deadlift", "Overhead Press"]
      };
      db.users.push(u);
      saveDemoDB(db);
      return u;
    }

    if (rpcName === "get_dashboard") {
      const u = getUser(params.p_pin);
      const userFasts = db.fasts.filter((f) => f.user_id === u.id).sort((a, b) => new Date(b.start_time) - new Date(a.start_time));
      const myGroupIds = db.group_members.filter((m) => m.user_id === u.id).map((m) => m.group_id);
      const templates = db.templates
        .filter((t) => t.user_id === u.id || (t.group_id && myGroupIds.includes(t.group_id)))
        .map((t) => {
          const owner = db.users.find((x) => x.id === t.user_id);
          const grp = db.groups.find((g) => g.id === t.group_id);
          return { ...t, owner_name: owner?.display_name || "Member", group_name: grp?.name || null };
        });

      const groups = db.groups
        .filter((g) => myGroupIds.includes(g.id))
        .map((g) => {
          const memberIds = db.group_members.filter((m) => m.group_id === g.id).map((m) => m.user_id);
          const members = db.users.filter((x) => memberIds.includes(x.id)).map((x) => ({ id: x.id, display_name: x.display_name }));
          const st = db.templates.find((t) => t.id === g.scheduled_template_id);
          const recent_activity = db.sessions
            .filter((s) => memberIds.includes(s.user_id))
            .sort((a, b) => (b.workout_date + b.created_at).localeCompare(a.workout_date + a.created_at))
            .slice(0, 12)
            .map((s) => ({
              display_name: db.users.find((x) => x.id === s.user_id)?.display_name || "Member",
              workout_date: s.workout_date,
              title: s.title,
              duration_min: s.duration_min,
              created_at: s.created_at,
              cardio: s.cardio || [],
              working_sets: (s.sets || []).filter((x) => !x.is_warmup).length
            }));
          return { ...g, scheduled_template_name: st?.name || null, members, recent_activity };
        });

      return {
        user: {
          id: u.id,
          display_name: u.display_name,
          default_fast_hours: u.default_fast_hours,
          default_rest_sec: u.default_rest_sec || 90,
          pr_day_of_month: u.pr_day_of_month || 1,
          pr_benchmarks: u.pr_benchmarks || ["Bench Press", "Squat", "Deadlift", "Overhead Press"]
        },
        active_fast: userFasts.find((f) => !f.end_time) || null,
        fasts: userFasts.filter((f) => Boolean(f.end_time)),
        measurements: db.measurements.filter((m) => m.user_id === u.id).sort((a, b) => (b.log_date + b.created_at).localeCompare(a.log_date + a.created_at)),
        workout_sessions: db.sessions.filter((s) => s.user_id === u.id).sort((a, b) => (b.workout_date + b.created_at).localeCompare(a.workout_date + a.created_at)),
        templates,
        groups,
        pr_tests: db.pr_tests.filter((p) => p.user_id === u.id).sort((a, b) => (b.test_date + b.created_at).localeCompare(a.test_date + a.created_at))
      };
    }

    if (rpcName === "start_fast") {
      const u = getUser(params.p_pin);
      if (db.fasts.some((f) => f.user_id === u.id && !f.end_time)) throw new Error("You already have an active fast.");
      u.default_fast_hours = Number(params.p_target_hours) || 16;
      const f = { id: uid(), user_id: u.id, start_time: params.p_start_time || new Date().toISOString(), end_time: null, target_hours: u.default_fast_hours, notes: null };
      db.fasts.unshift(f);
      saveDemoDB(db);
      return f;
    }

    if (rpcName === "update_active_fast") {
      const u = getUser(params.p_pin);
      const f = db.fasts.find((x) => x.id === params.p_fast_id && x.user_id === u.id && !x.end_time);
      if (!f) throw new Error("Active fast not found.");
      f.start_time = params.p_start_time;
      f.target_hours = Number(params.p_target_hours);
      u.default_fast_hours = f.target_hours;
      saveDemoDB(db);
      return f;
    }

    if (rpcName === "end_fast") {
      const u = getUser(params.p_pin);
      const f = db.fasts.find((x) => x.id === params.p_fast_id && x.user_id === u.id);
      if (!f) throw new Error("Fast not found.");
      f.end_time = params.p_end_time || new Date().toISOString();
      f.notes = params.p_notes || null;
      saveDemoDB(db);
      return f;
    }

    if (rpcName === "delete_fast") {
      const u = getUser(params.p_pin);
      db.fasts = db.fasts.filter((x) => !(x.id === params.p_fast_id && x.user_id === u.id));
      saveDemoDB(db);
      return true;
    }

    if (rpcName === "log_measurement") {
      const u = getUser(params.p_pin);
      const row = {
        id: uid(), user_id: u.id, log_date: params.p_log_date,
        weight_lbs: params.p_weight_lbs, waist_in: params.p_waist_in, chest_in: params.p_chest_in,
        arms_in: params.p_arms_in, hips_in: params.p_hips_in, body_fat_pct: params.p_body_fat_pct,
        notes: params.p_notes || null, created_at: new Date().toISOString()
      };
      db.measurements.unshift(row);
      saveDemoDB(db);
      return row;
    }

    if (rpcName === "delete_measurement") {
      const u = getUser(params.p_pin);
      db.measurements = db.measurements.filter((x) => !(x.id === params.p_id && x.user_id === u.id));
      saveDemoDB(db);
      return true;
    }

    if (rpcName === "save_workout_session") {
      const u = getUser(params.p_pin);
      const sess = {
        id: uid(),
        user_id: u.id,
        template_id: params.p_template_id || null,
        group_id: params.p_group_id || null,
        workout_date: params.p_workout_date,
        title: params.p_title || "Workout",
        split_key: params.p_split_key || null,
        rotation_week: params.p_rotation_week || null,
        duration_min: params.p_duration_min || null,
        notes: params.p_notes || null,
        cardio: Array.isArray(params.p_cardio) ? params.p_cardio : [],
        created_at: new Date().toISOString(),
        sets: (params.p_sets || []).map((s) => ({ ...s, id: uid() }))
      };
      db.sessions.unshift(sess);
      saveDemoDB(db);
      return sess;
    }

    if (rpcName === "delete_workout_session") {
      const u = getUser(params.p_pin);
      db.sessions = db.sessions.filter((x) => !(x.id === params.p_session_id && x.user_id === u.id));
      saveDemoDB(db);
      return true;
    }

    if (rpcName === "save_template") {
      const u = getUser(params.p_pin);
      if (params.p_template_id) {
        const idx = db.templates.findIndex((t) => t.id === params.p_template_id);
        if (idx >= 0) {
          db.templates[idx] = {
            ...db.templates[idx],
            name: params.p_name,
            group_id: params.p_group_id || null,
            notes: params.p_notes || null,
            exercises: params.p_exercises || [],
            updated_at: new Date().toISOString()
          };
          saveDemoDB(db);
          return db.templates[idx];
        }
      }
      const tpl = {
        id: uid(), user_id: u.id, group_id: params.p_group_id || null,
        name: params.p_name, notes: params.p_notes || null,
        exercises: params.p_exercises || [],
        created_at: new Date().toISOString(), updated_at: new Date().toISOString()
      };
      db.templates.unshift(tpl);
      saveDemoDB(db);
      return tpl;
    }

    if (rpcName === "delete_template") {
      getUser(params.p_pin);
      db.templates = db.templates.filter((t) => t.id !== params.p_template_id);
      saveDemoDB(db);
      return true;
    }

    if (rpcName === "create_group") {
      const u = getUser(params.p_pin);
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      const grp = { id: uid(), name: params.p_name, join_code: code, created_by: u.id, scheduled_template_id: null, scheduled_date: null, created_at: new Date().toISOString() };
      db.groups.unshift(grp);
      db.group_members.push({ group_id: grp.id, user_id: u.id });
      saveDemoDB(db);
      return grp;
    }

    if (rpcName === "join_group") {
      const u = getUser(params.p_pin);
      const code = String(params.p_join_code || "").trim().toUpperCase();
      const grp = db.groups.find((g) => g.join_code.toUpperCase() === code);
      if (!grp) throw new Error(`No group found with code "${code}".`);
      if (!db.group_members.some((m) => m.group_id === grp.id && m.user_id === u.id)) {
        db.group_members.push({ group_id: grp.id, user_id: u.id });
      }
      saveDemoDB(db);
      return grp;
    }

    if (rpcName === "leave_group") {
      const u = getUser(params.p_pin);
      db.group_members = db.group_members.filter((m) => !(m.group_id === params.p_group_id && m.user_id === u.id));
      saveDemoDB(db);
      return true;
    }

    if (rpcName === "schedule_group_workout") {
      getUser(params.p_pin);
      const grp = db.groups.find((g) => g.id === params.p_group_id);
      if (!grp) throw new Error("Group not found.");
      grp.scheduled_template_id = params.p_template_id || null;
      grp.scheduled_date = params.p_template_id ? (params.p_scheduled_date || todayLocalISO()) : null;
      saveDemoDB(db);
      return grp;
    }

    if (rpcName === "update_pr_schedule") {
      const u = getUser(params.p_pin);
      u.pr_day_of_month = Number(params.p_pr_day_of_month) || 1;
      u.pr_benchmarks = Array.isArray(params.p_benchmarks) ? params.p_benchmarks : u.pr_benchmarks;
      u.default_rest_sec = Number(params.p_default_rest_sec) || 90;
      saveDemoDB(db);
      return u;
    }

    if (rpcName === "log_pr_test") {
      const u = getUser(params.p_pin);
      const row = {
        id: uid(), user_id: u.id, test_date: params.p_test_date,
        exercise: params.p_exercise, weight_lbs: Number(params.p_weight_lbs),
        reps: Number(params.p_reps) || 1, notes: params.p_notes || null,
        created_at: new Date().toISOString()
      };
      db.pr_tests.unshift(row);
      saveDemoDB(db);
      return row;
    }

    if (rpcName === "delete_pr_test") {
      const u = getUser(params.p_pin);
      db.pr_tests = db.pr_tests.filter((x) => !(x.id === params.p_id && x.user_id === u.id));
      saveDemoDB(db);
      return true;
    }

    throw new Error("Unknown RPC: " + rpcName);
  }

  // ============================================================
  // UTILITIES
  // ============================================================
  let toastTimer = null;
  function showToast(msg, isError = false) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.toggle("error", isError);
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function todayLocalISO() {
    const d = new Date();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  function toDatetimeLocalValue(dateObj) {
    const d = new Date(dateObj);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  function formatDateTimeShort(iso) {
    return new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function formatDateShort(dateStr) {
    if (!dateStr) return "";
    const parts = String(dateStr).split("-");
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  }

  function formatDurationHMS(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function formatHours(hours) {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }

  function calcEst1RM(weight, reps) {
    const w = Number(weight) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return Math.round(w);
    return Math.round(w * (1 + r / 30));
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function parseNullableNumber(val) {
    if (val === "" || val === null || val === undefined) return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }

  function ordinal(n) {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  // Synthesized subtle chime for Rest Timer completion
  function playRestChime() {
    if (state.restTimer.muted) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.26);
      });
    } catch (_) {}
    if (navigator.vibrate) {
      try { navigator.vibrate([180, 90, 180]); } catch (_) {}
    }
  }

  // ============================================================
  // FLOATING REST TIMER (TIMESTAMP-ACCURATE)
  // ============================================================
  function startRestTimer(seconds, label = "REST TIMER") {
    const sec = Math.max(5, Number(seconds) || Number(state.user?.default_rest_sec) || 90);
    state.restTimer.active = true;
    state.restTimer.totalSec = sec;
    state.restTimer.endMs = Date.now() + sec * 1000;
    state.restTimer.label = label;

    $("rest-timer-label").textContent = label;
    $("rest-timer-dock").classList.remove("hidden");
    $("app-shell").classList.add("rest-active");
    $("btn-rest-mute").textContent = state.restTimer.muted ? "🔇" : "🔊";

    clearInterval(state.restInterval);
    tickRestTimer();
    state.restInterval = setInterval(tickRestTimer, 250);
  }

  function tickRestTimer() {
    if (!state.restTimer.active) return;
    const remMs = state.restTimer.endMs - Date.now();
    if (remMs <= 0) {
      stopRestTimer();
      playRestChime();
      showToast("Rest complete — time for the next set!");
      return;
    }
    const remSec = remMs / 1000;
    $("rest-timer-display").textContent = formatMMSS(remSec);
    const pct = Math.max(0, Math.min(100, (remSec / state.restTimer.totalSec) * 100));
    $("rest-progress-bar").style.width = `${pct}%`;
  }

  function adjustRestTimer(deltaSec) {
    if (!state.restTimer.active) return;
    state.restTimer.endMs += deltaSec * 1000;
    if (deltaSec > 0) state.restTimer.totalSec += deltaSec;
    if (state.restTimer.endMs <= Date.now()) {
      stopRestTimer();
      return;
    }
    tickRestTimer();
  }

  function stopRestTimer() {
    clearInterval(state.restInterval);
    state.restTimer.active = false;
    $("rest-timer-dock").classList.add("hidden");
    $("app-shell").classList.remove("rest-active");
  }

  // ============================================================
  // AUTH & DASHBOARD SYNC
  // ============================================================
  function renderPinDots() {
    const dots = document.querySelectorAll("#pin-dots .dot");
    dots.forEach((dot, idx) => dot.classList.toggle("filled", idx < state.pinInput.length));
    $("btn-login").disabled = state.pinInput.length < 4;
  }

  function handlePinKey(key) {
    $("login-error").classList.add("hidden");
    if (key === "clear") state.pinInput = "";
    else if (key === "back") state.pinInput = state.pinInput.slice(0, -1);
    else if (/^[0-9]$/.test(key) && state.pinInput.length < 6) state.pinInput += key;
    renderPinDots();
  }

  async function loginWithPin(pin, silent = false) {
    const btn = $("btn-login");
    btn.disabled = true;
    btn.textContent = "Unlocking...";
    $("login-error").classList.add("hidden");
    try {
      const data = await apiCall("get_dashboard", { p_pin: pin });
      state.activePin = pin;
      applyDashboardData(data);
      restoreDraftWorkout();

      if ($("remember-pin").checked) localStorage.setItem(STORAGE_PIN_KEY, pin);
      else localStorage.removeItem(STORAGE_PIN_KEY);

      $("auth-screen").classList.add("hidden");
      $("app-shell").classList.remove("hidden");
      if (!silent) showToast(`Welcome back, ${state.user.display_name}!`);
    } catch (err) {
      if (silent) {
        localStorage.removeItem(STORAGE_PIN_KEY);
      } else {
        $("login-error").textContent = err.message;
        $("login-error").classList.remove("hidden");
        state.pinInput = "";
        renderPinDots();
      }
    } finally {
      btn.textContent = "Unlock My Dashboard";
      renderPinDots();
    }
  }

  async function refreshDashboard(showNotice = false) {
    if (!state.activePin) return;
    try {
      const data = await apiCall("get_dashboard", { p_pin: state.activePin });
      applyDashboardData(data);
      if (showNotice) showToast("Synced!");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function applyDashboardData(data) {
    state.user = data.user;
    state.activeFast = data.active_fast || null;
    state.fasts = Array.isArray(data.fasts) ? data.fasts : [];
    state.measurements = Array.isArray(data.measurements) ? data.measurements : [];
    state.sessions = Array.isArray(data.workout_sessions) ? data.workout_sessions : [];
    state.templates = Array.isArray(data.templates) ? data.templates : [];
    state.groups = Array.isArray(data.groups) ? data.groups : [];
    state.prTests = Array.isArray(data.pr_tests) ? data.pr_tests : [];

    $("header-user-name").textContent = state.user.display_name;
    $("demo-pill").classList.toggle("hidden", !state.demoMode);
    $("header-date").textContent = new Date().toLocaleDateString([], {
      weekday: "long", month: "short", day: "numeric"
    });

    const defHours = Number(state.user.default_fast_hours) || 16;
    $("fast-custom-hours").value = defHours;
    document.querySelectorAll("#fast-presets .chip").forEach((c) => {
      c.classList.toggle("active", Number(c.dataset.hours) === defHours);
    });

    const defRest = Number(state.user.default_rest_sec) || 90;
    $("add-ex-rest").value = defRest;
    $("btn-quick-rest").textContent = `⏱ ${defRest}s Timer`;

    populateExerciseSuggestions();
    renderFastingTab();
    renderBodyTab();
    renderWorkoutsTab();
    renderSummaryTab();
  }

  function logout() {
    clearInterval(state.timerInterval);
    clearInterval(state.elapsedInterval);
    stopRestTimer();
    state.activePin = null;
    state.user = null;
    state.activeWorkout = null;
    state.rotation.initializedFromHistory = false;
    state.pinInput = "";
    localStorage.removeItem(STORAGE_PIN_KEY);
    renderPinDots();
    $("app-shell").classList.add("hidden");
    $("auth-screen").classList.remove("hidden");
  }

  function getAllLoggedExercises() {
    const map = new Map();
    for (const s of state.sessions) {
      for (const st of (s.sets || [])) {
        const key = st.exercise.trim().toLowerCase();
        if (!map.has(key)) map.set(key, st.exercise.trim());
      }
    }
    for (const t of state.templates) {
      for (const ex of (t.exercises || [])) {
        const key = String(ex.name || "").trim().toLowerCase();
        if (key && !map.has(key)) map.set(key, ex.name.trim());
      }
    }
    return Array.from(map.values());
  }

  function populateExerciseSuggestions() {
    const all = Array.from(new Set([...getAllLoggedExercises(), ...COMMON_EXERCISES]));
    $("exercise-suggestions").innerHTML = all.map((ex) => `<option value="${escapeHtml(ex)}"></option>`).join("");
  }

  // Look up previous working sets for a given exercise from the most recent session
  function getLastExerciseSets(exerciseName) {
    const target = String(exerciseName || "").trim().toLowerCase();
    if (!target) return [];
    for (const s of state.sessions) {
      const matches = (s.sets || []).filter(
        (st) => !st.is_warmup && st.exercise.trim().toLowerCase() === target
      );
      if (matches.length) {
        return matches.map((m) => ({ weight_lbs: Number(m.weight_lbs), reps: Number(m.reps), date: s.workout_date }));
      }
    }
    return [];
  }

  // ============================================================
  // TAB 1: FASTING
  // ============================================================
  function getFastingStage(elapsedHours) {
    if (elapsedHours < 4) return "Digestion · Rising Blood Sugar";
    if (elapsedHours < 12) return "Blood Sugar Stabilizing";
    if (elapsedHours < 16) return "Fat Burning Zone 🔥";
    if (elapsedHours < 24) return "Ketosis & Autophagy ⚡";
    return "Deep Extended Fast 🏆";
  }

  function updateFastTick() {
    const ring = $("fast-ring-progress");
    if (!state.activeFast) {
      ring.style.strokeDashoffset = RING_CIRCUMFERENCE;
      ring.style.stroke = "#10b981";
      $("fast-timer-display").textContent = "00:00:00";
      $("fast-ring-label").textContent = "READY";
      const target = Number($("fast-custom-hours").value) || 16;
      $("fast-pct-display").textContent = `Goal: ${target}h`;
      $("fast-stage-badge").textContent = "Ready to Fast";
      return;
    }

    const startMs = new Date(state.activeFast.start_time).getTime();
    const targetHours = Number(state.activeFast.target_hours) || 16;
    const elapsedMs = Math.max(0, Date.now() - startMs);
    const elapsedHours = elapsedMs / 3600000;
    const pct = Math.min(100, (elapsedHours / targetHours) * 100);

    ring.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - pct / 100);
    ring.style.stroke = elapsedHours >= targetHours ? "#f59e0b" : "#10b981";
    $("fast-ring-label").textContent = elapsedHours >= targetHours ? "GOAL REACHED" : "FASTING";
    $("fast-timer-display").textContent = formatDurationHMS(elapsedMs);
    $("fast-pct-display").textContent = `${Math.round((elapsedHours / targetHours) * 100)}% of ${targetHours}h`;
    $("fast-stage-badge").textContent = getFastingStage(elapsedHours);
  }

  function renderFastingTab() {
    clearInterval(state.timerInterval);
    if (state.activeFast) {
      $("fast-start-controls").classList.add("hidden");
      $("fast-active-controls").classList.remove("hidden");
      $("active-fast-meta").classList.remove("hidden");
      const startMs = new Date(state.activeFast.start_time).getTime();
      const targetMs = startMs + (Number(state.activeFast.target_hours) || 16) * 3600000;
      $("fast-started-at").textContent = formatDateTimeShort(state.activeFast.start_time);
      $("fast-goal-at").textContent = formatDateTimeShort(new Date(targetMs).toISOString());
      updateFastTick();
      state.timerInterval = setInterval(updateFastTick, 1000);
    } else {
      $("fast-start-controls").classList.remove("hidden");
      $("fast-active-controls").classList.add("hidden");
      $("active-fast-meta").classList.add("hidden");
      $("fast-edit-drawer").classList.add("hidden");
      $("fast-start-input").value = "";
      updateFastTick();
    }

    const completed = state.fasts;
    const durations = completed.map((f) => (new Date(f.end_time) - new Date(f.start_time)) / 3600000);
    const avg = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
    const longest = durations.length ? Math.max(...durations) : 0;
    let streak = 0;
    for (const f of completed) {
      const hrs = (new Date(f.end_time) - new Date(f.start_time)) / 3600000;
      if (hrs >= Number(f.target_hours || 16)) streak++;
      else break;
    }

    $("kpi-fast-streak").textContent = `${streak}`;
    $("kpi-fast-count").textContent = `${completed.length}`;
    $("kpi-fast-avg").textContent = formatHours(avg);
    $("kpi-fast-longest").textContent = formatHours(longest);

    const list = $("fast-history-list");
    if (!completed.length) {
      list.innerHTML = `<div class="empty-state">No completed fasts yet. Hit <strong>Start Fast</strong> above to begin.</div>`;
      return;
    }
    list.innerHTML = completed.slice(0, 20).map((f) => {
      const hrs = (new Date(f.end_time) - new Date(f.start_time)) / 3600000;
      const target = Number(f.target_hours || 16);
      const hitGoal = hrs >= target;
      return `
        <div class="list-item">
          <div>
            <div class="item-title">
              <span>${formatHours(hrs)}</span>
              <span class="pill ${hitGoal ? "pill-green" : "pill-blue"}">${hitGoal ? "Goal Hit ✓" : `Goal ${target}h`}</span>
            </div>
            <div class="item-sub">${formatDateTimeShort(f.start_time)} → ${formatDateTimeShort(f.end_time)}</div>
            ${f.notes ? `<div class="item-sub">${escapeHtml(f.notes)}</div>` : ""}
          </div>
          <button class="del-btn" type="button" data-del-fast="${f.id}" title="Delete fast">✕</button>
        </div>`;
    }).join("");
  }

  // ============================================================
  // TAB 2: BODY METRICS
  // ============================================================
  function renderBodyTab() {
    const ms = state.measurements;
    const weights = ms.filter((m) => m.weight_lbs != null);
    const waists = ms.filter((m) => m.waist_in != null);
    const bfs = ms.filter((m) => m.body_fat_pct != null);

    if (weights.length) {
      const latestW = Number(weights[0].weight_lbs);
      const firstW = Number(weights[weights.length - 1].weight_lbs);
      const diff = latestW - firstW;
      $("kpi-weight").textContent = `${latestW.toFixed(1)} lbs`;
      $("kpi-weight-change").textContent = weights.length > 1 ? `${diff > 0 ? "+" : ""}${diff.toFixed(1)} lbs` : "--";
      $("kpi-weight-change").style.color = diff < 0 ? "#10b981" : diff > 0 ? "#f59e0b" : "inherit";
    } else {
      $("kpi-weight").textContent = "--";
      $("kpi-weight-change").textContent = "--";
      $("kpi-weight-change").style.color = "inherit";
    }
    $("kpi-waist").textContent = waists.length ? `${Number(waists[0].waist_in).toFixed(1)}"` : "--";
    $("kpi-bf").textContent = bfs.length ? `${Number(bfs[0].body_fat_pct).toFixed(1)}%` : "--";

    renderBodyChart();

    const list = $("measurement-history-list");
    if (!ms.length) {
      list.innerHTML = `<div class="empty-state">No measurements logged yet.</div>`;
      return;
    }
    list.innerHTML = ms.slice(0, 30).map((m) => {
      const parts = [];
      if (m.weight_lbs != null) parts.push(`${Number(m.weight_lbs).toFixed(1)} lbs`);
      if (m.waist_in != null) parts.push(`Waist ${Number(m.waist_in).toFixed(1)}"`);
      if (m.chest_in != null) parts.push(`Chest ${Number(m.chest_in).toFixed(1)}"`);
      if (m.arms_in != null) parts.push(`Arms ${Number(m.arms_in).toFixed(1)}"`);
      if (m.hips_in != null) parts.push(`Hips ${Number(m.hips_in).toFixed(1)}"`);
      if (m.body_fat_pct != null) parts.push(`${Number(m.body_fat_pct).toFixed(1)}% BF`);
      return `
        <div class="list-item">
          <div>
            <div class="item-title">${formatDateShort(m.log_date)}</div>
            <div class="item-sub">${parts.join(" · ")}</div>
            ${m.notes ? `<div class="item-sub">${escapeHtml(m.notes)}</div>` : ""}
          </div>
          <button class="del-btn" type="button" data-del-meas="${m.id}" title="Delete check-in">✕</button>
        </div>`;
    }).join("");
  }

  function renderBodyChart() {
    const metric = state.selectedMetric;
    const meta = METRIC_META[metric];
    const cutoff = state.selectedDays > 0 ? Date.now() - state.selectedDays * 86400000 : 0;
    const points = state.measurements
      .filter((m) => m[metric] != null)
      .filter((m) => (cutoff ? new Date(m.log_date + "T12:00:00").getTime() >= cutoff : true))
      .slice().reverse();

    const emptyEl = $("body-chart-empty");
    if (state.bodyChart) { state.bodyChart.destroy(); state.bodyChart = null; }
    if (!points.length) { emptyEl.classList.remove("hidden"); return; }
    emptyEl.classList.add("hidden");

    const ctx = $("body-chart").getContext("2d");
    state.bodyChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: points.map((p) => formatDateShort(p.log_date).replace(/, \d{4}$/, "")),
        datasets: [{
          label: `${meta.label} (${meta.unit})`,
          data: points.map((p) => Number(p[metric])),
          borderColor: meta.color,
          backgroundColor: meta.color + "26",
          borderWidth: 2.5,
          pointRadius: 4,
          pointBackgroundColor: meta.color,
          fill: true,
          tension: 0.25
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${c.parsed.y} ${meta.unit}` } } },
        scales: {
          x: { ticks: { color: "#94a3b8", maxTicksLimit: 6 }, grid: { color: "rgba(148,163,184,0.08)" } },
          y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.12)" } }
        }
      }
    });
  }

  // ============================================================
  // TAB 3: WORKOUTS (v2) — ACTIVE SESSION, SUPERSETS, TEMPLATES, GROUPS
  // ============================================================
  function saveDraftWorkout() {
    if (!state.user) return;
    const key = STORAGE_DRAFT_PREFIX + state.user.id;
    if (state.activeWorkout) localStorage.setItem(key, JSON.stringify(state.activeWorkout));
    else localStorage.removeItem(key);
  }

  function restoreDraftWorkout() {
    if (!state.user) return;
    const raw = localStorage.getItem(STORAGE_DRAFT_PREFIX + state.user.id);
    if (!raw) { state.activeWorkout = null; return; }
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.exercises)) {
        state.activeWorkout = parsed;
      }
    } catch (_) {
      state.activeWorkout = null;
    }
    renderActiveWorkoutView();
  }

  function buildExerciseSetsFromSpec(name, warmupSets, workingSets) {
    const prev = getLastExerciseSets(name);
    const sets = [];
    const wCount = Math.max(0, Number(warmupSets) || 0);
    const workCount = Math.max(1, Number(workingSets) || 3);

    for (let i = 0; i < wCount; i++) {
      const estWarmup = prev[0] ? Math.round((prev[0].weight_lbs * 0.5) / 5) * 5 : "";
      sets.push({ id: uid(), is_warmup: true, weight_lbs: estWarmup, reps: 10, done: false });
    }
    for (let i = 0; i < workCount; i++) {
      const ref = prev[i] || prev[prev.length - 1] || null;
      sets.push({
        id: uid(),
        is_warmup: false,
        weight_lbs: ref ? ref.weight_lbs : "",
        reps: ref ? ref.reps : "",
        done: false
      });
    }
    return sets;
  }

  function startWorkoutFromTemplate(tpl, opts = {}) {
    const defRest = Number(state.user?.default_rest_sec) || 90;
    const exercises = (tpl?.exercises || []).map((ex) => {
      const meta = findExerciseMeta(ex.name);
      return {
        id: uid(),
        name: ex.name,
        muscle: ex.muscle || meta?.muscle || "Chest",
        superset_group: ex.superset_group || "",
        rest_sec: Number(ex.rest_sec) || defRest,
        sets: buildExerciseSetsFromSpec(ex.name, ex.warmup_sets || 0, ex.working_sets || 3)
      };
    });

    state.activeWorkout = {
      title: tpl ? tpl.name : "Custom Workout",
      workout_date: todayLocalISO(),
      template_id: tpl && tpl.id ? tpl.id : null,
      group_id: tpl ? (tpl.group_id || null) : null,
      split_key: opts.split_key || null,
      rotation_week: opts.rotation_week || null,
      started_at: Date.now(),
      notes: "",
      cardio: Array.isArray(opts.cardio) ? opts.cardio : [],
      supersetStartOrder: {},
      exercises
    };

    saveDraftWorkout();
    switchWorkoutSubtab("session");
    renderActiveWorkoutView();
    showToast(tpl ? `Started "${tpl.name}"` : "Started empty workout!");
  }

  function updateElapsedClock() {
    if (!state.activeWorkout) return;
    const ms = Math.max(0, Date.now() - state.activeWorkout.started_at);
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    $("active-elapsed").textContent = h > 0
      ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
      : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // Group active exercises into display blocks preserving order:
  // Any exercises sharing a non-empty superset_group are merged into one Superset Block.
  function groupExercisesIntoBlocks(exercises) {
    const blocks = [];
    const ssMap = new Map();
    exercises.forEach((ex, idx) => {
      const ss = (ex.superset_group || "").trim().toUpperCase();
      if (ss) {
        if (!ssMap.has(ss)) {
          const blk = { type: "superset", code: ss, items: [] };
          ssMap.set(ss, blk);
          blocks.push(blk);
        }
        ssMap.get(ss).items.push({ ex, idx });
      } else {
        blocks.push({ type: "single", ex, idx });
      }
    });
    return blocks;
  }

  // ============================================================
  // v3 ROTATING SCHEDULE ENGINE, QUICK SWAP & CARDIO ADD-ONS
  // ============================================================
  function detectNextRotationFromHistory() {
    const splitSessions = state.sessions.filter((s) => s.split_key && ROTATION_SPLITS[s.split_key]);
    if (!splitSessions.length) {
      return { split: "push", week: 1, lastLabel: "Starting fresh on Push (Wk 1)" };
    }
    const last = splitSessions[0];
    const idx = SPLIT_ORDER.indexOf(last.split_key);
    const nextIdx = (idx + 1) % SPLIT_ORDER.length;
    const nextSplit = SPLIT_ORDER[nextIdx];
    const lastWeek = Number(last.rotation_week) || 1;
    // Advance rotation week after completing Pull & Core (end of the 3-day cycle)
    const nextWeek = nextIdx === 0 ? ((lastWeek % 3) + 1) : lastWeek;
    return {
      split: nextSplit,
      week: nextWeek,
      lastLabel: `Last: ${ROTATION_SPLITS[last.split_key].label} Wk ${lastWeek} (${formatDateShort(last.workout_date).replace(/, \d{4}$/, "")})`
    };
  }

  function pickJointFriendlyReplacement(exName, muscle, excludeNames) {
    const pool = EXERCISE_LIBRARY[muscle] || [];
    const current = pool.find((x) => x.name.toLowerCase() === exName.toLowerCase());
    if (current && current.feel === "Joint-Friendly") return current.name;
    const jf = pool.find((x) => x.feel === "Joint-Friendly" && !excludeNames.has(x.name.toLowerCase()));
    return jf ? jf.name : exName;
  }

  function buildRotationPreview(shuffle = false) {
    const splitCfg = ROTATION_SPLITS[state.rotation.split] || ROTATION_SPLITS.push;
    const wk = state.rotation.week || 1;
    const base = splitCfg.weeks[wk] || splitCfg.weeks[1];
    const defRest = Number(state.user?.default_rest_sec) || 90;
    const used = new Set();

    state.rotation.previewExercises = base.map((item) => {
      let chosenName = item.name;
      const pool = EXERCISE_LIBRARY[item.muscle] || [];

      if (shuffle && pool.length > 1) {
        let candidates = pool.filter((x) => !used.has(x.name.toLowerCase()));
        if (state.rotation.jointFriendly) {
          const jfCand = candidates.filter((x) => x.feel === "Joint-Friendly");
          if (jfCand.length) candidates = jfCand;
        }
        if (candidates.length) {
          chosenName = candidates[Math.floor(Math.random() * candidates.length)].name;
        }
      } else if (state.rotation.jointFriendly) {
        chosenName = pickJointFriendlyReplacement(chosenName, item.muscle, used);
      }

      used.add(chosenName.toLowerCase());
      return {
        name: chosenName,
        muscle: item.muscle,
        superset_group: item.superset_group,
        warmup_sets: item.warmup_sets,
        working_sets: item.working_sets,
        rest_sec: defRest
      };
    });
  }

  function renderRotationCard() {
    const auto = detectNextRotationFromHistory();
    state.rotation.autoSplit = auto.split;
    state.rotation.autoWeek = auto.week;

    if (!state.rotation.initializedFromHistory) {
      state.rotation.split = auto.split;
      state.rotation.week = auto.week;
      state.rotation.initializedFromHistory = true;
      buildRotationPreview(false);
    } else if (!state.rotation.previewExercises.length) {
      buildRotationPreview(false);
    }

    const splitCfg = ROTATION_SPLITS[state.rotation.split] || ROTATION_SPLITS.push;
    $("rot-next-hint").textContent = auto.lastLabel;
    const isUpNext = state.rotation.split === auto.split && state.rotation.week === auto.week;
    $("rot-upnext-badge").textContent = isUpNext
      ? `UP NEXT · WK ${auto.week}`
      : `NEXT: ${ROTATION_SPLITS[auto.split].label.toUpperCase()} WK ${auto.week}`;
    $("rot-upnext-badge").className = `pill ${isUpNext ? "pill-green" : "pill-blue"}`;

    $("rot-muscles-caption").textContent = splitCfg.musclesLabel;
    document.querySelectorAll("#rot-split-tabs .seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.split === state.rotation.split);
    });
    document.querySelectorAll("#rot-week-pills .pill-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.rweek) === state.rotation.week);
    });
    $("btn-rot-joint-toggle").classList.toggle("active", state.rotation.jointFriendly);

    // Group preview exercises into Superset pairs
    const pairMap = new Map();
    const pairs = [];
    state.rotation.previewExercises.forEach((ex, idx) => {
      const ss = ex.superset_group || "SINGLE";
      if (!pairMap.has(ss)) {
        const obj = { ss, items: [] };
        pairMap.set(ss, obj);
        pairs.push(obj);
      }
      pairMap.get(ss).items.push({ ex, idx });
    });

    $("rot-preview-list").innerHTML = pairs.map((p) => `
      <div class="rot-pair-box" data-ss="${escapeHtml(p.ss)}">
        <div class="rot-pair-head">Superset ${escapeHtml(p.ss)} · Rotate Stations</div>
        ${p.items.map(({ ex, idx }, i) => {
          const meta = findExerciseMeta(ex.name);
          const feelTag = meta?.feel === "Joint-Friendly" ? "🛡️ Joint-Friendly" : `${meta?.equip || "Lift"}`;
          return `
            <div class="rot-ex-line">
              <div style="min-width:0;">
                <div class="rot-ex-name">
                  <span class="station-tag ${i % 2 === 1 ? "s2" : ""}">${escapeHtml(p.ss)}${i + 1}</span>
                  ${escapeHtml(ex.name)}
                </div>
                <div class="rot-ex-meta">${escapeHtml(ex.muscle)} · ${feelTag} · ${ex.warmup_sets ? `${ex.warmup_sets}W + ` : ""}${ex.working_sets} sets</div>
              </div>
              <button type="button" class="swap-mini-btn" data-swap-preview="${idx}" title="Replace exercise">⇄ Swap</button>
            </div>`;
        }).join("")}
      </div>`).join("");
  }

  function openSwapModal(context) {
    state.swapContext = context;
    let currentName = "";
    let currentMuscle = "Chest";

    if (context.mode === "preview") {
      const item = state.rotation.previewExercises[context.idx];
      if (!item) return;
      currentName = item.name;
      currentMuscle = item.muscle || findExerciseMeta(item.name)?.muscle || "Chest";
    } else if (context.mode === "active") {
      const ex = state.activeWorkout?.exercises.find((x) => x.id === context.exId);
      if (!ex) return;
      currentName = ex.name;
      currentMuscle = ex.muscle || findExerciseMeta(ex.name)?.muscle || "Chest";
    }

    $("swap-modal-title").textContent = `Swap: ${currentName}`;
    $("swap-modal-sub").textContent = `Pick an alternative for ${currentMuscle} (or switch muscle group)`;

    // Populate muscle dropdown
    const mSel = $("swap-muscle-select");
    mSel.innerHTML = Object.keys(EXERCISE_LIBRARY)
      .map((m) => `<option value="${escapeHtml(m)}" ${m === currentMuscle ? "selected" : ""}>${escapeHtml(m)}</option>`)
      .join("");

    $("swap-feel-select").value = "all";
    $("swap-custom-input").value = "";
    renderSwapOptions(currentName);
    $("swap-modal").classList.remove("hidden");
  }

  function renderSwapOptions(currentName = "") {
    const muscle = $("swap-muscle-select").value;
    const filter = $("swap-feel-select").value;
    const pool = EXERCISE_LIBRARY[muscle] || [];

    const filtered = pool.filter((item) => {
      if (filter === "all") return true;
      if (filter === "Joint-Friendly") return item.feel === "Joint-Friendly";
      return item.equip === filter;
    });

    const box = $("swap-options-list");
    if (!filtered.length) {
      box.innerHTML = `<div class="empty-state">No exercises match that filter for ${escapeHtml(muscle)}. Try "All Options".</div>`;
      return;
    }

    box.innerHTML = filtered.map((item) => {
      const isCur = item.name.toLowerCase() === String(currentName || "").toLowerCase();
      const prev = getLastExerciseSets(item.name);
      const prevText = prev.length ? `Last: ${prev[0].weight_lbs}×${prev[0].reps}` : "Never logged";
      const feelBadge = item.feel === "Joint-Friendly"
        ? `<span class="pill pill-green">🛡️ Joint-Friendly</span>`
        : item.feel === "Heavy"
        ? `<span class="pill pill-amber">Heavy</span>`
        : `<span class="pill pill-blue">${escapeHtml(item.feel)}</span>`;
      return `
        <button type="button" class="swap-option ${isCur ? "is-current" : ""}" data-pick-swap="${escapeHtml(item.name)}" data-pick-muscle="${escapeHtml(muscle)}">
          <div>
            <div style="font-weight:700; font-size:0.9rem;">${escapeHtml(item.name)} ${isCur ? "(Current)" : ""}</div>
            <div class="small muted">${escapeHtml(item.equip)} · ${prevText}</div>
          </div>
          ${feelBadge}
        </button>`;
    }).join("");
  }

  function applyExerciseSwap(newName, newMuscle) {
    const cleanName = String(newName || "").trim();
    if (!cleanName || !state.swapContext) return;
    const muscle = newMuscle || findExerciseMeta(cleanName)?.muscle || "Chest";

    if (state.swapContext.mode === "preview") {
      const item = state.rotation.previewExercises[state.swapContext.idx];
      if (item) {
        item.name = cleanName;
        item.muscle = muscle;
      }
      renderRotationCard();
      showToast(`Swapped to ${cleanName}`);
    } else if (state.swapContext.mode === "active" && state.activeWorkout) {
      const ex = state.activeWorkout.exercises.find((x) => x.id === state.swapContext.exId);
      if (ex) {
        ex.name = cleanName;
        ex.muscle = muscle;
        // Update uncompleted working sets with last logged numbers for the replacement lift
        const prev = getLastExerciseSets(cleanName);
        let workIdx = 0;
        ex.sets.forEach((st) => {
          if (!st.is_warmup) {
            if (!st.done) {
              const ref = prev[workIdx] || prev[prev.length - 1] || null;
              st.weight_lbs = ref ? ref.weight_lbs : "";
              st.reps = ref ? ref.reps : "";
            }
            workIdx++;
          } else if (!st.done && prev[0]) {
            st.weight_lbs = Math.round((prev[0].weight_lbs * 0.5) / 5) * 5;
          }
        });
        saveDraftWorkout();
        renderActiveWorkoutView();
        showToast(`Swapped to ${cleanName}!`);
      }
    }

    $("swap-modal").classList.add("hidden");
    state.swapContext = null;
  }

  function renderActiveCardioList() {
    const list = $("active-cardio-list");
    const items = state.activeWorkout?.cardio || [];
    if (!items.length) {
      list.innerHTML = `<div class="small muted">No cardio attached yet. Tap <strong>+ Add Cardio</strong> to log Pickleball or any cardio with this workout.</div>`;
      return;
    }
    list.innerHTML = items.map((c, idx) => `
      <div class="list-item">
        <div>
          <div class="item-title">
            <span>🏓 ${escapeHtml(c.activity)}</span>
            <span class="pill pill-green">${c.minutes} min · ${escapeHtml(c.intensity || "Moderate")}</span>
          </div>
          ${c.notes ? `<div class="item-sub">${escapeHtml(c.notes)}</div>` : ""}
        </div>
        <button type="button" class="del-btn" data-del-active-cardio="${idx}" title="Remove cardio">✕</button>
      </div>`).join("");
  }

  function renderActiveWorkoutView() {
    clearInterval(state.elapsedInterval);
    const hasActive = Boolean(state.activeWorkout);
    $("workout-launcher").classList.toggle("hidden", hasActive);
    $("active-workout-view").classList.toggle("hidden", !hasActive);
    $("active-workout-pill").classList.toggle("hidden", !hasActive);

    if (!hasActive) return;

    $("active-workout-title").value = state.activeWorkout.title;
    $("active-workout-date").value = state.activeWorkout.workout_date;
    $("active-workout-notes").value = state.activeWorkout.notes || "";
    renderActiveCardioList();
    updateElapsedClock();
    state.elapsedInterval = setInterval(updateElapsedClock, 1000);

    const container = $("active-blocks-container");
    if (!state.activeWorkout.exercises.length) {
      container.innerHTML = `<div class="card"><div class="empty-state">Add your first exercise or superset pair below to start logging sets.</div></div>`;
      return;
    }

    const blocks = groupExercisesIntoBlocks(state.activeWorkout.exercises);
    container.innerHTML = blocks.map((blk) => {
      if (blk.type === "superset" && blk.items.length >= 2) {
        return renderSupersetBlockHtml(blk);
      }
      // Single exercise (or solo exercise tagged with a superset letter waiting for its pair)
      const items = blk.type === "superset" ? blk.items : [{ ex: blk.ex, idx: blk.idx }];
      return items.map((item) => renderSingleExerciseBlockHtml(item.ex)).join("");
    }).join("");
  }

  function renderSingleExerciseBlockHtml(ex) {
    const prev = getLastExerciseSets(ex.name);
    const prevSummary = prev.length
      ? `Last: ${prev.length}×${prev[0].reps} @ ${prev[0].weight_lbs} lbs`
      : "No previous log";
    const ssTag = ex.superset_group ? `<span class="pill pill-blue">Superset ${escapeHtml(ex.superset_group)} (add 2nd lift to pair)</span>` : "";

    let workIdx = 0;
    const rowsHtml = ex.sets.map((st, sIdx) => {
      if (!st.is_warmup) workIdx++;
      const prevSet = !st.is_warmup ? (prev[workIdx - 1] || prev[prev.length - 1]) : null;
      const prevText = st.is_warmup ? "Warm-up" : (prevSet ? `${prevSet.weight_lbs}×${prevSet.reps}` : "--");
      return `
        <div class="set-row ${st.done ? "done" : ""} ${st.is_warmup ? "warmup" : ""}">
          <button type="button" class="set-type-btn ${st.is_warmup ? "is-warmup" : ""}" data-act="toggle-warmup" data-ex="${ex.id}" data-set="${st.id}" title="Tap to toggle Warm-up (W)">
            ${st.is_warmup ? "W" : workIdx}
          </button>
          <div class="set-info">
            <div class="set-prev">${prevText}</div>
          </div>
          <input type="number" inputmode="decimal" step="2.5" min="0" class="set-input" placeholder="lbs" value="${st.weight_lbs}" data-set-field="weight_lbs" data-ex="${ex.id}" data-set="${st.id}" />
          <input type="number" inputmode="numeric" min="0" class="set-input" placeholder="reps" value="${st.reps}" data-set-field="reps" data-ex="${ex.id}" data-set="${st.id}" />
          <button type="button" class="check-btn ${st.done ? "checked" : ""}" data-act="toggle-done" data-ex="${ex.id}" data-set="${st.id}">✓</button>
          <button type="button" class="del-btn" data-act="del-set" data-ex="${ex.id}" data-set="${st.id}" title="Remove set">✕</button>
        </div>`;
    }).join("");

    return `
      <div class="exercise-block">
        <div class="block-head">
          <div>
            <div class="block-title">
              <span>${escapeHtml(ex.name)}</span>
              ${ssTag}
            </div>
            <div class="block-sub">${prevSummary} · Rest ${ex.rest_sec}s</div>
          </div>
          <div class="btn-row">
            <button type="button" class="swap-mini-btn" data-act="swap-active" data-ex="${ex.id}" title="Swap exercise">⇄ Swap</button>
            <select class="compact-select" data-act="change-ss" data-ex="${ex.id}" title="Pair into Superset" style="padding:4px 6px; font-size:0.76rem;">
              <option value="" ${!ex.superset_group ? "selected" : ""}>Single</option>
              <option value="A" ${ex.superset_group === "A" ? "selected" : ""}>SS A</option>
              <option value="B" ${ex.superset_group === "B" ? "selected" : ""}>SS B</option>
              <option value="C" ${ex.superset_group === "C" ? "selected" : ""}>SS C</option>
              <option value="D" ${ex.superset_group === "D" ? "selected" : ""}>SS D</option>
            </select>
            <button type="button" class="del-btn" data-act="del-ex" data-ex="${ex.id}" title="Remove exercise">✕</button>
          </div>
        </div>
        <div class="set-table-head">
          <span>Set</span><span>Last</span><span>lbs</span><span>Reps</span><span>✓</span><span></span>
        </div>
        ${rowsHtml}
        <div class="btn-row" style="margin-top:8px;">
          <button type="button" class="btn btn-secondary btn-xs" data-act="add-set" data-ex="${ex.id}">+ Work Set</button>
          <button type="button" class="btn btn-ghost btn-xs" data-act="add-warmup" data-ex="${ex.id}">+ Warm-up</button>
        </div>
      </div>`;
  }

  function renderSupersetBlockHtml(blk) {
    const code = blk.code;
    const rawItems = blk.items.map((x) => x.ex);
    const startOffset = Number(state.activeWorkout.supersetStartOrder?.[code] || 0) % rawItems.length;
    // Rotate display order based on which station this partner starts at
    const ordered = rawItems.map((_, i) => {
      const origIdx = (i + startOffset) % rawItems.length;
      return { ex: rawItems[origIdx], stationNum: origIdx + 1 };
    });

    const stationsBarHtml = rawItems.map((ex, i) => `
      <div class="ss-station-row">
        <span><span class="station-tag ${i % 2 === 1 ? "s2" : ""}">${code}${i + 1}</span><strong>${escapeHtml(ex.name)}</strong> <span class="muted">(${escapeHtml(ex.muscle || findExerciseMeta(ex.name)?.muscle || "")})</span></span>
        <button type="button" class="swap-mini-btn" data-act="swap-active" data-ex="${ex.id}" title="Swap ${escapeHtml(ex.name)}">⇄ Swap</button>
      </div>`).join("");
    const restSec = rawItems[0]?.rest_sec || Number(state.user?.default_rest_sec) || 90;

    // Warm-up sets section (if any exercise in superset has warm-ups)
    const warmupRows = [];
    ordered.forEach(({ ex, stationNum }) => {
      ex.sets.forEach((st) => {
        if (st.is_warmup) {
          warmupRows.push({ ex, st, stationNum });
        }
      });
    });

    const warmupsHtml = warmupRows.length
      ? `<div class="round-divider">Warm-Up Sets</div>` + warmupRows.map(({ ex, st, stationNum }) => `
          <div class="set-row warmup ${st.done ? "done" : ""}">
            <button type="button" class="set-type-btn is-warmup" data-act="toggle-warmup" data-ex="${ex.id}" data-set="${st.id}" title="Tap to switch to Working Set">W</button>
            <div class="set-info">
              <div class="set-ex-label"><span class="station-tag ${stationNum % 2 === 0 ? "s2" : ""}">${code}${stationNum}</span>${escapeHtml(ex.name)}</div>
              <div class="set-prev">Warm-up</div>
            </div>
            <input type="number" inputmode="decimal" step="2.5" min="0" class="set-input" placeholder="lbs" value="${st.weight_lbs}" data-set-field="weight_lbs" data-ex="${ex.id}" data-set="${st.id}" />
            <input type="number" inputmode="numeric" min="0" class="set-input" placeholder="reps" value="${st.reps}" data-set-field="reps" data-ex="${ex.id}" data-set="${st.id}" />
            <button type="button" class="check-btn ${st.done ? "checked" : ""}" data-act="toggle-done" data-ex="${ex.id}" data-set="${st.id}">✓</button>
            <button type="button" class="del-btn" data-act="del-set" data-ex="${ex.id}" data-set="${st.id}">✕</button>
          </div>`).join("")
      : "";

    // Interleaved working rounds
    const workingLists = ordered.map(({ ex, stationNum }) => ({
      ex,
      stationNum,
      prev: getLastExerciseSets(ex.name),
      workSets: ex.sets.filter((s) => !s.is_warmup)
    }));
    const maxRounds = Math.max(0, ...workingLists.map((w) => w.workSets.length));

    let roundsHtml = "";
    for (let r = 0; r < maxRounds; r++) {
      roundsHtml += `<div class="round-divider">Round ${r + 1}</div>`;
      workingLists.forEach(({ ex, stationNum, prev, workSets }) => {
        const st = workSets[r];
        if (!st) return;
        const prevRef = prev[r] || prev[prev.length - 1];
        const prevText = prevRef ? `Last: ${prevRef.weight_lbs}×${prevRef.reps}` : "No prior";
        roundsHtml += `
          <div class="set-row ${st.done ? "done" : ""}">
            <button type="button" class="set-type-btn" data-act="toggle-warmup" data-ex="${ex.id}" data-set="${st.id}" title="Tap to toggle Warm-up">${r + 1}</button>
            <div class="set-info">
              <div class="set-ex-label"><span class="station-tag ${stationNum % 2 === 0 ? "s2" : ""}">${code}${stationNum}</span>${escapeHtml(ex.name)}</div>
              <div class="set-prev">${prevText}</div>
            </div>
            <input type="number" inputmode="decimal" step="2.5" min="0" class="set-input" placeholder="lbs" value="${st.weight_lbs}" data-set-field="weight_lbs" data-ex="${ex.id}" data-set="${st.id}" />
            <input type="number" inputmode="numeric" min="0" class="set-input" placeholder="reps" value="${st.reps}" data-set-field="reps" data-ex="${ex.id}" data-set="${st.id}" />
            <button type="button" class="check-btn ${st.done ? "checked" : ""}" data-act="toggle-done" data-ex="${ex.id}" data-set="${st.id}">✓</button>
            <button type="button" class="del-btn" data-act="del-set" data-ex="${ex.id}" data-set="${st.id}">✕</button>
          </div>`;
      });
    }

    const startStationLabel = `${code}${ordered[0].stationNum} (${ordered[0].ex.name.split(" ")[0]})`;

    return `
      <div class="exercise-block superset-block" data-ss="${escapeHtml(code)}">
        <div class="block-head">
          <div>
            <div class="block-title">
              <span class="pill pill-blue">SUPERSET ${escapeHtml(code)}</span>
              <span class="small muted">Rest ${restSec}s after round</span>
            </div>
            <div class="ss-stations-bar">${stationsBarHtml}</div>
          </div>
          <button type="button" class="btn btn-ghost btn-xs" data-act="unlink-ss" data-ss="${escapeHtml(code)}">Unlink</button>
        </div>

        <div class="rotation-bar">
          <span>Your start station: <strong>${escapeHtml(startStationLabel)}</strong></span>
          <button type="button" class="btn btn-secondary btn-xs" data-act="rotate-ss" data-ss="${escapeHtml(code)}">Swap A1↔A2</button>
        </div>

        <div class="set-table-head">
          <span>Set</span><span>Station / Last</span><span>lbs</span><span>Reps</span><span>✓</span><span></span>
        </div>
        ${warmupsHtml}
        ${roundsHtml}

        <div class="btn-row" style="margin-top:8px;">
          <button type="button" class="btn btn-secondary btn-xs" data-act="add-round" data-ss="${escapeHtml(code)}">+ Add Round</button>
          <button type="button" class="btn btn-ghost btn-xs" data-act="add-ss-warmup" data-ss="${escapeHtml(code)}">+ Warm-up Pair</button>
        </div>
      </div>`;
  }

  function handleSetChecked(ex, st) {
    if (!st.done) return; // Unchecked

    // Warm-up sets don't trigger full 90s rest
    if (st.is_warmup) {
      showToast("Warm-up complete");
      return;
    }

    const ss = (ex.superset_group || "").trim().toUpperCase();
    const restSec = Number(ex.rest_sec) || Number(state.user?.default_rest_sec) || 90;

    if (!ss) {
      startRestTimer(restSec, `${ex.name} · Rest`);
      return;
    }

    // Check if paired in a superset
    const peers = state.activeWorkout.exercises.filter((e) => (e.superset_group || "").trim().toUpperCase() === ss);
    if (peers.length < 2) {
      startRestTimer(restSec, `${ex.name} · Rest`);
      return;
    }

    // Find which working round index this set belongs to
    const myWorkSets = ex.sets.filter((s) => !s.is_warmup);
    const roundIdx = myWorkSets.findIndex((s) => s.id === st.id);

    const allPeersDoneInRound = peers.every((peer) => {
      const pw = peer.sets.filter((s) => !s.is_warmup);
      return !pw[roundIdx] || pw[roundIdx].done;
    });

    if (allPeersDoneInRound) {
      startRestTimer(restSec, `Superset ${ss} Round ${roundIdx + 1} Rest`);
      showToast(`Round ${roundIdx + 1} done — ${restSec}s rest!`);
    } else {
      showToast("Set done — rotate stations with partner!");
    }
  }

  async function finishAndSaveWorkout() {
    const w = state.activeWorkout;
    if (!w) return;

    const setsPayload = [];
    w.exercises.forEach((ex, exIdx) => {
      let setNum = 0;
      ex.sets.forEach((st) => {
        // Save checked sets; if user didn't check any boxes, save sets with reps > 0
        if (st.done) {
          setNum++;
          setsPayload.push({
            exercise: ex.name,
            exercise_order: exIdx + 1,
            superset_group: ex.superset_group || null,
            set_number: setNum,
            is_warmup: Boolean(st.is_warmup),
            reps: parseInt(st.reps, 10) || 0,
            weight_lbs: Number(st.weight_lbs) || 0,
            notes: null
          });
        }
      });
    });

    const cardioPayload = Array.isArray(w.cardio) ? w.cardio : [];
    if (!setsPayload.length && !cardioPayload.length) {
      return showToast("Check off (✓) at least one set or add cardio before finishing.", true);
    }

    const durationMin = Math.max(1, Math.round((Date.now() - w.started_at) / 60000));
    const btn = $("btn-finish-workout");
    btn.disabled = true;
    btn.textContent = "Saving...";

    try {
      await apiCall("save_workout_session", {
        p_pin: state.activePin,
        p_workout_date: w.workout_date || todayLocalISO(),
        p_title: (w.title || "Workout").trim(),
        p_template_id: w.template_id || null,
        p_group_id: w.group_id || null,
        p_duration_min: durationMin,
        p_notes: (w.notes || "").trim() || null,
        p_sets: setsPayload,
        p_cardio: cardioPayload,
        p_split_key: w.split_key || null,
        p_rotation_week: w.rotation_week || null
      });

      state.activeWorkout = null;
      saveDraftWorkout();
      stopRestTimer();
      showToast(`Workout saved (${setsPayload.length} sets · ${durationMin} min)!`);
      await refreshDashboard();
      switchWorkoutSubtab("history");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = "Finish & Save";
    }
  }

  function renderWorkoutsTab() {
    renderWorkoutLauncher();
    renderActiveWorkoutView();
    renderTemplatesSubtab();
    renderGroupsSubtab();
    renderWorkoutHistorySubtab();
    renderMonthlyPRReminderBanner();
  }

  function formatTemplateSummary(exercises) {
    if (!Array.isArray(exercises) || !exercises.length) return "No exercises";
    const groups = new Map();
    const parts = [];
    exercises.forEach((ex) => {
      const ss = (ex.superset_group || "").trim().toUpperCase();
      if (ss) {
        if (!groups.has(ss)) {
          const arr = [];
          groups.set(ss, arr);
          parts.push({ ss, arr });
        }
        groups.get(ss).push(ex.name);
      } else {
        parts.push({ ss: null, name: ex.name });
      }
    });
    return parts.map((p) => p.ss ? `SS ${p.ss}: ${p.arr.join(" / ")}` : p.name).join(" · ");
  }

  function renderWorkoutLauncher() {
    renderRotationCard();
    // Group lined-up workouts
    const lineupBox = $("group-lineup-container");
    const scheduledGroups = state.groups.filter((g) => g.scheduled_template_id);
    if (!scheduledGroups.length) {
      lineupBox.innerHTML = "";
    } else {
      lineupBox.innerHTML = scheduledGroups.map((g) => {
        const tpl = state.templates.find((t) => t.id === g.scheduled_template_id);
        if (!tpl) return "";
        const dateLabel = g.scheduled_date === todayLocalISO() ? "Today" : formatDateShort(g.scheduled_date);
        return `
          <div class="lineup-card">
            <div class="lineup-eyebrow">🔥 ${escapeHtml(g.name)} · Lined Up (${dateLabel})</div>
            <div class="lineup-title">${escapeHtml(tpl.name)}</div>
            <div class="item-sub" style="margin-bottom:10px;">${escapeHtml(formatTemplateSummary(tpl.exercises))}</div>
            <button type="button" class="btn btn-primary btn-full" data-launch-tpl="${tpl.id}">Start Group Workout</button>
          </div>`;
      }).join("");
    }

    // Quick Template Launcher list
    const list = $("launcher-templates-list");
    if (!state.templates.length) {
      list.innerHTML = `<div class="empty-state">No templates saved yet. Create one with Superset pairs to share with your workout partner.</div>`;
      return;
    }

    list.innerHTML = state.templates.map((t) => `
      <div class="list-item">
        <div style="min-width:0;">
          <div class="item-title">
            <span>${escapeHtml(t.name)}</span>
            ${t.group_name ? `<span class="pill pill-purple">👥 ${escapeHtml(t.group_name)}</span>` : `<span class="pill pill-blue">Private</span>`}
          </div>
          <div class="item-sub">${escapeHtml(formatTemplateSummary(t.exercises))}</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-launch-tpl="${t.id}">Start</button>
      </div>`).join("");
  }

  // ---- TEMPLATES SUB-TAB ----
  function renderTemplatesSubtab() {
    // Sync group dropdown inside template builder
    const sel = $("tpl-group");
    const curVal = sel.value;
    sel.innerHTML = `<option value="">Private (Just Me)</option>` +
      state.groups.map((g) => `<option value="${g.id}">Share with Group: ${escapeHtml(g.name)}</option>`).join("");
    if (curVal && state.groups.some((g) => g.id === curVal)) sel.value = curVal;

    const list = $("templates-list");
    if (!state.templates.length) {
      list.innerHTML = `<div class="empty-state">Tap <strong>+ New Template</strong> above to build a reusable split with warm-ups and supersets.</div>`;
      return;
    }

    list.innerHTML = state.templates.map((t) => `
      <div class="list-item-col">
        <div class="block-head" style="margin-bottom:6px;">
          <div>
            <div class="item-title">
              <span>${escapeHtml(t.name)}</span>
              ${t.group_name ? `<span class="pill pill-purple">👥 ${escapeHtml(t.group_name)}</span>` : `<span class="pill pill-blue">Private</span>`}
            </div>
            <div class="item-sub">${escapeHtml(formatTemplateSummary(t.exercises))}</div>
            ${t.notes ? `<div class="item-sub">${escapeHtml(t.notes)}</div>` : ""}
          </div>
          <button type="button" class="del-btn" data-del-tpl="${t.id}" title="Delete template">✕</button>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-xs" data-launch-tpl="${t.id}">Start</button>
          <button type="button" class="btn btn-secondary btn-xs" data-edit-tpl="${t.id}">Edit</button>
          ${t.group_id ? `<button type="button" class="btn btn-ghost btn-xs" data-lineup-tpl="${t.id}" data-lineup-grp="${t.group_id}">Line Up Today</button>` : ""}
        </div>
      </div>`).join("");
  }

  function openTemplateBuilder(existingTpl = null) {
    const defRest = Number(state.user?.default_rest_sec) || 90;
    $("tpl-id").value = existingTpl ? existingTpl.id : "";
    $("tpl-builder-heading").textContent = existingTpl ? "Edit Template" : "New Template";
    $("tpl-name").value = existingTpl ? existingTpl.name : "";
    $("tpl-notes").value = existingTpl ? (existingTpl.notes || "") : "";
    $("tpl-group").value = existingTpl?.group_id || (state.groups[0]?.id || "");

    if (existingTpl && Array.isArray(existingTpl.exercises) && existingTpl.exercises.length) {
      state.tplDraftExercises = existingTpl.exercises.map((ex) => ({
        name: ex.name || "",
        superset_group: ex.superset_group || "",
        warmup_sets: Number(ex.warmup_sets) || 0,
        working_sets: Number(ex.working_sets) || 3,
        rest_sec: Number(ex.rest_sec) || defRest
      }));
    } else {
      // Default to one Superset A pair so partner workflow is 1-click ready
      state.tplDraftExercises = [
        { name: "", superset_group: "A", warmup_sets: 1, working_sets: 3, rest_sec: defRest },
        { name: "", superset_group: "A", warmup_sets: 1, working_sets: 3, rest_sec: defRest }
      ];
    }

    renderTemplateBuilderRows();
    $("template-builder-card").classList.remove("hidden");
    $("template-builder-card").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderTemplateBuilderRows() {
    const box = $("tpl-exercises-container");
    if (!state.tplDraftExercises.length) {
      box.innerHTML = `<div class="empty-state">Add exercises or a Superset Pair above.</div>`;
      return;
    }

    box.innerHTML = state.tplDraftExercises.map((ex, i) => `
      <div class="tpl-ex-row" data-tpl-idx="${i}">
        <div class="tpl-ex-top">
          <input type="text" list="exercise-suggestions" placeholder="Exercise name" value="${escapeHtml(ex.name)}" data-tpl-field="name" data-tpl-idx="${i}" required />
          <button type="button" class="del-btn" data-tpl-remove="${i}" title="Remove">✕</button>
        </div>
        <div class="tpl-ex-grid">
          <div class="field">
            <label>Superset</label>
            <select data-tpl-field="superset_group" data-tpl-idx="${i}">
              <option value="" ${!ex.superset_group ? "selected" : ""}>None</option>
              <option value="A" ${ex.superset_group === "A" ? "selected" : ""}>SS A</option>
              <option value="B" ${ex.superset_group === "B" ? "selected" : ""}>SS B</option>
              <option value="C" ${ex.superset_group === "C" ? "selected" : ""}>SS C</option>
              <option value="D" ${ex.superset_group === "D" ? "selected" : ""}>SS D</option>
            </select>
          </div>
          <div class="field">
            <label>Warm-up</label>
            <input type="number" min="0" max="5" value="${ex.warmup_sets}" data-tpl-field="warmup_sets" data-tpl-idx="${i}" />
          </div>
          <div class="field">
            <label>Work Sets</label>
            <input type="number" min="1" max="10" value="${ex.working_sets}" data-tpl-field="working_sets" data-tpl-idx="${i}" />
          </div>
          <div class="field">
            <label>Rest (s)</label>
            <input type="number" min="15" max="300" step="15" value="${ex.rest_sec}" data-tpl-field="rest_sec" data-tpl-idx="${i}" />
          </div>
        </div>
      </div>`).join("");
  }

  function nextUnusedSupersetLetter() {
    const used = new Set(state.tplDraftExercises.map((e) => e.superset_group).filter(Boolean));
    for (const l of ["A", "B", "C", "D"]) {
      if (!used.has(l)) return l;
    }
    return "A";
  }

  // ---- GROUPS SUB-TAB ----
  function renderGroupsSubtab() {
    const box = $("groups-list-container");
    if (!state.groups.length) {
      box.innerHTML = `
        <div class="card">
          <div class="empty-state">
            You aren't in a workout group yet. Create one below and text the 6-character Join Code to your workout partner to share templates and line up workouts together.
          </div>
        </div>`;
      return;
    }

    box.innerHTML = state.groups.map((g) => {
      const groupTemplates = state.templates.filter((t) => t.group_id === g.id || t.user_id === state.user.id);
      const membersHtml = (g.members || []).map((m) => `<span class="pill pill-blue">${escapeHtml(m.display_name)}</span>`).join("");
      const activityHtml = (g.recent_activity || []).length
        ? g.recent_activity.slice(0, 6).map((a) => `
            <div class="item-sub">
              <strong>${escapeHtml(a.display_name)}</strong> · ${escapeHtml(a.title)}
              (${a.working_sets} sets${Array.isArray(a.cardio) && a.cardio.length ? ` + 🏓 ${a.cardio.map((c) => `${c.activity} ${c.minutes}m`).join(", ")}` : ""}${a.duration_min ? ` · ${a.duration_min}m` : ""}) — ${formatDateShort(a.workout_date).replace(/, \d{4}$/, "")}
            </div>`).join("")
        : `<div class="item-sub">No recent group workouts yet.</div>`;

      return `
        <div class="card">
          <div class="card-header">
            <div>
              <h2>👥 ${escapeHtml(g.name)}</h2>
              <div class="small muted">Tap code to copy &amp; invite partners</div>
            </div>
            <button type="button" class="join-code-pill" data-copy-code="${escapeHtml(g.join_code)}" title="Copy Join Code">${escapeHtml(g.join_code)}</button>
          </div>

          <div class="member-chips">${membersHtml}</div>

          <div class="drawer" style="margin-top:0; margin-bottom:12px;">
            <strong class="small" style="display:block; margin-bottom:6px;">Line Up Next Group Workout</strong>
            <div class="inline-row">
              <div class="field compact flex-2">
                <label>Template</label>
                <select data-sched-tpl="${g.id}">
                  <option value="">-- Clear Lineup --</option>
                  ${groupTemplates.map((t) => `<option value="${t.id}" ${t.id === g.scheduled_template_id ? "selected" : ""}>${escapeHtml(t.name)}</option>`).join("")}
                </select>
              </div>
              <div class="field compact">
                <label>Date</label>
                <input type="date" value="${g.scheduled_date || todayLocalISO()}" data-sched-date="${g.id}" />
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm btn-full" data-save-schedule="${g.id}">Set Group Lineup</button>
          </div>

          <strong class="small" style="display:block; margin-bottom:4px;">Recent Partner Activity</strong>
          <div style="margin-bottom: 12px;">${activityHtml}</div>

          <button type="button" class="btn btn-ghost btn-xs" data-leave-group="${g.id}">Leave Group</button>
        </div>`;
    }).join("");
  }

  // ---- HISTORY SUB-TAB & STRENGTH CHART ----
  function renderWorkoutHistorySubtab() {
    const loggedExercises = getAllLoggedExercises();
    const sel = $("workout-chart-select");
    const prevVal = sel.value;
    if (!loggedExercises.length) {
      sel.innerHTML = `<option value="">No exercises yet</option>`;
    } else {
      sel.innerHTML = loggedExercises.map((ex) => `<option value="${escapeHtml(ex)}">${escapeHtml(ex)}</option>`).join("");
      if (loggedExercises.includes(prevVal)) sel.value = prevVal;
    }
    renderWorkoutChart();

    const list = $("workout-history-list");
    if (!state.sessions.length) {
      list.innerHTML = `<div class="empty-state">No completed workout sessions yet.</div>`;
      return;
    }

    list.innerHTML = state.sessions.slice(0, 40).map((s) => {
      const sets = s.sets || [];
      const workSets = sets.filter((x) => !x.is_warmup);
      const vol = workSets.reduce((sum, x) => sum + Number(x.reps) * Number(x.weight_lbs), 0);

      // Group sets by exercise_order + exercise
      const byEx = [];
      const map = new Map();
      sets.forEach((st) => {
        const key = `${st.exercise_order}:${st.exercise}`;
        if (!map.has(key)) {
          const obj = { exercise: st.exercise, ss: st.superset_group, sets: [] };
          map.set(key, obj);
          byEx.push(obj);
        }
        map.get(key).sets.push(st);
      });

      const exLines = byEx.map((item) => {
        const ssPill = item.ss ? `<span class="station-tag">${escapeHtml(item.ss)}</span>` : "";
        const setSummaries = item.sets.map((st) =>
          st.is_warmup
            ? `<span class="muted">W:${st.weight_lbs}×${st.reps}</span>`
            : `${st.weight_lbs}×${st.reps}`
        ).join(", ");
        return `<div>${ssPill}<strong>${escapeHtml(item.exercise)}</strong>: ${setSummaries}</div>`;
      }).join("");

      return `
        <div class="list-item-col">
          <div class="block-head" style="margin-bottom:4px;">
            <div>
              <div class="item-title">
                <span>${escapeHtml(s.title)}</span>
                ${workSets.length ? `<span class="pill pill-blue">${workSets.length} work sets</span>` : ""}
                ${(s.cardio || []).map((c) => `<span class="pill pill-green">🏓 ${escapeHtml(c.activity)} ${c.minutes}m</span>`).join("")}
              </div>
              <div class="item-sub">${formatDateShort(s.workout_date)}${s.duration_min ? ` · ${s.duration_min} min` : ""} · Vol: ${Math.round(vol).toLocaleString()} lbs</div>
              ${s.notes ? `<div class="item-sub">${escapeHtml(s.notes)}</div>` : ""}
            </div>
            <button type="button" class="del-btn" data-del-session="${s.id}" title="Delete session">✕</button>
          </div>
          ${exLines ? `<div class="session-sets-preview">${exLines}</div>` : ""}
          ${(s.cardio || []).length ? `<div class="session-sets-preview">${s.cardio.map((c) => `<div>🏓 <strong>${escapeHtml(c.activity)}</strong>: ${c.minutes} min (${escapeHtml(c.intensity || "Moderate")})${c.notes ? ` · ${escapeHtml(c.notes)}` : ""}</div>`).join("")}</div>` : ""}
          ${workSets.length ? `<div class="btn-row" style="margin-top:8px;"><button type="button" class="btn btn-ghost btn-xs" data-session-to-tpl="${s.id}">Save as Template</button></div>` : ""}
        </div>`;
    }).join("");
  }

  function renderWorkoutChart() {
    const exName = $("workout-chart-select").value;
    const emptyEl = $("workout-chart-empty");
    if (state.workoutChart) { state.workoutChart.destroy(); state.workoutChart = null; }
    if (!exName) { emptyEl.classList.remove("hidden"); return; }

    // For each session containing this exercise (working sets only), take heaviest weight & best est 1RM
    const points = [];
    state.sessions.slice().reverse().forEach((s) => {
      const workSets = (s.sets || []).filter(
        (st) => !st.is_warmup && st.exercise.trim().toLowerCase() === exName.toLowerCase()
      );
      if (!workSets.length) return;
      const topWeight = Math.max(...workSets.map((st) => Number(st.weight_lbs) || 0));
      const top1RM = Math.max(...workSets.map((st) => calcEst1RM(st.weight_lbs, st.reps)));
      points.push({ date: s.workout_date, topWeight, top1RM });
    });

    if (!points.length) { emptyEl.classList.remove("hidden"); return; }
    emptyEl.classList.add("hidden");

    const ctx = $("workout-chart").getContext("2d");
    state.workoutChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: points.map((p) => formatDateShort(p.date).replace(/, \d{4}$/, "")),
        datasets: [
          {
            label: "Top Working Weight (lbs)",
            data: points.map((p) => p.topWeight),
            borderColor: "#38bdf8",
            backgroundColor: "rgba(56, 189, 248, 0.14)",
            borderWidth: 2.5,
            pointRadius: 4,
            tension: 0.2,
            fill: true
          },
          {
            label: "Est 1RM (lbs)",
            data: points.map((p) => p.top1RM),
            borderColor: "#f59e0b",
            borderDash: [5, 4],
            borderWidth: 2,
            pointRadius: 3,
            tension: 0.2,
            fill: false
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#cbd5e1", boxWidth: 12, font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: "#94a3b8", maxTicksLimit: 6 }, grid: { color: "rgba(148,163,184,0.08)" } },
          y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.12)" } }
        }
      }
    });
  }

  // ============================================================
  // TAB 4: RESULTS & MONTHLY PR SCHEDULE
  // ============================================================
  function getNextPRScheduleInfo() {
    const dayOfMonth = Math.min(28, Math.max(1, Number(state.user?.pr_day_of_month) || 1));
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let nextDate = new Date(now.getFullYear(), now.getMonth(), dayOfMonth);
    if (nextDate < todayStart) {
      nextDate = new Date(now.getFullYear(), now.getMonth() + 1, dayOfMonth);
    }
    const diffDays = Math.round((nextDate - todayStart) / 86400000);
    return {
      dayOfMonth,
      nextDate,
      diffDays,
      label: nextDate.toLocaleDateString([], { month: "short", day: "numeric" })
    };
  }

  function renderMonthlyPRReminderBanner() {
    const info = getNextPRScheduleInfo();
    const banner = $("workout-pr-reminder");
    if (info.diffDays <= 3) {
      banner.classList.remove("hidden");
      $("workout-pr-reminder-title").textContent =
        info.diffDays === 0 ? "🏆 Monthly PR Check-In is Today!" : `🏆 Monthly PR Day in ${info.diffDays} day${info.diffDays === 1 ? "" : "s"}`;
      $("workout-pr-reminder-sub").textContent = `Scheduled for the ${ordinal(info.dayOfMonth)} of every month (${info.label}).`;
    } else {
      banner.classList.add("hidden");
    }
  }

  function renderSummaryTab() {
    const workoutDays = new Set(state.sessions.map((s) => s.workout_date)).size;
    let totalVol = 0;
    state.sessions.forEach((s) => {
      (s.sets || []).forEach((st) => {
        if (!st.is_warmup) totalVol += Number(st.reps) * Number(st.weight_lbs);
      });
    });
    const totalFastHours = state.fasts.reduce((sum, f) => sum + (new Date(f.end_time) - new Date(f.start_time)) / 3600000, 0);

    $("sum-workout-days").textContent = `${workoutDays}`;
    $("sum-volume").textContent = `${Math.round(totalVol).toLocaleString()} lbs`;
    $("sum-fast-hours").textContent = `${Math.round(totalFastHours)}h`;
    $("sum-checkins").textContent = `${state.measurements.length}`;
    let cardioMin = 0;
    let cardioCount = 0;
    state.sessions.forEach((s) => {
      (s.cardio || []).forEach((c) => {
        cardioMin += Number(c.minutes) || 0;
        cardioCount++;
      });
    });
    $("sum-cardio-min").textContent = cardioMin >= 60 ? `${(cardioMin / 60).toFixed(1)}h` : `${cardioMin}m`;
    $("sum-cardio-count").textContent = `${cardioCount}`;

    // Monthly PR Schedule Info
    const info = getNextPRScheduleInfo();
    $("pr-schedule-status").textContent = info.diffDays === 0
      ? `Every ${ordinal(info.dayOfMonth)} of month · PR Day is TODAY!`
      : `Every ${ordinal(info.dayOfMonth)} of month · Next: ${info.label} (${info.diffDays}d)`;

    const benchmarks = Array.isArray(state.user?.pr_benchmarks) && state.user.pr_benchmarks.length
      ? state.user.pr_benchmarks
      : ["Bench Press", "Squat", "Deadlift", "Overhead Press"];

    $("set-pr-day").value = info.dayOfMonth;
    $("set-default-rest").value = Number(state.user?.default_rest_sec) || 90;
    $("set-pr-benchmarks").value = benchmarks.join(", ");

    // Render Benchmark PR Cards
    const grid = $("pr-benchmarks-grid");
    grid.innerHTML = benchmarks.map((lift) => {
      const tests = state.prTests.filter((p) => p.exercise.trim().toLowerCase() === lift.trim().toLowerCase());
      if (!tests.length) {
        return `
          <div class="pr-card">
            <div class="pr-name">${escapeHtml(lift)}</div>
            <div class="pr-main muted">--</div>
            <div class="pr-sub">Not tested yet</div>
          </div>`;
      }
      const latest = tests[0];
      const latest1RM = calcEst1RM(latest.weight_lbs, latest.reps);
      let deltaHtml = "";
      if (tests.length > 1) {
        const prev1RM = calcEst1RM(tests[1].weight_lbs, tests[1].reps);
        const diff = latest1RM - prev1RM;
        deltaHtml = `<div class="pr-delta" style="color:${diff >= 0 ? "#10b981" : "#f59e0b"}">${diff >= 0 ? "+" : ""}${diff} lbs Est 1RM vs prior</div>`;
      }
      return `
        <div class="pr-card">
          <div class="pr-name">${escapeHtml(lift)}</div>
          <div class="pr-main">${latest.weight_lbs} lbs <span class="small muted">×${latest.reps}</span></div>
          <div class="pr-sub">Est 1RM: ${latest1RM} lbs · ${formatDateShort(latest.test_date).replace(/, \d{4}$/, "")}</div>
          ${deltaHtml}
        </div>`;
    }).join("");

    // PR Check-In History
    const prList = $("pr-history-list");
    if (!state.prTests.length) {
      prList.innerHTML = `<div class="empty-state">No monthly PR check-ins logged yet. Test your lifts on your scheduled PR day and record them above.</div>`;
    } else {
      prList.innerHTML = state.prTests.slice(0, 30).map((p) => `
        <div class="list-item">
          <div>
            <div class="item-title">
              <span>${escapeHtml(p.exercise)}</span>
              <span class="pill pill-amber">${p.weight_lbs} lbs × ${p.reps}</span>
            </div>
            <div class="item-sub">${formatDateShort(p.test_date)} · Est 1RM: ${calcEst1RM(p.weight_lbs, p.reps)} lbs</div>
            ${p.notes ? `<div class="item-sub">${escapeHtml(p.notes)}</div>` : ""}
          </div>
          <button type="button" class="del-btn" data-del-pr="${p.id}" title="Delete PR test">✕</button>
        </div>`).join("");
    }
  }

  function exportUserCSV() {
    const lines = [["Type", "Date", "Title / Exercise", "Detail 1", "Detail 2", "Detail 3", "Notes"]];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

    state.fasts.forEach((f) => {
      const hrs = ((new Date(f.end_time) - new Date(f.start_time)) / 3600000).toFixed(2);
      lines.push(["Fast", f.start_time.slice(0, 10), `Goal ${f.target_hours}h`, `${hrs} hrs`, f.start_time, f.end_time, f.notes || ""]);
    });

    state.measurements.forEach((m) => {
      lines.push(["Measurement", m.log_date, "Body Check-In", m.weight_lbs != null ? `${m.weight_lbs} lbs` : "", m.waist_in != null ? `Waist ${m.waist_in}"` : "", m.body_fat_pct != null ? `${m.body_fat_pct}% BF` : "", m.notes || ""]);
    });

    state.sessions.forEach((s) => {
      (s.sets || []).forEach((st) => {
        lines.push([
          "Workout Set",
          s.workout_date,
          `${s.title} - ${st.exercise}`,
          st.is_warmup ? "Warm-up" : `Set ${st.set_number}`,
          `${st.weight_lbs} lbs x ${st.reps}`,
          st.superset_group ? `Superset ${st.superset_group}` : "Single",
          s.notes || ""
        ]);
      });
    });

    state.sessions.forEach((s) => {
      (s.cardio || []).forEach((c) => {
        lines.push(["Cardio", s.workout_date, c.activity, `${c.minutes} min`, c.intensity || "Moderate", s.title, c.notes || ""]);
      });
    });

    state.prTests.forEach((p) => {
      lines.push(["Monthly PR", p.test_date, p.exercise, `${p.weight_lbs} lbs`, `${p.reps} reps`, `Est 1RM ${calcEst1RM(p.weight_lbs, p.reps)}`, p.notes || ""]);
    });

    const csv = lines.map((row) => row.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(state.user?.display_name || "fitness").toLowerCase().replace(/\s+/g, "-")}-history-v3.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV downloaded!");
  }

  // ============================================================
  // NAVIGATION HELPERS
  // ============================================================
  function switchMainTab(tab) {
    document.querySelectorAll(".bottom-nav .nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tab}`));
    if (tab === "body") renderBodyChart();
    if (tab === "workouts") renderWorkoutChart();
  }

  function switchWorkoutSubtab(wtab) {
    document.querySelectorAll("#workout-subtabs .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.wtab === wtab));
    document.querySelectorAll(".wsub-panel").forEach((p) => p.classList.toggle("active", p.id === `wtab-${wtab}`));
    if (wtab === "history") renderWorkoutChart();
  }

  // ============================================================
  // EVENT WIRING
  // ============================================================
  function bindEvents() {
    if (CFG.APP_NAME) {
      $("auth-app-title").textContent = CFG.APP_NAME;
      document.title = CFG.APP_NAME;
    }
    if (state.demoMode) $("setup-banner").classList.remove("hidden");

    $("btn-demo-fill").addEventListener("click", () => {
      state.pinInput = "1234";
      renderPinDots();
      loginWithPin("1234");
    });

    // Auth mode tabs
    document.querySelectorAll("#auth-mode-tabs .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#auth-mode-tabs .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const mode = btn.dataset.authMode;
        $("login-view").classList.toggle("hidden", mode !== "login");
        $("register-form").classList.toggle("hidden", mode !== "register");
      });
    });

    $("pin-keypad").addEventListener("click", (e) => {
      const btn = e.target.closest(".key");
      if (btn) handlePinKey(btn.dataset.key);
    });

    window.addEventListener("keydown", (e) => {
      if ($("auth-screen").classList.contains("hidden") || $("login-view").classList.contains("hidden")) return;
      if (/^[0-9]$/.test(e.key)) handlePinKey(e.key);
      else if (e.key === "Backspace") handlePinKey("back");
      else if (e.key === "Enter" && state.pinInput.length >= 4) loginWithPin(state.pinInput);
    });

    $("btn-login").addEventListener("click", () => {
      if (state.pinInput.length >= 4) loginWithPin(state.pinInput);
    });

    $("register-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = $("register-error");
      errEl.classList.add("hidden");
      const name = $("reg-name").value.trim();
      const pin = $("reg-pin").value.trim();
      const confirmPin = $("reg-pin-confirm").value.trim();
      const fastHours = Number($("reg-fast-hours").value) || 16;

      if (!/^[0-9]{4,6}$/.test(pin)) { errEl.textContent = "PIN must be 4 to 6 digits."; errEl.classList.remove("hidden"); return; }
      if (pin !== confirmPin) { errEl.textContent = "PINs do not match."; errEl.classList.remove("hidden"); return; }

      const btn = $("btn-register");
      btn.disabled = true;
      btn.textContent = "Creating...";
      try {
        await apiCall("register_user", { p_display_name: name, p_pin: pin, p_default_fast_hours: fastHours });
        $("register-form").reset();
        $("reg-fast-hours").value = 16;
        await loginWithPin(pin);
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove("hidden");
      } finally {
        btn.disabled = false;
        btn.textContent = "Create Profile & Sign In";
      }
    });

    // Top bar & bottom nav
    $("btn-refresh").addEventListener("click", () => refreshDashboard(true));
    $("btn-logout").addEventListener("click", logout);
    $("btn-switch-user").addEventListener("click", logout);
    $("btn-export-csv").addEventListener("click", exportUserCSV);

    document.querySelectorAll(".bottom-nav .nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchMainTab(btn.dataset.tab));
    });

    document.querySelectorAll("#workout-subtabs .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchWorkoutSubtab(btn.dataset.wtab));
    });

    // Floating Rest Timer controls
    $("btn-rest-minus").addEventListener("click", () => adjustRestTimer(-15));
    $("btn-rest-plus").addEventListener("click", () => adjustRestTimer(15));
    $("btn-rest-skip").addEventListener("click", stopRestTimer);
    $("btn-rest-mute").addEventListener("click", () => {
      state.restTimer.muted = !state.restTimer.muted;
      localStorage.setItem(STORAGE_MUTE_KEY, state.restTimer.muted ? "1" : "0");
      $("btn-rest-mute").textContent = state.restTimer.muted ? "🔇" : "🔊";
    });
    $("btn-quick-rest").addEventListener("click", () => startRestTimer(Number(state.user?.default_rest_sec) || 90, "REST TIMER"));

    document.querySelectorAll("[data-quick-rest]").forEach((btn) => {
      btn.addEventListener("click", () => startRestTimer(Number(btn.dataset.quickRest), "MANUAL REST"));
    });

    // ---- FASTING EVENTS ----
    $("fast-presets").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      document.querySelectorAll("#fast-presets .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      $("fast-custom-hours").value = chip.dataset.hours;
      updateFastTick();
    });
    $("fast-custom-hours").addEventListener("input", updateFastTick);

    $("btn-start-fast").addEventListener("click", async () => {
      const targetHours = Number($("fast-custom-hours").value) || 16;
      const customStart = $("fast-start-input").value;
      const startIso = customStart ? new Date(customStart).toISOString() : new Date().toISOString();
      try {
        await apiCall("start_fast", { p_pin: state.activePin, p_target_hours: targetHours, p_start_time: startIso });
        showToast("Fast started!");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    $("btn-edit-fast").addEventListener("click", () => {
      if (!state.activeFast) return;
      $("edit-fast-hours").value = state.activeFast.target_hours;
      $("edit-fast-start").value = toDatetimeLocalValue(state.activeFast.start_time);
      $("fast-edit-drawer").classList.toggle("hidden");
    });
    $("btn-cancel-fast-edit").addEventListener("click", () => $("fast-edit-drawer").classList.add("hidden"));
    $("btn-save-fast-edit").addEventListener("click", async () => {
      if (!state.activeFast) return;
      const newHours = Number($("edit-fast-hours").value) || 16;
      const newStartVal = $("edit-fast-start").value;
      if (!newStartVal) return showToast("Pick a valid start time.", true);
      try {
        await apiCall("update_active_fast", {
          p_pin: state.activePin, p_fast_id: state.activeFast.id,
          p_start_time: new Date(newStartVal).toISOString(), p_target_hours: newHours
        });
        $("fast-edit-drawer").classList.add("hidden");
        showToast("Fast updated!");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    $("btn-end-fast").addEventListener("click", async () => {
      if (!state.activeFast || !confirm("End your current fast now?")) return;
      try {
        await apiCall("end_fast", { p_pin: state.activePin, p_fast_id: state.activeFast.id, p_end_time: new Date().toISOString(), p_notes: null });
        showToast("Fast saved to history!");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    $("fast-history-list").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-del-fast]");
      if (!btn || !confirm("Delete this fast record?")) return;
      try {
        await apiCall("delete_fast", { p_pin: state.activePin, p_fast_id: btn.dataset.delFast });
        showToast("Fast deleted");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    // ---- BODY METRICS EVENTS ----
    $("body-metric-pills").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      document.querySelectorAll("#body-metric-pills .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      state.selectedMetric = chip.dataset.metric;
      renderBodyChart();
    });

    $("body-range-pills").addEventListener("click", (e) => {
      const btn = e.target.closest(".pill-btn");
      if (!btn) return;
      document.querySelectorAll("#body-range-pills .pill-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.selectedDays = Number(btn.dataset.days);
      renderBodyChart();
    });

    $("measurement-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        p_pin: state.activePin,
        p_log_date: $("m-date").value || todayLocalISO(),
        p_weight_lbs: parseNullableNumber($("m-weight").value),
        p_waist_in: parseNullableNumber($("m-waist").value),
        p_chest_in: parseNullableNumber($("m-chest").value),
        p_arms_in: parseNullableNumber($("m-arms").value),
        p_hips_in: parseNullableNumber($("m-hips").value),
        p_body_fat_pct: parseNullableNumber($("m-bf").value),
        p_notes: $("m-notes").value.trim() || null
      };
      if (payload.p_weight_lbs === null && payload.p_waist_in === null && payload.p_chest_in === null && payload.p_arms_in === null && payload.p_hips_in === null && payload.p_body_fat_pct === null) {
        return showToast("Enter at least one measurement.", true);
      }
      try {
        await apiCall("log_measurement", payload);
        $("measurement-form").reset();
        $("m-date").value = todayLocalISO();
        showToast("Check-in saved!");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    $("measurement-history-list").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-del-meas]");
      if (!btn || !confirm("Delete this check-in?")) return;
      try {
        await apiCall("delete_measurement", { p_pin: state.activePin, p_id: btn.dataset.delMeas });
        showToast("Check-in deleted");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    // ---- WORKOUT LAUNCHER & ACTIVE SESSION EVENTS ----
    $("btn-go-pr-checkin").addEventListener("click", () => switchMainTab("summary"));
    $("btn-start-empty-workout").addEventListener("click", () => startWorkoutFromTemplate(null));
    $("btn-goto-new-template").addEventListener("click", () => {
      switchWorkoutSubtab("templates");
      openTemplateBuilder(null);
    });

    // Launch template clicks (in launcher, lineup banner, or templates list)
    $("tab-workouts").addEventListener("click", async (e) => {
      const launchBtn = e.target.closest("[data-launch-tpl]");
      if (launchBtn) {
        if (state.activeWorkout && !confirm("Replace your currently active workout?")) return;
        const tpl = state.templates.find((t) => t.id === launchBtn.dataset.launchTpl);
        if (tpl) startWorkoutFromTemplate(tpl);
        return;
      }

      const editTplBtn = e.target.closest("[data-edit-tpl]");
      if (editTplBtn) {
        const tpl = state.templates.find((t) => t.id === editTplBtn.dataset.editTpl);
        if (tpl) openTemplateBuilder(tpl);
        return;
      }

      const delTplBtn = e.target.closest("[data-del-tpl]");
      if (delTplBtn) {
        if (!confirm("Delete this template?")) return;
        try {
          await apiCall("delete_template", { p_pin: state.activePin, p_template_id: delTplBtn.dataset.delTpl });
          showToast("Template deleted");
          await refreshDashboard();
        } catch (err) { showToast(err.message, true); }
        return;
      }

      const lineupBtn = e.target.closest("[data-lineup-tpl]");
      if (lineupBtn) {
        try {
          await apiCall("schedule_group_workout", {
            p_pin: state.activePin,
            p_group_id: lineupBtn.dataset.lineupGrp,
            p_template_id: lineupBtn.dataset.lineupTpl,
            p_scheduled_date: todayLocalISO()
          });
          showToast("Lined up for your group today!");
          await refreshDashboard();
        } catch (err) { showToast(err.message, true); }
        return;
      }
    });

    // Active workout metadata changes
    $("active-workout-title").addEventListener("input", (e) => {
      if (state.activeWorkout) { state.activeWorkout.title = e.target.value; saveDraftWorkout(); }
    });
    $("active-workout-date").addEventListener("change", (e) => {
      if (state.activeWorkout) { state.activeWorkout.workout_date = e.target.value; saveDraftWorkout(); }
    });
    $("active-workout-notes").addEventListener("input", (e) => {
      if (state.activeWorkout) { state.activeWorkout.notes = e.target.value; saveDraftWorkout(); }
    });

    $("btn-finish-workout").addEventListener("click", finishAndSaveWorkout);
    $("btn-discard-workout").addEventListener("click", () => {
      if (!confirm("Discard this active workout without saving?")) return;
      state.activeWorkout = null;
      saveDraftWorkout();
      stopRestTimer();
      renderActiveWorkoutView();
      showToast("Workout discarded");
    });

    // Add exercise to active workout
    $("btn-add-active-exercise").addEventListener("click", () => {
      if (!state.activeWorkout) return;
      const name = $("add-ex-name").value.trim();
      if (!name) return showToast("Enter an exercise name.", true);
      const ss = $("add-ex-superset").value;
      const warmups = Math.max(0, parseInt($("add-ex-warmups").value, 10) || 0);
      const workSets = Math.max(1, parseInt($("add-ex-sets").value, 10) || 3);
      const restSec = Math.max(15, parseInt($("add-ex-rest").value, 10) || 90);

      state.activeWorkout.exercises.push({
        id: uid(),
        name,
        muscle: findExerciseMeta(name)?.muscle || "Chest",
        superset_group: ss,
        rest_sec: restSec,
        sets: buildExerciseSetsFromSpec(name, warmups, workSets)
      });
      $("add-ex-name").value = "";
      saveDraftWorkout();
      renderActiveWorkoutView();
      showToast(ss ? `Added ${name} to Superset ${ss}` : `Added ${name}`);
    });

    // Active blocks interactions (click & input delegation)
    $("active-blocks-container").addEventListener("click", (e) => {
      if (!state.activeWorkout) return;
      const el = e.target.closest("[data-act]");
      if (!el) return;
      const act = el.dataset.act;

      if (act === "rotate-ss") {
        const ss = el.dataset.ss;
        const peers = state.activeWorkout.exercises.filter((x) => x.superset_group === ss);
        const cur = Number(state.activeWorkout.supersetStartOrder?.[ss] || 0);
        state.activeWorkout.supersetStartOrder = state.activeWorkout.supersetStartOrder || {};
        state.activeWorkout.supersetStartOrder[ss] = (cur + 1) % Math.max(1, peers.length);
        saveDraftWorkout();
        renderActiveWorkoutView();
        return;
      }

      if (act === "unlink-ss") {
        const ss = el.dataset.ss;
        state.activeWorkout.exercises.forEach((x) => { if (x.superset_group === ss) x.superset_group = ""; });
        saveDraftWorkout();
        renderActiveWorkoutView();
        return;
      }

      if (act === "add-round") {
        const ss = el.dataset.ss;
        state.activeWorkout.exercises.forEach((ex) => {
          if (ex.superset_group === ss) {
            const last = ex.sets.filter((s) => !s.is_warmup).slice(-1)[0];
            ex.sets.push({ id: uid(), is_warmup: false, weight_lbs: last ? last.weight_lbs : "", reps: last ? last.reps : "", done: false });
          }
        });
        saveDraftWorkout();
        renderActiveWorkoutView();
        return;
      }

      if (act === "add-ss-warmup") {
        const ss = el.dataset.ss;
        state.activeWorkout.exercises.forEach((ex) => {
          if (ex.superset_group === ss) {
            ex.sets.unshift({ id: uid(), is_warmup: true, weight_lbs: "", reps: 10, done: false });
          }
        });
        saveDraftWorkout();
        renderActiveWorkoutView();
        return;
      }

      const ex = state.activeWorkout.exercises.find((x) => x.id === el.dataset.ex);
      if (!ex) return;

      if (act === "swap-active") {
        openSwapModal({ mode: "active", exId: ex.id });
        return;
      }

      if (act === "del-ex") {
        if (!confirm(`Remove ${ex.name}?`)) return;
        state.activeWorkout.exercises = state.activeWorkout.exercises.filter((x) => x.id !== ex.id);
        saveDraftWorkout();
        renderActiveWorkoutView();
        return;
      }

      if (act === "add-set") {
        const last = ex.sets.filter((s) => !s.is_warmup).slice(-1)[0];
        ex.sets.push({ id: uid(), is_warmup: false, weight_lbs: last ? last.weight_lbs : "", reps: last ? last.reps : "", done: false });
        saveDraftWorkout();
        renderActiveWorkoutView();
        return;
      }

      if (act === "add-warmup") {
        ex.sets.unshift({ id: uid(), is_warmup: true, weight_lbs: "", reps: 10, done: false });
        saveDraftWorkout();
        renderActiveWorkoutView();
        return;
      }

      const st = ex.sets.find((s) => s.id === el.dataset.set);
      if (!st) return;

      if (act === "toggle-warmup") {
        st.is_warmup = !st.is_warmup;
        saveDraftWorkout();
        renderActiveWorkoutView();
      } else if (act === "toggle-done") {
        st.done = !st.done;
        saveDraftWorkout();
        renderActiveWorkoutView();
        handleSetChecked(ex, st);
      } else if (act === "del-set") {
        ex.sets = ex.sets.filter((s) => s.id !== st.id);
        saveDraftWorkout();
        renderActiveWorkoutView();
      }
    });

    $("active-blocks-container").addEventListener("change", (e) => {
      if (!state.activeWorkout) return;
      const sel = e.target.closest("[data-act='change-ss']");
      if (sel) {
        const ex = state.activeWorkout.exercises.find((x) => x.id === sel.dataset.ex);
        if (ex) {
          ex.superset_group = sel.value;
          saveDraftWorkout();
          renderActiveWorkoutView();
        }
      }
    });

    $("active-blocks-container").addEventListener("input", (e) => {
      if (!state.activeWorkout) return;
      const inp = e.target.closest("[data-set-field]");
      if (!inp) return;
      const ex = state.activeWorkout.exercises.find((x) => x.id === inp.dataset.ex);
      const st = ex?.sets.find((s) => s.id === inp.dataset.set);
      if (st) {
        st[inp.dataset.setField] = inp.value;
        saveDraftWorkout();
      }
    });

    // ---- TEMPLATE BUILDER EVENTS ----
    $("btn-open-template-builder").addEventListener("click", () => openTemplateBuilder(null));
    $("btn-close-template-builder").addEventListener("click", () => $("template-builder-card").classList.add("hidden"));

    $("btn-tpl-add-ex").addEventListener("click", () => {
      state.tplDraftExercises.push({ name: "", superset_group: "", warmup_sets: 1, working_sets: 3, rest_sec: Number(state.user?.default_rest_sec) || 90 });
      renderTemplateBuilderRows();
    });

    $("btn-tpl-add-superset").addEventListener("click", () => {
      const letter = nextUnusedSupersetLetter();
      const rest = Number(state.user?.default_rest_sec) || 90;
      state.tplDraftExercises.push(
        { name: "", superset_group: letter, warmup_sets: 1, working_sets: 3, rest_sec: rest },
        { name: "", superset_group: letter, warmup_sets: 1, working_sets: 3, rest_sec: rest }
      );
      renderTemplateBuilderRows();
    });

    $("tpl-exercises-container").addEventListener("input", (e) => {
      const el = e.target.closest("[data-tpl-field]");
      if (!el) return;
      const idx = Number(el.dataset.tplIdx);
      const field = el.dataset.tplField;
      if (state.tplDraftExercises[idx]) {
        state.tplDraftExercises[idx][field] = (field === "name" || field === "superset_group") ? el.value : Number(el.value);
      }
    });
    $("tpl-exercises-container").addEventListener("change", (e) => {
      const el = e.target.closest("[data-tpl-field]");
      if (!el) return;
      const idx = Number(el.dataset.tplIdx);
      const field = el.dataset.tplField;
      if (state.tplDraftExercises[idx]) {
        state.tplDraftExercises[idx][field] = (field === "name" || field === "superset_group") ? el.value : Number(el.value);
      }
    });
    $("tpl-exercises-container").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tpl-remove]");
      if (!btn) return;
      state.tplDraftExercises.splice(Number(btn.dataset.tplRemove), 1);
      renderTemplateBuilderRows();
    });

    $("template-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const cleanEx = state.tplDraftExercises
        .map((x) => ({
          name: String(x.name || "").trim(),
          superset_group: x.superset_group || "",
          warmup_sets: Math.max(0, Number(x.warmup_sets) || 0),
          working_sets: Math.max(1, Number(x.working_sets) || 3),
          rest_sec: Math.max(15, Number(x.rest_sec) || 90)
        }))
        .filter((x) => x.name.length > 0);

      if (!cleanEx.length) return showToast("Add at least one named exercise.", true);

      try {
        await apiCall("save_template", {
          p_pin: state.activePin,
          p_template_id: $("tpl-id").value || null,
          p_name: $("tpl-name").value.trim(),
          p_group_id: $("tpl-group").value || null,
          p_notes: $("tpl-notes").value.trim() || null,
          p_exercises: cleanEx
        });
        $("template-builder-card").classList.add("hidden");
        showToast("Template saved!");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    // ---- GROUP EVENTS ----
    $("create-group-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("new-group-name").value.trim();
      try {
        const g = await apiCall("create_group", { p_pin: state.activePin, p_name: name });
        $("new-group-name").value = "";
        showToast(`Group created! Join code: ${g.join_code}`);
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    $("join-group-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = $("join-group-code").value.trim().toUpperCase();
      try {
        const g = await apiCall("join_group", { p_pin: state.activePin, p_join_code: code });
        $("join-group-code").value = "";
        showToast(`Joined "${g.name}"!`);
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    $("groups-list-container").addEventListener("click", async (e) => {
      const copyBtn = e.target.closest("[data-copy-code]");
      if (copyBtn) {
        const code = copyBtn.dataset.copyCode;
        try { await navigator.clipboard.writeText(code); showToast(`Copied join code: ${code}`); }
        catch (_) { showToast(`Share code: ${code}`); }
        return;
      }

      const schedBtn = e.target.closest("[data-save-schedule]");
      if (schedBtn) {
        const gid = schedBtn.dataset.saveSchedule;
        const tplSel = document.querySelector(`[data-sched-tpl="${gid}"]`);
        const dateInp = document.querySelector(`[data-sched-date="${gid}"]`);
        try {
          await apiCall("schedule_group_workout", {
            p_pin: state.activePin,
            p_group_id: gid,
            p_template_id: tplSel.value || null,
            p_scheduled_date: dateInp.value || todayLocalISO()
          });
          showToast(tplSel.value ? "Group workout lined up!" : "Group lineup cleared");
          await refreshDashboard();
        } catch (err) { showToast(err.message, true); }
        return;
      }

      const leaveBtn = e.target.closest("[data-leave-group]");
      if (leaveBtn) {
        if (!confirm("Leave this workout group?")) return;
        try {
          await apiCall("leave_group", { p_pin: state.activePin, p_group_id: leaveBtn.dataset.leaveGroup });
          showToast("Left group");
          await refreshDashboard();
        } catch (err) { showToast(err.message, true); }
      }
    });

    // ---- HISTORY EVENTS ----
    $("workout-chart-select").addEventListener("change", renderWorkoutChart);

    $("workout-history-list").addEventListener("click", async (e) => {
      const delBtn = e.target.closest("[data-del-session]");
      if (delBtn) {
        if (!confirm("Delete this workout session?")) return;
        try {
          await apiCall("delete_workout_session", { p_pin: state.activePin, p_session_id: delBtn.dataset.delSession });
          showToast("Session deleted");
          await refreshDashboard();
        } catch (err) { showToast(err.message, true); }
        return;
      }

      const toTplBtn = e.target.closest("[data-session-to-tpl]");
      if (toTplBtn) {
        const sess = state.sessions.find((s) => s.id === toTplBtn.dataset.sessionToTpl);
        if (!sess) return;
        const exMap = new Map();
        (sess.sets || []).forEach((st) => {
          const key = `${st.exercise_order}:${st.exercise}`;
          if (!exMap.has(key)) {
            exMap.set(key, { name: st.exercise, superset_group: st.superset_group || "", warmup_sets: 0, working_sets: 0, rest_sec: Number(state.user?.default_rest_sec) || 90 });
          }
          const item = exMap.get(key);
          if (st.is_warmup) item.warmup_sets++;
          else item.working_sets++;
        });
        switchWorkoutSubtab("templates");
        openTemplateBuilder({
          id: "",
          name: sess.title,
          group_id: state.groups[0]?.id || "",
          notes: sess.notes || "",
          exercises: Array.from(exMap.values()).map((x) => ({ ...x, working_sets: Math.max(1, x.working_sets) }))
        });
      }
    });

    // ---- MONTHLY PR SCHEDULE EVENTS ----
    $("btn-toggle-pr-settings").addEventListener("click", () => $("pr-settings-form").classList.toggle("hidden"));
    $("btn-cancel-pr-settings").addEventListener("click", () => $("pr-settings-form").classList.add("hidden"));

    $("pr-settings-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const day = Math.min(28, Math.max(1, parseInt($("set-pr-day").value, 10) || 1));
      const rest = Math.min(300, Math.max(15, parseInt($("set-default-rest").value, 10) || 90));
      const benchmarks = $("set-pr-benchmarks").value.split(",").map((s) => s.trim()).filter(Boolean);
      try {
        await apiCall("update_pr_schedule", {
          p_pin: state.activePin,
          p_pr_day_of_month: day,
          p_benchmarks: benchmarks.length ? benchmarks : ["Bench Press", "Squat", "Deadlift", "Overhead Press"],
          p_default_rest_sec: rest
        });
        $("pr-settings-form").classList.add("hidden");
        showToast("PR schedule & rest default saved!");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    $("btn-pull-best-lift").addEventListener("click", () => {
      const ex = $("pr-exercise").value.trim().toLowerCase();
      if (!ex) return showToast("Type a lift name first (e.g. Bench Press).", true);
      const cutoff = Date.now() - 35 * 86400000;
      let best = null;
      state.sessions.forEach((s) => {
        if (new Date(s.workout_date + "T12:00:00").getTime() < cutoff) return;
        (s.sets || []).forEach((st) => {
          if (st.is_warmup || st.exercise.trim().toLowerCase() !== ex) return;
          const e1 = calcEst1RM(st.weight_lbs, st.reps);
          if (!best || e1 > best.e1) best = { weight: st.weight_lbs, reps: st.reps, e1, date: s.workout_date };
        });
      });
      if (!best) return showToast("No recent working sets found for that lift.", true);
      $("pr-weight").value = best.weight;
      $("pr-reps").value = best.reps;
      $("pr-date").value = best.date;
      showToast(`Pulled ${best.weight} lbs × ${best.reps}!`);
    });

    $("pr-test-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiCall("log_pr_test", {
          p_pin: state.activePin,
          p_test_date: $("pr-date").value || todayLocalISO(),
          p_exercise: $("pr-exercise").value.trim(),
          p_weight_lbs: Number($("pr-weight").value),
          p_reps: parseInt($("pr-reps").value, 10) || 1,
          p_notes: $("pr-notes").value.trim() || null
        });
        $("pr-weight").value = "";
        $("pr-reps").value = 1;
        $("pr-notes").value = "";
        showToast("Monthly PR logged!");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    $("pr-history-list").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-del-pr]");
      if (!btn || !confirm("Delete this PR record?")) return;
      try {
        await apiCall("delete_pr_test", { p_pin: state.activePin, p_id: btn.dataset.delPr });
        showToast("PR record deleted");
        await refreshDashboard();
      } catch (err) { showToast(err.message, true); }
    });

    // ---- v3 ROTATING SCHEDULE, SWAP MODAL & CARDIO EVENTS ----
    $("rot-split-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      state.rotation.split = btn.dataset.split;
      buildRotationPreview(false);
      renderRotationCard();
    });

    $("rot-week-pills").addEventListener("click", (e) => {
      const btn = e.target.closest(".pill-btn");
      if (!btn) return;
      state.rotation.week = Number(btn.dataset.rweek);
      buildRotationPreview(false);
      renderRotationCard();
    });

    $("btn-rot-joint-toggle").addEventListener("click", () => {
      state.rotation.jointFriendly = !state.rotation.jointFriendly;
      buildRotationPreview(false);
      renderRotationCard();
      showToast(state.rotation.jointFriendly ? "Joint-Friendly mode ON" : "Standard rotation restored");
    });

    $("btn-rot-shuffle").addEventListener("click", () => {
      buildRotationPreview(true);
      renderRotationCard();
      showToast("Shuffled exercises for this split!");
    });

    $("rot-preview-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-swap-preview]");
      if (!btn) return;
      openSwapModal({ mode: "preview", idx: Number(btn.dataset.swapPreview) });
    });

    $("rot-cardio-enable").addEventListener("change", (e) => {
      $("rot-cardio-fields").classList.toggle("hidden", !e.target.checked);
    });

    $("rot-cardio-presets").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      document.querySelectorAll("#rot-cardio-presets .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      $("rot-cardio-activity").value = chip.dataset.cact;
    });

    $("btn-start-rotation").addEventListener("click", () => {
      const splitCfg = ROTATION_SPLITS[state.rotation.split] || ROTATION_SPLITS.push;
      const title = `${splitCfg.label} · Wk ${state.rotation.week}${state.rotation.jointFriendly ? " (Joint-Friendly)" : ""}`;
      const cardio = [];
      if ($("rot-cardio-enable").checked) {
        const act = $("rot-cardio-activity").value.trim() || "Pickleball";
        const mins = Math.max(5, parseInt($("rot-cardio-min").value, 10) || 60);
        const intensity = $("rot-cardio-intensity").value || "Moderate";
        cardio.push({ activity: act, minutes: mins, intensity, notes: "" });
      }
      startWorkoutFromTemplate(
        { id: null, name: title, group_id: state.groups[0]?.id || null, exercises: state.rotation.previewExercises },
        { split_key: splitCfg.key, rotation_week: state.rotation.week, cardio }
      );
    });

    $("btn-save-rotation-tpl").addEventListener("click", () => {
      const splitCfg = ROTATION_SPLITS[state.rotation.split] || ROTATION_SPLITS.push;
      switchWorkoutSubtab("templates");
      openTemplateBuilder({
        id: "",
        name: `${splitCfg.label} · Wk ${state.rotation.week}`,
        group_id: state.groups[0]?.id || "",
        notes: `${splitCfg.musclesLabel} (Rotating Supersets)`,
        exercises: state.rotation.previewExercises.map((x) => ({ ...x }))
      });
    });

    // Standalone Cardio-Only Logger
    $("btn-open-cardio-only").addEventListener("click", () => {
      $("solo-cardio-date").value = todayLocalISO();
      $("cardio-only-form").classList.toggle("hidden");
    });
    $("btn-cancel-cardio-only").addEventListener("click", () => $("cardio-only-form").classList.add("hidden"));

    $("solo-cardio-presets").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      document.querySelectorAll("#solo-cardio-presets .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      $("solo-cardio-activity").value = chip.dataset.scact;
    });

    $("cardio-only-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const act = $("solo-cardio-activity").value.trim() || "Pickleball";
      const mins = Math.max(5, parseInt($("solo-cardio-min").value, 10) || 60);
      const intensity = $("solo-cardio-intensity").value || "Moderate";
      const notes = $("solo-cardio-notes").value.trim() || null;
      try {
        await apiCall("save_workout_session", {
          p_pin: state.activePin,
          p_workout_date: $("solo-cardio-date").value || todayLocalISO(),
          p_title: `${act} (Cardio)`,
          p_template_id: null,
          p_group_id: state.groups[0]?.id || null,
          p_duration_min: mins,
          p_notes: notes,
          p_sets: [],
          p_cardio: [{ activity: act, minutes: mins, intensity, notes: notes || "" }],
          p_split_key: null,
          p_rotation_week: null
        });
        $("cardio-only-form").classList.add("hidden");
        $("solo-cardio-notes").value = "";
        showToast(`Logged ${mins}m ${act}!`);
        await refreshDashboard();
        switchWorkoutSubtab("history");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Active Workout Cardio Add-On
    $("btn-toggle-active-cardio").addEventListener("click", () => $("active-cardio-drawer").classList.toggle("hidden"));
    $("btn-cancel-active-cardio").addEventListener("click", () => $("active-cardio-drawer").classList.add("hidden"));

    $("active-cardio-presets").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      document.querySelectorAll("#active-cardio-presets .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      $("ac-activity").value = chip.dataset.acact;
    });

    $("btn-add-active-cardio").addEventListener("click", () => {
      if (!state.activeWorkout) return;
      const act = $("ac-activity").value.trim() || "Pickleball";
      const mins = Math.max(5, parseInt($("ac-min").value, 10) || 60);
      const intensity = $("ac-intensity").value || "Moderate";
      const notes = $("ac-notes").value.trim();
      state.activeWorkout.cardio = state.activeWorkout.cardio || [];
      state.activeWorkout.cardio.push({ activity: act, minutes: mins, intensity, notes });
      $("ac-notes").value = "";
      $("active-cardio-drawer").classList.add("hidden");
      saveDraftWorkout();
      renderActiveCardioList();
      showToast(`Attached ${mins}m ${act}!`);
    });

    $("active-cardio-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del-active-cardio]");
      if (!btn || !state.activeWorkout) return;
      state.activeWorkout.cardio.splice(Number(btn.dataset.delActiveCardio), 1);
      saveDraftWorkout();
      renderActiveCardioList();
    });

    // Swap Exercise Modal Events
    $("btn-close-swap").addEventListener("click", () => {
      $("swap-modal").classList.add("hidden");
      state.swapContext = null;
    });
    $("swap-modal").addEventListener("click", (e) => {
      if (e.target.id === "swap-modal") {
        $("swap-modal").classList.add("hidden");
        state.swapContext = null;
      }
    });
    $("swap-muscle-select").addEventListener("change", () => renderSwapOptions());
    $("swap-feel-select").addEventListener("change", () => renderSwapOptions());
    $("swap-options-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pick-swap]");
      if (!btn) return;
      applyExerciseSwap(btn.dataset.pickSwap, btn.dataset.pickMuscle);
    });
    $("btn-swap-custom").addEventListener("click", () => {
      const val = $("swap-custom-input").value.trim();
      if (!val) return showToast("Type a custom exercise name first.", true);
      applyExerciseSwap(val, $("swap-muscle-select").value);
    });

    // Default dates
    $("solo-cardio-date").value = todayLocalISO();
    $("m-date").value = todayLocalISO();
    $("pr-date").value = todayLocalISO();
  }

  // ============================================================
  // INIT
  // ============================================================
  bindEvents();
  const savedPin = localStorage.getItem(STORAGE_PIN_KEY);
  if (savedPin && /^[0-9]{4,6}$/.test(savedPin)) {
    loginWithPin(savedPin, true);
  }
})();
