// Focus timer (version 2): Pomodoro technique, 25 minutes work / 5 minutes break.
// The end time is stored (not the remaining seconds), so the timer keeps running
// correctly when the tab is closed and a new tab is opened.
// Storage: "timer" = {mode, endsAt} while running, "pomodoros" = {date, count}.
const TIMER_MODES = { work: 25 * 60 * 1000, break: 5 * 60 * 1000 };
let timerState = null;

async function initTimer() {
  timerState = await store.get("timer", null);
  $("timer-start").addEventListener("click", () => startTimer("work"));
  $("timer-stop").addEventListener("click", stopTimer);
  await renderPomodoros();
  updateTimer();
  setInterval(updateTimer, 1000);
}

async function startTimer(mode) {
  timerState = { mode, endsAt: Date.now() + TIMER_MODES[mode] };
  await store.set("timer", timerState);
  updateTimer();
}

async function stopTimer() {
  timerState = null;
  await store.set("timer", null);
  updateTimer();
}

async function updateTimer() {
  const running = timerState && timerState.endsAt;
  $("timer-start").hidden = !!running;
  $("timer-stop").hidden = !running;
  if (!running) { $("timer-display").textContent = "25:00"; $("timer-label").textContent = "Focus timer"; return; }

  const left = timerState.endsAt - Date.now();
  if (left <= 0) {
    const finished = timerState.mode;
    if (finished === "work") await addPomodoro();
    // after work comes a break; after a break the timer stops
    if (finished === "work") await startTimer("break"); else await stopTimer();
    document.title = finished === "work" ? "Break time!" : "New Tab";
    return;
  }
  const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
  $("timer-display").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  $("timer-label").textContent = timerState.mode === "work" ? "Focus" : "Break";
}

async function addPomodoro() {
  const p = await store.get("pomodoros", null);
  const count = p && p.date === todayKey() ? p.count + 1 : 1;
  await store.set("pomodoros", { date: todayKey(), count });
  await renderPomodoros();
}

async function renderPomodoros() {
  const p = await store.get("pomodoros", null);
  const n = p && p.date === todayKey() ? p.count : 0;
  $("timer-count").textContent = n ? `${"🍅".repeat(Math.min(n, 8))} ${n} today` : "";
}
