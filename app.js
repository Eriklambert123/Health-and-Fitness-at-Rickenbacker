/* ============================================================
   Iron & Fast — Mobile-First Fitness & Fasting App (v1)
   Pure JS + Supabase RPC + Chart.js (with Local Demo Fallback)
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

  const RING_CIRCUMFERENCE = 2 * Math.PI * 96; // 603.185...
  const STORAGE_PIN_KEY = "iron_fast_saved_pin";
  const STORAGE_DEMO_DB = "iron_fast_demo_db_v1";

  const COMMON_EXERCISES = [
    "Bench Press",
    "Incline Dumbbell Press",
    "Squat",
    "Deadlift",
    "Romanian Deadlift",
    "Overhead Press",
    "Barbell Row",
    "Pull-Ups",
    "Lat Pulldown",
    "Dumbbell Curl",
    "Tricep Pushdown",
    "Leg Press",
    "Lunges",
    "Lateral Raises",
    "Cable Row"
  ];

  const METRIC_META = {
    weight_lbs: { label: "Weight", unit: "lbs", color: "#10b981" },
    waist_in: { label: "Waist", unit: "in", color: "#38bdf8" },
    chest_in: { label: "Chest", unit: "in", color: "#a78bfa" },
    arms_in: { label: "Arms", unit: "in", color: "#f59e0b" },
    hips_in: { label: "Hips", unit: "in", color: "#f472b6" },
    body_fat_pct: { label: "Body Fat", unit: "%", color: "#fb7185" }
  };

  // App state
  const state = {
    demoMode: !IS_CONFIGURED,
    pinInput: "",
    activePin: null,
    user: null,
    activeFast: null,
    fasts: [],
    measurements: [],
    workouts: [],
    timerInterval: null,
    selectedMetric: "weight_lbs",
    selectedDays: 90,
    bodyChart: null,
    workoutChart: null,
    lastExerciseMatch: null
  };

  // DOM helper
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
        { id: "demo-1", display_name: "Demo Athlete", pin_code: "1234", default_fast_hours: 16 }
      ],
      fasts: [
        {
          id: "f-1",
          user_id: "demo-1",
          start_time: new Date(now - 2 * day - 17 * 3600000).toISOString(),
          end_time: new Date(now - 2 * day).toISOString(),
          target_hours: 16,
          notes: "Felt great"
        },
        {
          id: "f-2",
          user_id: "demo-1",
          start_time: new Date(now - 1 * day - 16.5 * 3600000).toISOString(),
          end_time: new Date(now - 1 * day).toISOString(),
          target_hours: 16,
          notes: null
        }
      ],
      measurements: [
        { id: "m-1", user_id: "demo-1", log_date: fmtDate(now - 21 * day), weight_lbs: 204.2, waist_in: 36.0, chest_in: 42.0, arms_in: 15.2, hips_in: 40.5, body_fat_pct: 20.4, notes: "Starting point", created_at: new Date(now - 21 * day).toISOString() },
        { id: "m-2", user_id: "demo-1", log_date: fmtDate(now - 14 * day), weight_lbs: 202.0, waist_in: 35.6, chest_in: 42.1, arms_in: 15.3, hips_in: 40.2, body_fat_pct: 19.8, notes: null, created_at: new Date(now - 14 * day).toISOString() },
        { id: "m-3", user_id: "demo-1", log_date: fmtDate(now - 7 * day), weight_lbs: 200.4, waist_in: 35.2, chest_in: 42.2, arms_in: 15.4, hips_in: 40.0, body_fat_pct: 19.3, notes: null, created_at: new Date(now - 7 * day).toISOString() },
        { id: "m-4", user_id: "demo-1", log_date: fmtDate(now - 1 * day), weight_lbs: 198.8, waist_in: 34.8, chest_in: 42.3, arms_in: 15.5, hips_in: 39.8, body_fat_pct: 18.9, notes: "Morning fasted", created_at: new Date(now - 1 * day).toISOString() }
      ],
      workouts: [
        { id: "w-1", user_id: "demo-1", workout_date: fmtDate(now - 14 * day), exercise: "Bench Press", sets: 3, reps: 8, weight_lbs: 175, notes: null, created_at: new Date(now - 14 * day).toISOString() },
        { id: "w-2", user_id: "demo-1", workout_date: fmtDate(now - 7 * day), exercise: "Bench Press", sets: 3, reps: 8, weight_lbs: 180, notes: "Smooth reps", created_at: new Date(now - 7 * day).toISOString() },
        { id: "w-3", user_id: "demo-1", workout_date: fmtDate(now - 2 * day), exercise: "Bench Press", sets: 3, reps: 8, weight_lbs: 185, notes: "New PR!", created_at: new Date(now - 2 * day).toISOString() },
        { id: "w-4", user_id: "demo-1", workout_date: fmtDate(now - 2 * day), exercise: "Squat", sets: 3, reps: 5, weight_lbs: 225, notes: null, created_at: new Date(now - 2 * day).toISOString() }
      ]
    };
    localStorage.setItem(STORAGE_DEMO_DB, JSON.stringify(seed));
    return seed;
  }

  function saveDemoDB(db) {
    localStorage.setItem(STORAGE_DEMO_DB, JSON.stringify(db));
  }

  function demoUuid() {
    return "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  async function apiCall(rpcName, params) {
    if (!state.demoMode && supabaseClient) {
      const { data, error } = await supabaseClient.rpc(rpcName, params);
      if (error) throw new Error(error.message || "Request failed");
      return data;
    }

    // Local demo simulation matching Supabase RPCs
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
      const user = { id: demoUuid(), display_name: name, pin_code: pin, default_fast_hours: Number(params.p_default_fast_hours) || 16 };
      db.users.push(user);
      saveDemoDB(db);
      return { id: user.id, display_name: user.display_name, default_fast_hours: user.default_fast_hours };
    }

    if (rpcName === "get_dashboard") {
      const u = getUser(params.p_pin);
      const userFasts = db.fasts.filter((f) => f.user_id === u.id).sort((a, b) => new Date(b.start_time) - new Date(a.start_time));
      const activeFast = userFasts.find((f) => !f.end_time) || null;
      const completedFasts = userFasts.filter((f) => Boolean(f.end_time));
      const measurements = db.measurements.filter((m) => m.user_id === u.id).sort((a, b) => (b.log_date + b.created_at).localeCompare(a.log_date + a.created_at));
      const workouts = db.workouts.filter((w) => w.user_id === u.id).sort((a, b) => (b.workout_date + b.created_at).localeCompare(a.workout_date + a.created_at));
      return {
        user: { id: u.id, display_name: u.display_name, default_fast_hours: u.default_fast_hours },
        active_fast: activeFast,
        fasts: completedFasts,
        measurements,
        workouts
      };
    }

    if (rpcName === "start_fast") {
      const u = getUser(params.p_pin);
      if (db.fasts.some((f) => f.user_id === u.id && !f.end_time)) throw new Error("You already have an active fast.");
      u.default_fast_hours = Number(params.p_target_hours) || 16;
      const f = { id: demoUuid(), user_id: u.id, start_time: params.p_start_time || new Date().toISOString(), end_time: null, target_hours: u.default_fast_hours, notes: null };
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
      const endIso = params.p_end_time || new Date().toISOString();
      if (new Date(endIso) < new Date(f.start_time)) throw new Error("End time cannot be before start time.");
      f.end_time = endIso;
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
        id: demoUuid(),
        user_id: u.id,
        log_date: params.p_log_date,
        weight_lbs: params.p_weight_lbs,
        waist_in: params.p_waist_in,
        chest_in: params.p_chest_in,
        arms_in: params.p_arms_in,
        hips_in: params.p_hips_in,
        body_fat_pct: params.p_body_fat_pct,
        notes: params.p_notes || null,
        created_at: new Date().toISOString()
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

    if (rpcName === "log_workout") {
      const u = getUser(params.p_pin);
      const row = {
        id: demoUuid(),
        user_id: u.id,
        workout_date: params.p_workout_date,
        exercise: params.p_exercise,
        sets: Number(params.p_sets),
        reps: Number(params.p_reps),
        weight_lbs: Number(params.p_weight_lbs),
        notes: params.p_notes || null,
        created_at: new Date().toISOString()
      };
      db.workouts.unshift(row);
      saveDemoDB(db);
      return row;
    }

    if (rpcName === "delete_workout") {
      const u = getUser(params.p_pin);
      db.workouts = db.workouts.filter((x) => !(x.id === params.p_id && x.user_id === u.id));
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
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60000);
    return local.toISOString().slice(0, 10);
  }

  function toDatetimeLocalValue(dateObj) {
    const d = new Date(dateObj);
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60000);
    return local.toISOString().slice(0, 16);
  }

  function formatDateTimeShort(iso) {
    const d = new Date(iso);
    return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function formatDateShort(dateStr) {
    if (!dateStr) return "";
    const parts = dateStr.split("-");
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

  function formatHours(hours) {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function calcEst1RM(weight, reps) {
    const w = Number(weight) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return w;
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

  // ============================================================
  // AUTH & PIN KEYPAD
  // ============================================================
  function renderPinDots() {
    const dots = document.querySelectorAll("#pin-dots .dot");
    dots.forEach((dot, idx) => {
      dot.classList.toggle("filled", idx < state.pinInput.length);
    });
    $("btn-login").disabled = state.pinInput.length < 4;
  }

  function handlePinKey(key) {
    $("login-error").classList.add("hidden");
    if (key === "clear") {
      state.pinInput = "";
    } else if (key === "back") {
      state.pinInput = state.pinInput.slice(0, -1);
    } else if (/^[0-9]$/.test(key) && state.pinInput.length < 6) {
      state.pinInput += key;
    }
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

      if ($("remember-pin").checked) {
        localStorage.setItem(STORAGE_PIN_KEY, pin);
      } else {
        localStorage.removeItem(STORAGE_PIN_KEY);
      }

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
    state.workouts = Array.isArray(data.workouts) ? data.workouts : [];

    $("header-user-name").textContent = state.user.display_name;
    $("demo-pill").classList.toggle("hidden", !state.demoMode);
    $("header-date").textContent = new Date().toLocaleDateString([], {
      weekday: "long",
      month: "short",
      day: "numeric"
    });

    // Set default goal input
    const defHours = Number(state.user.default_fast_hours) || 16;
    $("fast-custom-hours").value = defHours;
    document.querySelectorAll("#fast-presets .chip").forEach((c) => {
      c.classList.toggle("active", Number(c.dataset.hours) === defHours);
    });

    renderFastingTab();
    renderBodyTab();
    renderWorkoutsTab();
    renderSummaryTab();
  }

  function logout() {
    clearInterval(state.timerInterval);
    state.activePin = null;
    state.user = null;
    state.pinInput = "";
    localStorage.removeItem(STORAGE_PIN_KEY);
    renderPinDots();
    $("app-shell").classList.add("hidden");
    $("auth-screen").classList.remove("hidden");
  }

  // ============================================================
  // TAB 1: FASTING TIMER & HISTORY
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
    const offset = RING_CIRCUMFERENCE * (1 - pct / 100);

    ring.style.strokeDashoffset = offset;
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

    // KPIs
    const completed = state.fasts;
    const durations = completed.map((f) => (new Date(f.end_time) - new Date(f.start_time)) / 3600000);
    const avg = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
    const longest = durations.length ? Math.max(...durations) : 0;

    // Streak: consecutive recent fasts that hit target_hours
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

    // Recent Fasts List
    const list = $("fast-history-list");
    if (!completed.length) {
      list.innerHTML = `<div class="empty-state">No completed fasts yet. Hit <strong>Start Fast</strong> above to begin.</div>`;
      return;
    }

    list.innerHTML = completed
      .slice(0, 20)
      .map((f) => {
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
      })
      .join("");
  }

  // ============================================================
  // TAB 2: WEIGHT & MEASUREMENTS + CHART
  // ============================================================
  function renderBodyTab() {
    const ms = state.measurements;

    // KPIs
    const weights = ms.filter((m) => m.weight_lbs !== null && m.weight_lbs !== undefined);
    const waists = ms.filter((m) => m.waist_in !== null && m.waist_in !== undefined);
    const bfs = ms.filter((m) => m.body_fat_pct !== null && m.body_fat_pct !== undefined);

    if (weights.length) {
      const latestW = Number(weights[0].weight_lbs);
      const firstW = Number(weights[weights.length - 1].weight_lbs);
      const diff = latestW - firstW;
      $("kpi-weight").textContent = `${latestW.toFixed(1)} lbs`;
      $("kpi-weight-change").textContent =
        weights.length > 1 ? `${diff > 0 ? "+" : ""}${diff.toFixed(1)} lbs` : "--";
      $("kpi-weight-change").style.color = diff < 0 ? "#10b981" : diff > 0 ? "#f59e0b" : "inherit";
    } else {
      $("kpi-weight").textContent = "--";
      $("kpi-weight-change").textContent = "--";
      $("kpi-weight-change").style.color = "inherit";
    }

    $("kpi-waist").textContent = waists.length ? `${Number(waists[0].waist_in).toFixed(1)}"` : "--";
    $("kpi-bf").textContent = bfs.length ? `${Number(bfs[0].body_fat_pct).toFixed(1)}%` : "--";

    renderBodyChart();

    // History List
    const list = $("measurement-history-list");
    if (!ms.length) {
      list.innerHTML = `<div class="empty-state">No measurements logged yet.</div>`;
      return;
    }

    list.innerHTML = ms
      .slice(0, 30)
      .map((m) => {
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
      })
      .join("");
  }

  function renderBodyChart() {
    const metric = state.selectedMetric;
    const meta = METRIC_META[metric];
    const cutoff = state.selectedDays > 0 ? Date.now() - state.selectedDays * 86400000 : 0;

    const points = state.measurements
      .filter((m) => m[metric] !== null && m[metric] !== undefined)
      .filter((m) => (cutoff ? new Date(m.log_date + "T12:00:00").getTime() >= cutoff : true))
      .slice()
      .reverse();

    const emptyEl = $("body-chart-empty");
    if (state.bodyChart) {
      state.bodyChart.destroy();
      state.bodyChart = null;
    }

    if (!points.length) {
      emptyEl.classList.remove("hidden");
      return;
    }
    emptyEl.classList.add("hidden");

    const ctx = $("body-chart").getContext("2d");
    state.bodyChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: points.map((p) => formatDateShort(p.log_date).replace(/, \d{4}$/, "")),
        datasets: [
          {
            label: `${meta.label} (${meta.unit})`,
            data: points.map((p) => Number(p[metric])),
            borderColor: meta.color,
            backgroundColor: meta.color + "26",
            borderWidth: 2.5,
            pointRadius: 4,
            pointBackgroundColor: meta.color,
            fill: true,
            tension: 0.25
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) => `${c.parsed.y} ${meta.unit}`
            }
          }
        },
        scales: {
          x: {
            ticks: { color: "#94a3b8", maxTicksLimit: 6 },
            grid: { color: "rgba(148,163,184,0.08)" }
          },
          y: {
            ticks: { color: "#94a3b8" },
            grid: { color: "rgba(148,163,184,0.12)" }
          }
        }
      }
    });
  }

  // ============================================================
  // TAB 3: WORKOUT LOGGER, PRs & PROGRESSION CHART
  // ============================================================
  function getUniqueExercises() {
    const map = new Map();
    for (const w of state.workouts) {
      const key = w.exercise.trim().toLowerCase();
      if (!map.has(key)) map.set(key, w.exercise.trim());
    }
    return Array.from(map.values());
  }

  function updateExerciseHint() {
    const inputVal = $("w-exercise").value.trim().toLowerCase();
    const banner = $("exercise-last-banner");
    if (!inputVal) {
      banner.classList.add("hidden");
      state.lastExerciseMatch = null;
      return;
    }

    const matches = state.workouts.filter((w) => w.exercise.trim().toLowerCase() === inputVal);
    if (!matches.length) {
      banner.classList.add("hidden");
      state.lastExerciseMatch = null;
      return;
    }

    const last = matches[0];
    state.lastExerciseMatch = last;

    let bestWeight = 0;
    let best1RM = 0;
    for (const m of matches) {
      const wt = Number(m.weight_lbs) || 0;
      if (wt > bestWeight) bestWeight = wt;
      const e1rm = calcEst1RM(wt, m.reps);
      if (e1rm > best1RM) best1RM = e1rm;
    }

    $("hint-last-text").textContent = `Last: ${last.sets}×${last.reps} @ ${last.weight_lbs} lbs (${formatDateShort(last.workout_date).replace(/, \d{4}$/, "")})`;
    $("hint-pr-text").textContent = `PR: ${bestWeight} lbs · Est 1RM: ${best1RM} lbs`;
    banner.classList.remove("hidden");
  }

  function renderWorkoutsTab() {
    // Populate autocomplete datalist
    const loggedExercises = getUniqueExercises();
    const allSuggestions = Array.from(new Set([...loggedExercises, ...COMMON_EXERCISES]));
    $("exercise-suggestions").innerHTML = allSuggestions
      .map((ex) => `<option value="${escapeHtml(ex)}"></option>`)
      .join("");

    updateExerciseHint();

    // Populate Strength Chart selector
    const sel = $("workout-chart-select");
    const prevSelected = sel.value;
    if (!loggedExercises.length) {
      sel.innerHTML = `<option value="">No exercises yet</option>`;
    } else {
      sel.innerHTML = loggedExercises
        .map((ex) => `<option value="${escapeHtml(ex)}">${escapeHtml(ex)}</option>`)
        .join("");
      if (loggedExercises.includes(prevSelected)) sel.value = prevSelected;
    }
    renderWorkoutChart();

    // PR Board
    const prBoard = $("pr-board");
    if (!loggedExercises.length) {
      prBoard.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Log your lifts to automatically build your Personal Records board.</div>`;
    } else {
      const prs = loggedExercises.map((ex) => {
        const rows = state.workouts.filter((w) => w.exercise.trim().toLowerCase() === ex.toLowerCase());
        let maxWeight = 0;
        let max1RM = 0;
        let maxRepsAtBest = 0;
        for (const r of rows) {
          const wt = Number(r.weight_lbs) || 0;
          const e1 = calcEst1RM(wt, r.reps);
          if (wt > maxWeight || (wt === maxWeight && r.reps > maxRepsAtBest)) {
            maxWeight = wt;
            maxRepsAtBest = r.reps;
          }
          if (e1 > max1RM) max1RM = e1;
        }
        return { ex, maxWeight, maxRepsAtBest, max1RM, sessions: rows.length };
      });

      prBoard.innerHTML = prs
        .slice(0, 8)
        .map(
          (p) => `
          <div class="pr-card">
            <div class="pr-name">${escapeHtml(p.ex)}</div>
            <div class="pr-main">${p.maxWeight} lbs <span class="small muted">×${p.maxRepsAtBest}</span></div>
            <div class="pr-sub">Est 1RM: ${p.max1RM} lbs · ${p.sessions} log${p.sessions === 1 ? "" : "s"}</div>
          </div>`
        )
        .join("");
    }

    // Grouped Workout History
    const list = $("workout-history-list");
    if (!state.workouts.length) {
      list.innerHTML = `<div class="empty-state">No workouts logged yet.</div>`;
      return;
    }

    let html = "";
    let lastDate = "";
    for (const w of state.workouts.slice(0, 50)) {
      if (w.workout_date !== lastDate) {
        lastDate = w.workout_date;
        html += `<div class="date-divider">${formatDateShort(lastDate)}</div>`;
      }
      const vol = Math.round(Number(w.sets) * Number(w.reps) * Number(w.weight_lbs));
      const e1rm = calcEst1RM(w.weight_lbs, w.reps);
      html += `
        <div class="list-item">
          <div>
            <div class="item-title">
              <span>${escapeHtml(w.exercise)}</span>
              <span class="pill pill-blue">${w.sets}×${w.reps} @ ${w.weight_lbs} lbs</span>
            </div>
            <div class="item-sub">Vol: ${vol.toLocaleString()} lbs${e1rm ? ` · Est 1RM: ${e1rm} lbs` : ""}</div>
            ${w.notes ? `<div class="item-sub">${escapeHtml(w.notes)}</div>` : ""}
          </div>
          <button class="del-btn" type="button" data-del-workout="${w.id}" title="Delete entry">✕</button>
        </div>`;
    }
    list.innerHTML = html;
  }

  function renderWorkoutChart() {
    const exName = $("workout-chart-select").value;
    const emptyEl = $("workout-chart-empty");

    if (state.workoutChart) {
      state.workoutChart.destroy();
      state.workoutChart = null;
    }

    if (!exName) {
      emptyEl.classList.remove("hidden");
      return;
    }

    const rows = state.workouts
      .filter((w) => w.exercise.trim().toLowerCase() === exName.toLowerCase())
      .slice()
      .reverse();

    if (!rows.length) {
      emptyEl.classList.remove("hidden");
      return;
    }
    emptyEl.classList.add("hidden");

    const ctx = $("workout-chart").getContext("2d");
    state.workoutChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: rows.map((r) => formatDateShort(r.workout_date).replace(/, \d{4}$/, "")),
        datasets: [
          {
            label: "Weight (lbs)",
            data: rows.map((r) => Number(r.weight_lbs)),
            borderColor: "#38bdf8",
            backgroundColor: "rgba(56, 189, 248, 0.14)",
            borderWidth: 2.5,
            pointRadius: 4,
            tension: 0.2,
            fill: true
          },
          {
            label: "Est 1RM (lbs)",
            data: rows.map((r) => calcEst1RM(r.weight_lbs, r.reps)),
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
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: "#cbd5e1", boxWidth: 12, font: { size: 11 } }
          }
        },
        scales: {
          x: {
            ticks: { color: "#94a3b8", maxTicksLimit: 6 },
            grid: { color: "rgba(148,163,184,0.08)" }
          },
          y: {
            ticks: { color: "#94a3b8" },
            grid: { color: "rgba(148,163,184,0.12)" }
          }
        }
      }
    });
  }

  // ============================================================
  // TAB 4: SUMMARY & CSV EXPORT
  // ============================================================
  function renderSummaryTab() {
    const workoutDays = new Set(state.workouts.map((w) => w.workout_date)).size;
    const totalVol = state.workouts.reduce(
      (sum, w) => sum + Number(w.sets) * Number(w.reps) * Number(w.weight_lbs),
      0
    );
    const totalFastHours = state.fasts.reduce(
      (sum, f) => sum + (new Date(f.end_time) - new Date(f.start_time)) / 3600000,
      0
    );

    $("sum-workout-days").textContent = `${workoutDays}`;
    $("sum-volume").textContent = `${Math.round(totalVol).toLocaleString()} lbs`;
    $("sum-fast-hours").textContent = `${Math.round(totalFastHours)}h`;
    $("sum-checkins").textContent = `${state.measurements.length}`;
  }

  function exportUserCSV() {
    const lines = [["Type", "Date", "Metric / Exercise", "Value 1", "Value 2", "Value 3", "Notes"]];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

    state.fasts.forEach((f) => {
      const hrs = ((new Date(f.end_time) - new Date(f.start_time)) / 3600000).toFixed(2);
      lines.push(["Fast", f.start_time.slice(0, 10), `Goal ${f.target_hours}h`, `${hrs} hrs`, f.start_time, f.end_time, f.notes || ""]);
    });

    state.measurements.forEach((m) => {
      lines.push([
        "Measurement",
        m.log_date,
        "Body Check-In",
        m.weight_lbs != null ? `${m.weight_lbs} lbs` : "",
        m.waist_in != null ? `Waist ${m.waist_in}"` : "",
        m.body_fat_pct != null ? `${m.body_fat_pct}% BF` : "",
        m.notes || ""
      ]);
    });

    state.workouts.forEach((w) => {
      lines.push(["Workout", w.workout_date, w.exercise, `${w.sets} sets`, `${w.reps} reps`, `${w.weight_lbs} lbs`, w.notes || ""]);
    });

    const csv = lines.map((row) => row.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(state.user?.display_name || "fitness").toLowerCase().replace(/\s+/g, "-")}-history.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV downloaded!");
  }

  // ============================================================
  // EVENT WIRING
  // ============================================================
  function bindEvents() {
    if (CFG.APP_NAME) {
      $("auth-app-title").textContent = CFG.APP_NAME;
      document.title = CFG.APP_NAME;
    }

    if (state.demoMode) {
      $("setup-banner").classList.remove("hidden");
    }

    $("btn-demo-fill").addEventListener("click", () => {
      state.pinInput = "1234";
      renderPinDots();
      loginWithPin("1234");
    });

    // Auth mode switcher
    document.querySelectorAll("#auth-mode-tabs .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#auth-mode-tabs .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const mode = btn.dataset.authMode;
        $("login-view").classList.toggle("hidden", mode !== "login");
        $("register-form").classList.toggle("hidden", mode !== "register");
      });
    });

    // PIN Keypad clicks
    $("pin-keypad").addEventListener("click", (e) => {
      const btn = e.target.closest(".key");
      if (!btn) return;
      handlePinKey(btn.dataset.key);
    });

    // Physical keyboard PIN entry
    window.addEventListener("keydown", (e) => {
      if ($("auth-screen").classList.contains("hidden")) return;
      if ($("login-view").classList.contains("hidden")) return;
      if (/^[0-9]$/.test(e.key)) handlePinKey(e.key);
      else if (e.key === "Backspace") handlePinKey("back");
      else if (e.key === "Enter" && state.pinInput.length >= 4) loginWithPin(state.pinInput);
    });

    $("btn-login").addEventListener("click", () => {
      if (state.pinInput.length >= 4) loginWithPin(state.pinInput);
    });

    // Register form
    $("register-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = $("register-error");
      errEl.classList.add("hidden");

      const name = $("reg-name").value.trim();
      const pin = $("reg-pin").value.trim();
      const confirmPin = $("reg-pin-confirm").value.trim();
      const fastHours = Number($("reg-fast-hours").value) || 16;

      if (!/^[0-9]{4,6}$/.test(pin)) {
        errEl.textContent = "PIN must be 4 to 6 digits (numbers only).";
        errEl.classList.remove("hidden");
        return;
      }
      if (pin !== confirmPin) {
        errEl.textContent = "PINs do not match.";
        errEl.classList.remove("hidden");
        return;
      }

      const btn = $("btn-register");
      btn.disabled = true;
      btn.textContent = "Creating...";
      try {
        await apiCall("register_user", {
          p_display_name: name,
          p_pin: pin,
          p_default_fast_hours: fastHours
        });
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

    // Top bar actions
    $("btn-refresh").addEventListener("click", () => refreshDashboard(true));
    $("btn-logout").addEventListener("click", logout);
    $("btn-switch-user").addEventListener("click", logout);
    $("btn-export-csv").addEventListener("click", exportUserCSV);

    // Bottom tab nav
    document.querySelectorAll(".bottom-nav .nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll(".bottom-nav .nav-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        $(`tab-${tab}`).classList.add("active");
        if (tab === "body") renderBodyChart();
        if (tab === "workouts") renderWorkoutChart();
      });
    });

    // Fasting presets
    $("fast-presets").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      document.querySelectorAll("#fast-presets .chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      $("fast-custom-hours").value = chip.dataset.hours;
      updateFastTick();
    });

    $("fast-custom-hours").addEventListener("input", updateFastTick);

    // Start fast
    $("btn-start-fast").addEventListener("click", async () => {
      const targetHours = Number($("fast-custom-hours").value) || 16;
      const customStart = $("fast-start-input").value;
      const startIso = customStart ? new Date(customStart).toISOString() : new Date().toISOString();

      try {
        await apiCall("start_fast", {
          p_pin: state.activePin,
          p_target_hours: targetHours,
          p_start_time: startIso
        });
        showToast("Fast started!");
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Edit active fast drawer
    $("btn-edit-fast").addEventListener("click", () => {
      if (!state.activeFast) return;
      $("edit-fast-hours").value = state.activeFast.target_hours;
      $("edit-fast-start").value = toDatetimeLocalValue(state.activeFast.start_time);
      $("fast-edit-drawer").classList.toggle("hidden");
    });

    $("btn-cancel-fast-edit").addEventListener("click", () => {
      $("fast-edit-drawer").classList.add("hidden");
    });

    $("btn-save-fast-edit").addEventListener("click", async () => {
      if (!state.activeFast) return;
      const newHours = Number($("edit-fast-hours").value) || 16;
      const newStartVal = $("edit-fast-start").value;
      if (!newStartVal) return showToast("Pick a valid start time.", true);
      try {
        await apiCall("update_active_fast", {
          p_pin: state.activePin,
          p_fast_id: state.activeFast.id,
          p_start_time: new Date(newStartVal).toISOString(),
          p_target_hours: newHours
        });
        $("fast-edit-drawer").classList.add("hidden");
        showToast("Fast updated!");
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // End fast
    $("btn-end-fast").addEventListener("click", async () => {
      if (!state.activeFast) return;
      if (!confirm("End your current fast now?")) return;
      try {
        await apiCall("end_fast", {
          p_pin: state.activePin,
          p_fast_id: state.activeFast.id,
          p_end_time: new Date().toISOString(),
          p_notes: null
        });
        showToast("Fast saved to history!");
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Delete fast
    $("fast-history-list").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-del-fast]");
      if (!btn) return;
      if (!confirm("Delete this fast record?")) return;
      try {
        await apiCall("delete_fast", { p_pin: state.activePin, p_fast_id: btn.dataset.delFast });
        showToast("Fast deleted");
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Body metric & range selectors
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

    // Log measurement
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

      if (
        payload.p_weight_lbs === null &&
        payload.p_waist_in === null &&
        payload.p_chest_in === null &&
        payload.p_arms_in === null &&
        payload.p_hips_in === null &&
        payload.p_body_fat_pct === null
      ) {
        return showToast("Enter at least one measurement.", true);
      }

      try {
        await apiCall("log_measurement", payload);
        $("measurement-form").reset();
        $("m-date").value = todayLocalISO();
        showToast("Check-in saved!");
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Delete measurement
    $("measurement-history-list").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-del-meas]");
      if (!btn) return;
      if (!confirm("Delete this check-in?")) return;
      try {
        await apiCall("delete_measurement", { p_pin: state.activePin, p_id: btn.dataset.delMeas });
        showToast("Check-in deleted");
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Workout exercise input & copy last
    $("w-exercise").addEventListener("input", updateExerciseHint);
    $("btn-copy-last").addEventListener("click", () => {
      if (!state.lastExerciseMatch) return;
      $("w-sets").value = state.lastExerciseMatch.sets;
      $("w-reps").value = state.lastExerciseMatch.reps;
      $("w-weight").value = state.lastExerciseMatch.weight_lbs;
      showToast("Copied last session!");
    });

    $("workout-chart-select").addEventListener("change", renderWorkoutChart);

    // Log workout
    $("workout-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const exercise = $("w-exercise").value.trim();
      const sets = parseInt($("w-sets").value, 10);
      const reps = parseInt($("w-reps").value, 10);
      const weight = Number($("w-weight").value);
      const notes = $("w-notes").value.trim() || null;

      try {
        await apiCall("log_workout", {
          p_pin: state.activePin,
          p_workout_date: $("w-date").value || todayLocalISO(),
          p_exercise: exercise,
          p_sets: sets,
          p_reps: reps,
          p_weight_lbs: weight,
          p_notes: notes
        });
        $("w-notes").value = "";
        showToast(`Logged ${exercise}!`);
        await refreshDashboard();
        $("workout-chart-select").value = exercise;
        renderWorkoutChart();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Delete workout
    $("workout-history-list").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-del-workout]");
      if (!btn) return;
      if (!confirm("Delete this workout entry?")) return;
      try {
        await apiCall("delete_workout", { p_pin: state.activePin, p_id: btn.dataset.delWorkout });
        showToast("Workout entry deleted");
        await refreshDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Set default dates
    $("m-date").value = todayLocalISO();
    $("w-date").value = todayLocalISO();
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
