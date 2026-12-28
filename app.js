const STORAGE_KEY = "battle_bgm_room_v1";

const VARIANTS = [
  { id: "full", label: "フル版" },
  { id: "flute", label: "フルート" },
  { id: "viola", label: "ヴィオラ" },
  { id: "violin", label: "バイオリン" },
  { id: "piano", label: "ピアノ" },
  { id: "xylophone", label: "シロフォン" },
  { id: "piccolo", label: "ピッコロ" },
];

const CATALOG = [
  {
    id: "battle1",
    trackKey: "battle1",
    order: 1,
    badge: "BATTLE 1",
    title: "ロボット vs. 自然",
    subtitle: "アップテンポで互いが主張し合う王道バトル（名作RPGサンプラー風）",
    bpm: 168,
    musicalKey: "D minor",
    durationFull: "0:53",
    durationLoop: "0:46",
    sections: ["INTRO", "A: ロボ優勢", "B: 自然反撃", "C: 掛け合い", "D: 総力戦"],
    defaultLead: "flute",
  },
  {
    id: "battle2",
    trackKey: "battle2",
    order: 2,
    badge: "BATTLE 2",
    title: "巨鋼兵器 vs. 大地の咆哮",
    subtitle: "4m級兵器ロボットの重厚な圧と、自然の押し返す力強さがぶつかり合う",
    bpm: 150,
    musicalKey: "C minor",
    durationFull: "0:59",
    durationLoop: "0:51",
    sections: ["INTRO", "A: 巨鋼", "B: 反撃", "C: 激突", "D: 総力戦"],
    defaultLead: "flute",
  },
  {
    id: "battle3",
    trackKey: "battle3",
    order: 3,
    badge: "BATTLE 3",
    title: "幹部のスカ・パレード vs. 自然の抗戦",
    subtitle: "トランペット主役のにぎやかなスカパラ調。自然側がちょっと圧倒される展開",
    bpm: 175,
    musicalKey: "G minor",
    durationFull: "0:51",
    durationLoop: "0:44",
    sections: ["INTRO", "A: 幹部", "B: 抗戦", "C: 圧迫", "D: 大混戦"],
    defaultLead: "flute",
  },
  {
    id: "battle4",
    trackKey: "battle4",
    order: 4,
    badge: "BATTLE 4",
    title: "反逆の自然進軍 vs. ロボット迎撃網",
    subtitle: "自然側が先手で切り込む勇ましく強気な攻め。ロボットも負けじと迎撃する総力戦",
    bpm: 160,
    musicalKey: "E minor",
    durationFull: "0:56",
    durationLoop: "0:48",
    sections: ["INTRO", "A: 自然猛攻", "B: ロボ迎撃", "C: 攻防激突", "D: 決戦凱歌"],
    defaultLead: "flute",
  },
];

function createEmptyState() {
  return {
    lastTrackId: "battle1",
    lastVariant: "full",
    playbackMode: window.innerWidth < 640 ? "mp3" : "synth",
    loopEnabled: true,
    tracks: {},
  };
}

function loadState() {
  const fallback = createEmptyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    const validTrack = CATALOG.some((c) => c.id === parsed.lastTrackId)
      ? parsed.lastTrackId
      : fallback.lastTrackId;
    const validVariant = VARIANTS.some((v) => v.id === parsed.lastVariant)
      ? parsed.lastVariant
      : fallback.lastVariant;
    const validMode = parsed.playbackMode === "mp3" || parsed.playbackMode === "synth"
      ? parsed.playbackMode
      : fallback.playbackMode;
    const validLoop = typeof parsed.loopEnabled === "boolean"
      ? parsed.loopEnabled
      : fallback.loopEnabled;
    const tracks = parsed.tracks && typeof parsed.tracks === "object" ? parsed.tracks : {};
    return {
      lastTrackId: validTrack,
      lastVariant: validVariant,
      playbackMode: validMode,
      loopEnabled: validLoop,
      tracks,
    };
  } catch (_) {
    return fallback;
  }
}

function saveState(nextState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    return true;
  } catch (_) {
    return false;
  }
}

const el = (id) => document.getElementById(id);

const trackGrid = el("trackGrid");
const activeBadge = el("activeBadge");
const activeMeta = el("activeMeta");
const activePlayCount = el("activePlayCount");
const activeTitle = el("activeTitle");
const activeSubtitle = el("activeSubtitle");
const favBtn = el("favBtn");
const modeMp3Btn = el("modeMp3Btn");
const modeSynthBtn = el("modeSynthBtn");
const mp3Panel = el("mp3Panel");
const synthPanel = el("synthPanel");
const variantGrid = el("variantGrid");
const audioNowLabel = el("audioNowLabel");
const mp3LoopBtn = el("mp3LoopBtn");
const mp3DownloadLink = el("mp3DownloadLink");
const audioEl = el("audioEl");
const audioStatus = el("audioStatus");
const synthLoading = el("synthLoading");
const synthFrame = el("synthFrame");
const sectionPills = el("sectionPills");
const memoInput = el("memoInput");
const memoCount = el("memoCount");
const memoStatus = el("memoStatus");
const saveMemoBtn = el("saveMemoBtn");

const state = loadState();
let activeTrackId = state.lastTrackId;
let activeVariant = state.lastVariant;
let playbackMode = state.playbackMode;
let loopEnabled = state.loopEnabled;
let currentAudioKey = null;
let currentAudioPlayLoggedKey = null;

function getCatalogItem(id) {
  return CATALOG.find((c) => c.id === id) || CATALOG[0];
}

function getStoredTrack(id) {
  const entry = state.tracks[id];
  if (!entry || typeof entry !== "object") {
    return { favorite: false, memo: "", playCount: 0, defaultLead: getCatalogItem(id).defaultLead };
  }
  return {
    favorite: Boolean(entry.favorite),
    memo: typeof entry.memo === "string" ? entry.memo.slice(0, 1000) : "",
    playCount: Number.isFinite(entry.playCount) && entry.playCount >= 0 ? Math.floor(entry.playCount) : 0,
    defaultLead: VARIANTS.some((v) => v.id === entry.defaultLead && v.id !== "full")
      ? entry.defaultLead
      : getCatalogItem(id).defaultLead,
  };
}

function updateStoredTrack(id, patch) {
  const cur = getStoredTrack(id);
  state.tracks[id] = { ...cur, ...patch };
  return saveState(state);
}

function getTrackData(id) {
  return { ...getCatalogItem(id), ...getStoredTrack(id) };
}

function renderTrackCards() {
  trackGrid.innerHTML = "";
  for (const item of CATALOG) {
    const t = getTrackData(item.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `track-card${item.id === activeTrackId ? " active" : ""}`;
    btn.dataset.trackId = item.id;

    const top = document.createElement("div");
    top.className = "track-card-top";
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = item.badge;
    const favMark = document.createElement("span");
    favMark.className = "fav-mark";
    favMark.setAttribute("aria-hidden", "true");
    favMark.textContent = t.favorite ? "★" : "";
    top.append(badge, favMark);

    const title = document.createElement("div");
    title.className = "track-card-title";
    title.textContent = item.title;

    const meta = document.createElement("div");
    meta.className = "track-card-meta mono";
    meta.textContent = `${item.bpm} BPM · ${item.musicalKey} · 再生 ${t.playCount}回`;

    const sub = document.createElement("div");
    sub.className = "track-card-sub";
    sub.textContent = item.subtitle;

    btn.append(top, title, meta, sub);
    btn.addEventListener("click", () => selectTrack(item.id));
    trackGrid.appendChild(btn);
  }
}

function renderVariants() {
  variantGrid.innerHTML = "";
  for (const v of VARIANTS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `variant-btn${v.id === activeVariant ? " active" : ""}`;
    btn.dataset.variant = v.id;
    btn.textContent = v.label;
    btn.addEventListener("click", () => selectVariant(v.id));
    variantGrid.appendChild(btn);
  }
}

function renderActiveHeader() {
  const t = getTrackData(activeTrackId);
  activeBadge.textContent = t.badge;
  activeMeta.textContent = `${t.bpm} BPM · ${t.musicalKey} · Full ${t.durationFull} / Loop ${t.durationLoop}`;
  activePlayCount.textContent = `再生 ${t.playCount}回`;
  activeTitle.textContent = t.title;
  activeSubtitle.textContent = t.subtitle;
  favBtn.textContent = t.favorite ? "★" : "☆";
  favBtn.classList.toggle("is-fav", t.favorite);

  sectionPills.innerHTML = "";
  for (const s of t.sections) {
    const span = document.createElement("span");
    span.className = "pill";
    span.textContent = s;
    sectionPills.appendChild(span);
  }

  if (document.activeElement !== memoInput) {
    memoInput.value = t.memo;
  }
  memoCount.textContent = `${memoInput.value.length}/1000`;
}

function renderModeUi() {
  const isMp3 = playbackMode === "mp3";
  modeMp3Btn.classList.toggle("active", isMp3);
  modeMp3Btn.setAttribute("aria-selected", String(isMp3));
  modeSynthBtn.classList.toggle("active", !isMp3);
  modeSynthBtn.setAttribute("aria-selected", String(!isMp3));
  mp3Panel.classList.toggle("hidden", !isMp3);
  synthPanel.classList.toggle("hidden", isMp3);
  mp3LoopBtn.textContent = loopEnabled ? "ループ ON" : "ループ OFF";
  mp3LoopBtn.classList.toggle("chip-active", loopEnabled);
  audioEl.loop = loopEnabled;
}

function updateMediaSession(track, variantLabel) {
  if (!("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `${track.badge}: ${track.title} (${variantLabel})`,
      artist: "Battle BGM Sound Room",
      album: `${track.bpm} BPM · ${track.musicalKey}`,
    });
  } catch (_) {}
}

function loadMp3Audio(autoPlay = false) {
  const track = getCatalogItem(activeTrackId);
  const vMeta = VARIANTS.find((v) => v.id === activeVariant) || VARIANTS[0];
  const key = `${activeTrackId}/${activeVariant}`;
  const audioUrl = `./audio/${activeTrackId}/${activeVariant}.mp3`;

  audioNowLabel.textContent = `${track.badge}: ${vMeta.label}`;
  currentAudioKey = key;
  currentAudioPlayLoggedKey = null;
  audioEl.src = audioUrl;
  audioEl.loop = loopEnabled;
  mp3DownloadLink.href = audioUrl;
  mp3DownloadLink.download = `${activeTrackId}_${activeVariant}.mp3`;
  audioStatus.textContent = activeVariant === "full"
    ? `フル版 (${track.durationFull})`
    : `シームレスループ版 (${track.durationLoop})`;
  updateMediaSession(track, vMeta.label);

  if (autoPlay) {
    audioEl.play().catch(() => {});
  }
}

function loadSynthPlayer() {
  audioEl.pause();
  const nextSrc = `./players/${activeTrackId}.html`;
  if (synthFrame.getAttribute("src") === nextSrc) {
    synthLoading.classList.add("hidden");
    synthFrame.classList.remove("hidden");
    return;
  }
  synthLoading.classList.remove("hidden");
  synthFrame.classList.add("hidden");
  synthFrame.src = nextSrc;
}

synthFrame.addEventListener("load", () => {
  if (playbackMode !== "synth") return;
  if (synthFrame.getAttribute("src") === "about:blank") return;
  synthLoading.classList.add("hidden");
  synthFrame.classList.remove("hidden");
});

function selectTrack(trackId) {
  if (trackId === activeTrackId) return;
  activeTrackId = trackId;
  state.lastTrackId = trackId;
  saveState(state);
  memoStatus.textContent = "";
  renderTrackCards();
  renderActiveHeader();
  if (playbackMode === "mp3") {
    loadMp3Audio(false);
  } else {
    loadSynthPlayer();
  }
}

function selectVariant(variantId) {
  activeVariant = variantId;
  state.lastVariant = variantId;
  if (variantId !== "full") {
    updateStoredTrack(activeTrackId, { defaultLead: variantId });
  } else {
    saveState(state);
  }
  renderVariants();
  loadMp3Audio(true);
}

function switchMode(nextMode) {
  if (playbackMode === nextMode) return;
  playbackMode = nextMode;
  state.playbackMode = nextMode;
  saveState(state);
  renderModeUi();
  if (nextMode === "mp3") {
    synthFrame.src = "about:blank";
    loadMp3Audio(false);
  } else {
    audioEl.pause();
    loadSynthPlayer();
  }
}

favBtn.addEventListener("click", () => {
  const cur = getStoredTrack(activeTrackId);
  updateStoredTrack(activeTrackId, { favorite: !cur.favorite });
  renderTrackCards();
  renderActiveHeader();
});

modeMp3Btn.addEventListener("click", () => switchMode("mp3"));
modeSynthBtn.addEventListener("click", () => switchMode("synth"));

mp3LoopBtn.addEventListener("click", () => {
  loopEnabled = !loopEnabled;
  state.loopEnabled = loopEnabled;
  saveState(state);
  renderModeUi();
});

audioEl.addEventListener("play", () => {
  if (!currentAudioKey || currentAudioPlayLoggedKey === currentAudioKey) return;
  currentAudioPlayLoggedKey = currentAudioKey;
  const cur = getStoredTrack(activeTrackId);
  updateStoredTrack(activeTrackId, { playCount: cur.playCount + 1 });
  renderTrackCards();
  renderActiveHeader();
});

memoInput.addEventListener("input", () => {
  memoCount.textContent = `${memoInput.value.length}/1000`;
  memoStatus.textContent = "";
});

saveMemoBtn.addEventListener("click", () => {
  const text = memoInput.value.slice(0, 1000);
  const ok = updateStoredTrack(activeTrackId, { memo: text });
  memoStatus.textContent = ok ? "保存しました" : "保存失敗";
});

// Initial render
renderTrackCards();
renderVariants();
renderActiveHeader();
renderModeUi();
if (playbackMode === "mp3") {
  loadMp3Audio(false);
} else {
  loadSynthPlayer();
}
