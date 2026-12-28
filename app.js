/**
 * Sound Room メイン制御スクリプト
 *
 * ・作品カテゴリタブ（Battle BGM / モモリの森）で楽曲一覧を切り替える
 * ・既存の localStorage キー（battle_bgm_room_v1）と後方互換を維持する
 * ・Battle BGM は従来の MP3 / リアルタイム演奏・7バリエーション切替をそのまま維持
 * ・モモリの森はフル版MP3の再生・ループ・保存・お気に入り・再生回数・メモに対応
 */

import { BATTLE_VARIANTS, CATALOG, CATEGORIES } from "./catalog.js";

const STORAGE_KEY = "battle_bgm_room_v1";

/** カテゴリIDで絞り込んだ楽曲リストを返す */
function getTracksByCategory(categoryId) {
  return CATALOG.filter((item) => item.category === categoryId);
}

/** カテゴリ定義を取得する */
function getCategoryItem(categoryId) {
  return CATEGORIES.find((c) => c.id === categoryId) || CATEGORIES[0];
}

/** 初期状態オブジェクトを生成する */
function createEmptyState() {
  return {
    activeCategory: "battle",
    lastTrackId: "battle1",
    lastTrackByCategory: {
      battle: "battle1",
      momori: "momori_village",
    },
    lastVariant: "full",
    playbackMode: window.innerWidth < 640 ? "mp3" : "synth",
    loopEnabled: true,
    tracks: {},
  };
}

/** localStorage から状態を読み込む（既存フォーマットとの後方互換を保証） */
function loadState() {
  const fallback = createEmptyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;

    const validCategory = CATEGORIES.some((c) => c.id === parsed.activeCategory)
      ? parsed.activeCategory
      : fallback.activeCategory;
    const validTrack = CATALOG.some((c) => c.id === parsed.lastTrackId)
      ? parsed.lastTrackId
      : fallback.lastTrackId;

    // カテゴリ別の前回選択トラックIDを復元
    const lastTrackByCategory = { ...fallback.lastTrackByCategory };
    if (parsed.lastTrackByCategory && typeof parsed.lastTrackByCategory === "object") {
      for (const cat of CATEGORIES) {
        const candidate = parsed.lastTrackByCategory[cat.id];
        if (CATALOG.some((c) => c.id === candidate && c.category === cat.id)) {
          lastTrackByCategory[cat.id] = candidate;
        }
      }
    } else if (CATALOG.some((c) => c.id === validTrack && c.category === "battle")) {
      lastTrackByCategory.battle = validTrack;
    }

    const validVariant = BATTLE_VARIANTS.some((v) => v.id === parsed.lastVariant)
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
      activeCategory: validCategory,
      lastTrackId: lastTrackByCategory[validCategory] || validTrack,
      lastTrackByCategory,
      lastVariant: validVariant,
      playbackMode: validMode,
      loopEnabled: validLoop,
      tracks,
    };
  } catch (_) {
    return fallback;
  }
}

/** 状態を localStorage へ保存する */
function saveState(nextState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    return true;
  } catch (_) {
    return false;
  }
}

const el = (id) => document.getElementById(id);

const appEl = el("app");
const brandTitle = el("brandTitle");
const brandSub = el("brandSub");
const categoryTabs = el("categoryTabs");
const trackGrid = el("trackGrid");
const trackListCount = el("trackListCount");
const activeBadge = el("activeBadge");
const activeMeta = el("activeMeta");
const activePlayCount = el("activePlayCount");
const activeTitle = el("activeTitle");
const activeSubtitle = el("activeSubtitle");
const favBtn = el("favBtn");
const modeBar = el("modeBar");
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
let activeCategory = state.activeCategory;
let activeTrackId = state.lastTrackByCategory[activeCategory] || state.lastTrackId;
let activeVariant = state.lastVariant;
let playbackMode = state.playbackMode;
let loopEnabled = state.loopEnabled;
let currentAudioKey = null;
let currentAudioPlayLoggedKey = null;

/** IDから楽曲カタログ項目を取得する */
function getCatalogItem(id) {
  return CATALOG.find((c) => c.id === id) || CATALOG[0];
}

/** ブラウザ保存済みのトラック状態（お気に入り・メモ・再生回数）を取得する */
function getStoredTrack(id) {
  const item = getCatalogItem(id);
  const entry = state.tracks[id];
  if (!entry || typeof entry !== "object") {
    return { favorite: false, memo: "", playCount: 0, defaultLead: item.defaultLead };
  }
  return {
    favorite: Boolean(entry.favorite),
    memo: typeof entry.memo === "string" ? entry.memo.slice(0, 1000) : "",
    playCount: Number.isFinite(entry.playCount) && entry.playCount >= 0 ? Math.floor(entry.playCount) : 0,
    defaultLead: BATTLE_VARIANTS.some((v) => v.id === entry.defaultLead && v.id !== "full")
      ? entry.defaultLead
      : item.defaultLead,
  };
}

/** トラック状態を部分更新して保存する */
function updateStoredTrack(id, patch) {
  const cur = getStoredTrack(id);
  state.tracks[id] = { ...cur, ...patch };
  return saveState(state);
}

/** カタログ情報と保存済み状態を結合して返す */
function getTrackData(id) {
  return { ...getCatalogItem(id), ...getStoredTrack(id) };
}

/** カテゴリタブとヘッダーテーマを描画する */
function renderCategoryTabs() {
  const catMeta = getCategoryItem(activeCategory);
  brandTitle.textContent = catMeta.title;
  brandSub.textContent = catMeta.subtitle;
  // カテゴリに応じてテーマ用クラスを切り替える（モモリの森は緑系アクセント）
  appEl.classList.toggle("theme-momori", activeCategory === "momori");

  categoryTabs.innerHTML = "";
  for (const cat of CATEGORIES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.className = `category-tab${cat.id === activeCategory ? " active" : ""}`;
    btn.dataset.category = cat.id;
    btn.setAttribute("aria-selected", String(cat.id === activeCategory));

    const label = document.createElement("span");
    label.textContent = cat.label;
    const badge = document.createElement("span");
    badge.className = "category-tab-badge";
    badge.textContent = cat.badge;
    btn.append(label, badge);

    btn.addEventListener("click", () => selectCategory(cat.id));
    categoryTabs.appendChild(btn);
  }
}

/** 選択中カテゴリに属する楽曲カード一覧を描画する */
function renderTrackCards() {
  trackGrid.innerHTML = "";
  const items = getTracksByCategory(activeCategory);
  if (trackListCount) {
    trackListCount.textContent = `${items.length}曲`;
  }

  for (const item of items) {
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

/** 音源バリエーションボタン（Battle BGMのみ表示）を描画する */
function renderVariants() {
  const track = getCatalogItem(activeTrackId);
  if (!track.hasVariants) {
    variantGrid.classList.add("hidden");
    return;
  }
  variantGrid.classList.remove("hidden");
  variantGrid.innerHTML = "";
  for (const v of BATTLE_VARIANTS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `variant-btn${v.id === activeVariant ? " active" : ""}`;
    btn.dataset.variant = v.id;
    btn.textContent = v.label;
    btn.addEventListener("click", () => selectVariant(v.id));
    variantGrid.appendChild(btn);
  }
}

/** 選択中の楽曲タイトル・メタ情報・構成セクション・メモ欄を描画する */
function renderActiveHeader() {
  const t = getTrackData(activeTrackId);
  activeBadge.textContent = t.badge;
  activeMeta.textContent = t.durationLoop
    ? `${t.bpm} BPM · ${t.musicalKey} · Full ${t.durationFull} / Loop ${t.durationLoop}`
    : `${t.bpm} BPM · ${t.musicalKey} · Full ${t.durationFull}`;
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

/** 再生モードUI（Battle BGMのみ MP3 / リアルタイム演奏 を切替表示）を更新する */
function renderModeUi() {
  const track = getCatalogItem(activeTrackId);
  const canUseSynth = Boolean(track.hasSynth);
  const isMp3 = !canUseSynth || playbackMode === "mp3";

  modeBar.classList.toggle("hidden", !canUseSynth);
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

/** OSのメディアセッション情報を更新する */
function updateMediaSession(track, variantLabel) {
  if (!("mediaSession" in navigator)) return;
  try {
    const cat = getCategoryItem(track.category);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `${track.badge}: ${track.title} (${variantLabel})`,
      artist: cat.title,
      album: `${track.bpm} BPM · ${track.musicalKey}`,
    });
  } catch (_) {}
}

/** 選択中トラック＆バリエーションのMP3をプレイヤーへ読み込む */
function loadMp3Audio(autoPlay = false) {
  const track = getCatalogItem(activeTrackId);
  const usesVariants = Boolean(track.hasVariants);
  const variantId = usesVariants ? activeVariant : "full";
  const vMeta = BATTLE_VARIANTS.find((v) => v.id === variantId) || BATTLE_VARIANTS[0];
  const key = `${activeTrackId}/${variantId}`;
  // モモリの森など単体MP3を持つ曲は audioUrl をそのまま利用する
  const audioUrl = track.audioUrl || `./audio/${activeTrackId}/${variantId}.mp3`;
  const downloadName = track.downloadName || `${activeTrackId}_${variantId}.mp3`;

  audioNowLabel.textContent = `${track.badge}: ${vMeta.label}`;
  currentAudioKey = key;
  currentAudioPlayLoggedKey = null;
  audioEl.src = audioUrl;
  audioEl.loop = loopEnabled;
  mp3DownloadLink.href = audioUrl;
  mp3DownloadLink.download = downloadName;
  audioStatus.textContent = variantId === "full"
    ? `フル版 (${track.durationFull})`
    : `シームレスループ版 (${track.durationLoop})`;
  updateMediaSession(track, vMeta.label);

  if (autoPlay) {
    audioEl.play().catch(() => {});
  }
}

/** リアルタイム演奏プレイヤー（Battle BGM用 iframe）を読み込む */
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

/** 現在のトラックに合わせて適切なプレイヤーを表示・ロードする */
function syncPlayerForActiveTrack(autoPlay = false) {
  const track = getCatalogItem(activeTrackId);
  renderModeUi();
  renderVariants();
  if (track.hasSynth && playbackMode === "synth") {
    loadSynthPlayer();
  } else {
    // 非シンセ曲へ移動した場合は裏でiframeが鳴り続けないようクリアする
    if (synthFrame.getAttribute("src") !== "about:blank") {
      synthFrame.src = "about:blank";
    }
    loadMp3Audio(autoPlay);
  }
}

synthFrame.addEventListener("load", () => {
  const track = getCatalogItem(activeTrackId);
  if (!track.hasSynth || playbackMode !== "synth") return;
  if (synthFrame.getAttribute("src") === "about:blank") return;
  synthLoading.classList.add("hidden");
  synthFrame.classList.remove("hidden");
});

/** 作品カテゴリを切り替える */
function selectCategory(categoryId) {
  if (categoryId === activeCategory) return;
  audioEl.pause();
  activeCategory = categoryId;
  state.activeCategory = categoryId;

  const list = getTracksByCategory(categoryId);
  const remembered = state.lastTrackByCategory[categoryId];
  activeTrackId = list.some((c) => c.id === remembered) ? remembered : list[0].id;
  state.lastTrackByCategory[categoryId] = activeTrackId;
  state.lastTrackId = activeTrackId;
  saveState(state);

  memoStatus.textContent = "";
  renderCategoryTabs();
  renderTrackCards();
  renderActiveHeader();
  syncPlayerForActiveTrack(false);
}

/** 楽曲カード選択時の処理 */
function selectTrack(trackId) {
  if (trackId === activeTrackId) return;
  activeTrackId = trackId;
  state.lastTrackId = trackId;
  state.lastTrackByCategory[activeCategory] = trackId;
  saveState(state);
  memoStatus.textContent = "";
  renderTrackCards();
  renderActiveHeader();
  syncPlayerForActiveTrack(false);
}

/** 音源バリエーション選択時の処理（Battle BGM用） */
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

/** 再生モード（MP3 / リアルタイム演奏）切替時の処理 */
function switchMode(nextMode) {
  const track = getCatalogItem(activeTrackId);
  if (!track.hasSynth) return;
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

// 初回描画
renderCategoryTabs();
renderTrackCards();
renderActiveHeader();
syncPlayerForActiveTrack(false);
