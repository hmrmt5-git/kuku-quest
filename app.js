/* そうたろうの九九クエスト アプリ本体 */
"use strict";

/* ===== 設定（タイトルと案内役名はここ1か所で変更できます） ===== */
const CONFIG = {
  title: "そうたろうの九九クエスト",
  subtitle: "～めざせ！九九のたつじん！～",
  guideName: "そうたろう",
};

const L = window.KukuLogic;
const band = new window.KukuBand();
const $ = id => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const LEVELS = {
  shokyu:  { name:"しょきゅう", kanji:"初級", place:"はじまりの草原", choices:3, next:"chukyu",
             medal:"🪵 木のメダル", scene:"shokyu", btnClass:"",
             img:"banzai.jpg", bounce:"bounce-small", voice:"voice-shokyu.mp3",
             msgHtml:'<ruby>初級<rt>しょきゅう</rt></ruby>、<ruby>合格<rt>ごうかく</rt></ruby>おめでとう！やったね！',
             voiceText:"初級、合格おめでとう！中級にチャレンジ！！応援しているよぉ！！！" },
  chukyu:  { name:"ちゅうきゅう", kanji:"中級", place:"ひみつのどうくつ", choices:5, next:"jokyu",
             medal:"🥈 銀のメダル", scene:"chukyu", btnClass:"orange",
             img:"banzai.jpg", bounce:"bounce-big", voice:"voice-chukyu.mp3",
             msgHtml:'<ruby>中級<rt>ちゅうきゅう</rt></ruby>、<ruby>合格<rt>ごうかく</rt></ruby>おめでとう！',
             voiceText:"中級、おめでとう！いよいよ上級チャレンジですね。頑張ってね。応援しています。" },
  jokyu:   { name:"じょうきゅう", kanji:"上級", place:"天空のおしろ", choices:0, next:"shinkyu",
             medal:"🏆 黄金のトロフィー", scene:"jokyu", btnClass:"red",
             img:"trophy.gif", bounce:"bounce-big", voice:"voice-jokyu.mp3",
             msgHtml:'よく<ruby>頑張<rt>がんば</rt></ruby>りました！これで<ruby>完璧<rt>かんぺき</rt></ruby>！！',
             voiceText:"凄いね！これであなたも九九の達人！！" },
  shinkyu: { name:"かみきゅう", kanji:"神級", place:"星の神殿", choices:0, next:null,
             medal:"⭐ くくの星", scene:"shinkyu", btnClass:"purple",
             img:"trophy.gif", bounce:"bounce-big", voice:"voice-shinkyu.mp3",
             msgHtml:'かみきゅう クリア！ きみは くくの ほしだ！',
             voiceText:"かみきゅうクリア！きみは九九の星だ！" },
};
const LEVEL_ORDER = ["shokyu", "chukyu", "jokyu", "shinkyu"];
const ICONS = ["🦊","🐰","🐸","🐱","🐶","🦁","🐼","🦄","🚀","⭐"];
const SHOP = [
  { id:"roof-grass", slot:"roof",   name:"🌿 くさの やね",   price:2,  view:"🌿🌿🌿" },
  { id:"roof-tile",  slot:"roof",   name:"🏯 かわらの やね", price:5,  view:"🏯🏯🏯" },
  { id:"roof-rainbow",slot:"roof",  name:"🌈 にじの やね",   price:8,  view:"🌈🌈🌈" },
  { id:"win-plain",  slot:"window", name:"🪟 まど",          price:2,  view:"🪟" },
  { id:"win-flower", slot:"window", name:"🌸 はなの まど",   price:4,  view:"🌸" },
  { id:"door-wood",  slot:"door",   name:"🚪 きの ドア",     price:2,  view:"🚪" },
  { id:"door-gold",  slot:"door",   name:"✨ きんの ドア",   price:6,  view:"✨" },
  { id:"garden-flower",slot:"garden",name:"🌷 はなだん",     price:2,  view:"🌷🌷🌷" },
  { id:"garden-tree",slot:"garden", name:"🌳 おおきな き",   price:4,  view:"🌳🌳🌳" },
  { id:"garden-fountain",slot:"garden",name:"⛲ ふんすい",   price:6,  view:"⛲⛲⛲" },
];

/* ===== 保存 ===== */
const STORE_KEY = "kuku-quest-v1";
let storageOK = true;
function newProfile(nickname, icon) {
  return {
    id: "p" + Date.now() + Math.floor(Math.random() * 10000),
    nickname: nickname, icon: icon,
    cleared: { shokyu:false, chukyu:false, jokyu:false, shinkyu:false },
    bests: { shokyu:[], chukyu:[], jokyu:[], shinkyu:[] },
    history: {}, zukan: {}, diamonds: 0, lastDailyDate: "",
    house: { owned: [], equipped: {} },
    cert: null, attempts: [], lastResult: null,
    hintFixedTotal: 0, challengeClears: {},
  };
}
let store = null;
function loadStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) store = JSON.parse(raw);
  } catch (e) { storageOK = false; }
  if (!store || !store.profiles || store.profiles.length === 0) {
    const p = newProfile("そうたろう", "🦊");
    store = { profiles: [p], currentId: p.id,
              settings: { bgm: true, sfx: true, voice: true } };
    saveStore();
  }
  if (!store.settings) store.settings = { bgm: true, sfx: true, voice: true };
  // 旧方式（復習キュー）からの移行
  store.profiles.forEach(p => {
    delete p.reviewQueue;
    if (p.hintFixedTotal === undefined) p.hintFixedTotal = p.reviewFixedTotal || 0;
    delete p.reviewFixedTotal;
    if (!p.challengeClears) p.challengeClears = {};
  });
}
function saveStore() {
  if (!storageOK) return;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }
  catch (e) { storageOK = false; $("storageNotice").style.display = "block"; }
}
function profile() {
  return store.profiles.find(p => p.id === store.currentId) || store.profiles[0];
}
function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}
function fmtSec(ms) { return (ms / 1000).toFixed(1) + "びょう"; }
function levelLimitMs(level) { return L.timeLimitMs(level); }
function levelLimitSec(level) { return Math.round(levelLimitMs(level) / 1000); }
function validBests(p, level) { return L.validBestRecords(p.bests[level], level); }

/* ===== 画面遷移 ===== */
function show(id, theme) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  $(id).classList.add("active");
  document.body.className = theme ? "theme-" + theme : "";
  window.scrollTo(0, 0);
}
function goHome() {
  stopRoundTimers();
  stopChallengeTimers();
  stopVersusTimers();
  stopVersusVoice();
  band.playScene("home", true);
  renderHome();
  show("screen-home");
}
document.querySelectorAll("[data-back]").forEach(b => b.onclick = goHome);
document.querySelectorAll("[data-nav]").forEach(b => {
  b.onclick = () => {
    band.ensure();
    const nav = b.dataset.nav;
    if (nav === "practice") { renderPractice(); show("screen-practice"); }
    if (nav === "zukan") { renderZukan(); show("screen-zukan"); }
    if (nav === "house") { renderHouse(); show("screen-house"); }
    if (nav === "records") { renderRecords(); show("screen-records"); }
    if (nav === "settings") { renderSettings(); show("screen-settings"); }
  };
});

/* 背景 */
(function makeBg() {
  const bg = $("bg");
  for (let i = 0; i < 6; i++) {
    const c = document.createElement("div"); c.className = "cloud";
    c.style.top = (3 + Math.random() * 28) + "vh";
    c.style.animationDuration = (40 + Math.random() * 36) + "s";
    c.style.animationDelay = (-Math.random() * 50) + "s";
    bg.appendChild(c);
  }
  for (let i = 0; i < 22; i++) {
    const s = document.createElement("div"); s.className = "star"; s.textContent = "★";
    s.style.left = Math.random() * 96 + "vw";
    s.style.top = Math.random() * 50 + "vh";
    s.style.fontSize = (12 + Math.random() * 14) + "px";
    s.style.animationDelay = (Math.random() * 1.6) + "s";
    bg.appendChild(s);
  }
  const g = document.createElement("div"); g.id = "ground"; bg.appendChild(g);
})();

/* ===== ホーム ===== */
let rankMode = "mine";
function targetLevel(p) {
  for (const lv of LEVEL_ORDER) if (!p.cleared[lv]) return lv;
  return "shinkyu";
}
function levelUnlocked(p, lv) {
  if (lv === "shokyu") return true;
  const prev = LEVEL_ORDER[LEVEL_ORDER.indexOf(lv) - 1];
  return !!p.cleared[prev];
}
function checkDailyDiamond(p) {
  if (p.lastDailyDate !== todayStr()) {
    p.lastDailyDate = todayStr();
    p.diamonds += 1;
    saveStore();
    return true;
  }
  return false;
}
function renderHome() {
  const p = profile();
  const daily = checkDailyDiamond(p);
  document.title = CONFIG.title;
  $("gameTitle").innerHTML = CONFIG.title + "<br><span style='font-size:.55em;'>" + CONFIG.subtitle + "</span>";
  const target = targetLevel(p);
  let speech;
  if (daily) {
    speech = "きょうも きてくれて ありがとう！ダイヤを 1こ プレゼント💎";
  } else if (p.cleared.jokyu && !p.cleared.shinkyu) {
    speech = "すごい！かくしステージ「かみきゅう」が あらわれたよ！";
  } else if (L.challengeTitle(p.challengeClears)) {
    speech = "超スーパー九九名人だ！すごい！きろくに チャレンジしよう！";
  } else if (p.cleared.shinkyu) {
    speech = "九九名人だ！きみは くくの ほしだ！きろくに チャレンジしよう！";
  } else {
    speech = "ぼくは " + CONFIG.guideName + "。まちがえても だいじょうぶ。ヒントを 見て なおそう！" +
             levelLimitSec(target) + "びょうで ぜんぶ できたら ごうかくだよ！";
  }
  $("guideSpeech").textContent = speech;
  $("homeProfile").textContent = p.icon + " " + p.nickname;
  $("homeDiamonds").textContent = "💎 " + p.diamonds + "こ";
  const clearedNames = LEVEL_ORDER.filter(lv => p.cleared[lv]).map(lv => LEVELS[lv].kanji);
  $("homeLevel").textContent = "いまの級：" + (clearedNames.length ? clearedNames.join("・") + " 合格" : "まだ これから");
  $("homeGoal").textContent = "つぎの目標：" + LEVELS[target].kanji + "「" + LEVELS[target].place + "」";
  const titles = profileTitles(p);
  $("homeTitle").textContent = titles.length ? "🏆 称号：" + titles.join(" ／ ") : "";
  $("btn-start").textContent = "ぼうけんを はじめる（" + LEVELS[target].name + "）";
  $("btn-start").onclick = () => startRound("game", target);

  const wrap = $("levelButtons");
  wrap.innerHTML = "";
  LEVEL_ORDER.forEach(lv => {
    if (lv === "shinkyu" && !p.cleared.jokyu) return; // 隠しステージ
    const unlocked = levelUnlocked(p, lv);
    const b = document.createElement("button");
    b.className = "btn " + LEVELS[lv].btnClass + (unlocked ? "" : " locked");
    const bestRecords = validBests(p, lv);
    const best = bestRecords.length ? "ベスト " + fmtSec(Math.min(...bestRecords.map(x => x.timeMs))) : "まだ きろくなし";
    b.innerHTML = (p.cleared[lv] ? "✅ " : unlocked ? "" : "🔒 ") +
      LEVELS[lv].name + "「" + LEVELS[lv].place + "」<small>" +
      (unlocked ? "せいげん " + levelLimitSec(lv) + "びょう ／ " + LEVELS[lv].medal + " ／ " + best
                : LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(lv) - 1]].name + "に ごうかくすると あそべるよ") +
      "</small>";
    b.onclick = () => {
      if (unlocked) startRound("game", lv);
      else b.animate([{transform:"translateX(0)"},{transform:"translateX(-8px)"},
                      {transform:"translateX(8px)"},{transform:"translateX(0)"}], {duration:300});
    };
    wrap.appendChild(b);
  });
  renderChallengeHome(p);
  renderBestList();
  if (!storageOK) $("storageNotice").style.display = "block";
}
function renderBestList() {
  const p = profile();
  let html = "<table class='best-table'><tr><th>級</th><th>1い</th><th>2い</th><th>3い</th></tr>";
  LEVEL_ORDER.forEach(lv => {
    if (lv === "shinkyu" && !p.cleared.jokyu && rankMode === "mine") return;
    let cells;
    if (rankMode === "mine") {
      const top = L.topRecords(validBests(p, lv), 3);
      cells = [0,1,2].map(i => top[i] ? fmtSec(top[i].timeMs) : "―");
    } else {
      const top = L.everyoneRanking(store.profiles, lv);
      cells = [0,1,2].map(i => top[i] ? top[i].icon + top[i].name + " " + fmtSec(top[i].timeMs) : "―");
    }
    html += "<tr><th>" + LEVELS[lv].kanji + "</th><td>" + cells[0] + "</td><td>" +
            cells[1] + "</td><td>" + cells[2] + "</td></tr>";
  });
  html += "</table>";
  const target = targetLevel(p);
  const targetBests = validBests(p, target);
  const myBest = targetBests.length ? Math.min(...targetBests.map(x => x.timeMs)) : null;
  html += "<p style='font-weight:bold;margin-top:8px;'>" +
    (myBest ? "あと すこし！ " + fmtSec(myBest) + "を こえよう！"
            : "さいしょの きろくを つくろう！") + "</p>";
  $("bestList").innerHTML = html;
  $("rankMine").classList.toggle("on", rankMode === "mine");
  $("rankEveryone").classList.toggle("on", rankMode === "everyone");
}
$("rankMine").onclick = () => { rankMode = "mine"; renderBestList(); };
$("rankEveryone").onclick = () => { rankMode = "everyone"; renderBestList(); };

/* ===== プロフィール ===== */
let pickedIcon = ICONS[0];
const KANA_ROWS = [
  ["あ","い","う","え","お"],
  ["か","き","く","け","こ"],
  ["さ","し","す","せ","そ"],
  ["た","ち","つ","て","と"],
  ["な","に","ぬ","ね","の"],
  ["は","ひ","ふ","へ","ほ"],
  ["ま","み","む","め","も"],
  ["や","","ゆ","","よ"],
  ["ら","り","る","れ","ろ"],
  ["わ","を","ん","ー",""],
  ["ぁ","ぃ","ぅ","ぇ","ぉ"],
  ["ゃ","ゅ","ょ","っ","ゎ"]
];
const DAKUTEN = {
  "か":"が","き":"ぎ","く":"ぐ","け":"げ","こ":"ご",
  "さ":"ざ","し":"じ","す":"ず","せ":"ぜ","そ":"ぞ",
  "た":"だ","ち":"ぢ","つ":"づ","て":"で","と":"ど",
  "は":"ば","ひ":"び","ふ":"ぶ","へ":"べ","ほ":"ぼ","う":"ゔ"
};
const HANDAKUTEN = { "は":"ぱ","ひ":"ぴ","ふ":"ぷ","へ":"ぺ","ほ":"ぽ" };
const profileKanaTarget = {
  inputId: "newNickname",
  messageId: "nicknameMessage",
  label: "ニックネーム",
  onDecide: name => {
    setNicknameMessage("ニックネームは「" + name + "」だね。アイコンを えらんでね", profileKanaTarget);
    $("iconPick").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  }
};
function setNicknameMessage(text, target) {
  target = target || profileKanaTarget;
  const el = $(target.messageId);
  if (el) el.textContent = text;
}
function nicknameChars(target) {
  target = target || profileKanaTarget;
  return Array.from($(target.inputId).value);
}
function updateNickname(value, target) {
  target = target || profileKanaTarget;
  const input = $(target.inputId);
  input.value = Array.from(value).slice(0, 10).join("");
  input.classList.remove("confirmed");
  if (target.onUpdate) target.onUpdate(input.value);
  setNicknameMessage(input.value
    ? target.label + "：「" + input.value + "」"
    : "あいうキーボードで " + target.label + "を 入れてね", target);
}
function transformLastKana(map, label, target) {
  target = target || profileKanaTarget;
  const chars = nicknameChars(target);
  if (!chars.length || !map[chars[chars.length - 1]]) {
    setNicknameMessage(label + "を つけられる もじの あとで おしてね", target);
    return;
  }
  chars[chars.length - 1] = map[chars[chars.length - 1]];
  updateNickname(chars.join(""), target);
}
function pressKanaKey(key, target) {
  target = target || profileKanaTarget;
  band.ensure();
  if (key === "けす") {
    updateNickname(nicknameChars(target).slice(0, -1).join(""), target);
  } else if (key === "゛") {
    transformLastKana(DAKUTEN, "てんてん", target);
  } else if (key === "゜") {
    transformLastKana(HANDAKUTEN, "まる", target);
  } else if (key === "けってい") {
    const name = $(target.inputId).value.trim();
    if (!name) {
      setNicknameMessage("まず " + target.label + "を 入れてね", target);
      return;
    }
    $(target.inputId).classList.add("confirmed");
    if (target.onDecide) target.onDecide(name);
  } else if (nicknameChars(target).length < 10) {
    updateNickname($(target.inputId).value + key, target);
  } else {
    setNicknameMessage(target.label + "は 10もじまでだよ", target);
  }
}
function renderKanaKeyboard(containerId, target) {
  containerId = containerId || "kanaKeyboard";
  target = target || profileKanaTarget;
  const keyboard = $(containerId);
  if (!keyboard || keyboard.childElementCount) return;
  KANA_ROWS.flat().forEach(key => {
    const b = document.createElement("button");
    b.type = "button";
    if (!key) {
      b.className = "kana-key blank";
      b.tabIndex = -1;
      b.setAttribute("aria-hidden", "true");
    } else {
      b.className = "kana-key" + ("ぁぃぅぇぉゃゅょっゎ".includes(key) ? " small" : "");
      b.textContent = key;
      b.setAttribute("aria-label", key);
      b.onclick = () => pressKanaKey(key, target);
    }
    keyboard.appendChild(b);
  });
  [["゛","てんてん"],["゜","まる"],["けす","けす"],["けってい","けってい"]].forEach(([key, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "kana-key control" + (key === "けす" ? " delete" : key === "けってい" ? " decide" : "");
    b.textContent = key;
    b.setAttribute("aria-label", label);
    b.onclick = () => pressKanaKey(key, target);
    keyboard.appendChild(b);
  });
}
function renderProfiles() {
  renderKanaKeyboard();
  const list = $("profileList");
  list.innerHTML = "";
  store.profiles.forEach(p => {
    const b = document.createElement("button");
    b.className = "profile-card" + (p.id === store.currentId ? " current" : "");
    b.innerHTML = "<span class='avatar'>" + p.icon + "</span><span>" + escapeHtml(p.nickname) +
      (p.id === store.currentId ? "（いま あそんでいる）" : "") + "<br><small>💎" + p.diamonds +
      "こ ／ " + LEVEL_ORDER.filter(lv => p.cleared[lv]).map(lv => LEVELS[lv].kanji).join("・") +
      (LEVEL_ORDER.some(lv => p.cleared[lv]) ? " 合格" : "これから") +
      (profileTitles(p).length ? "<br>🏆 " + profileTitles(p).join(" ／ ") : "") +
      "</small></span>";
    b.onclick = () => { store.currentId = p.id; saveStore(); goHome(); };
    list.appendChild(b);
  });
  const pick = $("iconPick");
  pick.innerHTML = "";
  ICONS.forEach(icon => {
    const b = document.createElement("button");
    b.textContent = icon;
    b.className = icon === pickedIcon ? "on" : "";
    b.onclick = () => { pickedIcon = icon; renderProfiles(); };
    pick.appendChild(b);
  });
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
$("btn-profiles").onclick = () => { band.ensure(); renderProfiles(); show("screen-profiles"); };
$("btn-add-profile").onclick = () => {
  const name = $("newNickname").value.trim();
  if (!name) { setNicknameMessage("まず ニックネームを 入れてね"); return; }
  const p = newProfile(name, pickedIcon);
  store.profiles.push(p);
  store.currentId = p.id;
  updateNickname("");
  saveStore();
  goHome();
};



/* ===== 秒数×レベルチャレンジ ===== */
const challengeSelection = { seconds: 30, level: 1 };
let challengeGame = null;
const CHALLENGE_LEVEL_TEXT = {
  1: "レベル1：一番簡単。3択で答えます",
  2: "レベル2：すべての九九から出題。5択で答えます",
  3: "レベル3：超難問の穴埋め問題。□に入る数を選んでね"
};
function profileTitles(p) {
  const titles = [];
  if (L.challengeTitle(p.challengeClears)) titles.push("超スーパー九九名人");
  if (p.cleared && p.cleared.shinkyu) titles.push("九九名人");
  return titles;
}
function renderChallengeHome(p) {
  const clears = p.challengeClears || {};
  $("challengeSeconds").innerHTML = L.CHALLENGE_SECONDS.map(seconds => {
    const done = L.CHALLENGE_LEVELS.filter(level => clears[L.challengeKey(seconds, level)]).length;
    return "<button type='button' data-challenge-seconds='" + seconds + "' class='" +
      (seconds === challengeSelection.seconds ? "on" : "") + (done === 3 ? " cleared" : "") +
      "'><b>" + seconds + "秒</b>" + L.challengeTarget(seconds) + "問正解でクリア" +
      (done ? "<br>✅ " + done + "/3" : "") + "</button>";
  }).join("");
  $("challengeLevels").innerHTML = L.CHALLENGE_LEVELS.map(level => {
    const done = L.CHALLENGE_SECONDS.filter(seconds => clears[L.challengeKey(seconds, level)]).length;
    const label = level === 1 ? "一番簡単" : level === 2 ? "ふつう〜難しい" : "超難問・穴埋め";
    return "<button type='button' data-challenge-level='" + level + "' class='" +
      (level === challengeSelection.level ? "on" : "") + (done === 3 ? " cleared" : "") +
      "'><b>レベル" + level + "</b>" + label +
      (done ? "<br>✅ " + done + "/3" : "") + "</button>";
  }).join("");
  document.querySelectorAll("[data-challenge-seconds]").forEach(b => {
    b.onclick = () => { challengeSelection.seconds = Number(b.dataset.challengeSeconds); renderHome(); };
  });
  document.querySelectorAll("[data-challenge-level]").forEach(b => {
    b.onclick = () => { challengeSelection.level = Number(b.dataset.challengeLevel); renderHome(); };
  });
  const key = L.challengeKey(challengeSelection.seconds, challengeSelection.level);
  $("challengeSummary").textContent =
    challengeSelection.seconds + "秒 × レベル" + challengeSelection.level + "：" +
    L.challengeTarget(challengeSelection.seconds) + "問正解でクリア" +
    (clears[key] ? "（クリア済み✅）" : "") + "。" + CHALLENGE_LEVEL_TEXT[challengeSelection.level] + "。";
  let grid = "<div class='head'>秒数＼レベル</div>" +
    L.CHALLENGE_LEVELS.map(level => "<div class='head'>レベル" + level + "</div>").join("");
  L.CHALLENGE_SECONDS.forEach(seconds => {
    grid += "<div class='head'>" + seconds + "秒</div>" + L.CHALLENGE_LEVELS.map(level => {
      const done = !!clears[L.challengeKey(seconds, level)];
      return "<div class='" + (done ? "done" : "") + "'>" + (done ? "✅" : "・") + "</div>";
    }).join("");
  });
  $("challengeGrid").innerHTML = grid;
  const count = L.challengeClearedCount(clears);
  $("challengeTitleLine").textContent = count >= 9
    ? "🏆 称号「超スーパー九九名人」を持っています！"
    : "9通りすべてクリアすると「超スーパー九九名人」！（いま " + count + "/9）";
}
function stopChallengeTimers() {
  if (!challengeGame) return;
  if (challengeGame.timerId) clearInterval(challengeGame.timerId);
  if (challengeGame.countdownId) clearInterval(challengeGame.countdownId);
  if (challengeGame.nextId) clearTimeout(challengeGame.nextId);
  challengeGame.timerId = null;
  challengeGame.countdownId = null;
  challengeGame.nextId = null;
}
function startChallenge() {
  band.ensure();
  stopChallengeTimers();
  const seconds = challengeSelection.seconds;
  const level = challengeSelection.level;
  challengeGame = {
    seconds: seconds,
    level: level,
    state: L.createChallenge(seconds, level),
    question: null,
    previousKey: null,
    deadline: 0,
    timerId: null,
    countdownId: null,
    nextId: null,
    accepting: false,
    newlyCleared: false,
    titleAwarded: false
  };
  show("screen-challenge");
  $("challengeModeLabel").textContent = seconds + "秒 × レベル" + level;
  $("challengeScore").textContent = "正解 0 / " + challengeGame.state.target + "問";
  $("challengeTimerText").textContent = "のこり " + seconds + "びょう";
  $("challengeTimerBar").style.width = "100%";
  $("challengeTimerBar").className = "";
  $("challengeQuestionArea").style.display = "none";
  const cd = $("challengeCountdown");
  cd.style.display = "block";
  let n = 3;
  cd.textContent = n;
  band.countdownTick(false);
  challengeGame.countdownId = setInterval(() => {
    n--;
    if (n > 0) {
      cd.textContent = n;
      band.countdownTick(false);
    } else {
      clearInterval(challengeGame.countdownId);
      challengeGame.countdownId = null;
      cd.textContent = "スタート！";
      band.countdownTick(true);
      const scenes = { 1: "shokyu", 2: "jokyu", 3: "shinkyu" };
      band.playScene(scenes[level], true);
      challengeGame.deadline = performance.now() + seconds * 1000;
      challengeGame.timerId = setInterval(tickChallenge, 50);
      challengeGame.nextId = setTimeout(() => {
        if (!challengeGame || challengeGame.state.finished) return;
        cd.style.display = "none";
        $("challengeQuestionArea").style.display = "block";
        renderChallengeQuestion();
      }, 350);
    }
  }, 650);
}
function renderChallengeQuestion() {
  if (!challengeGame || challengeGame.state.finished) return;
  const q = L.challengeQuestion(challengeGame.level, Math.random, challengeGame.previousKey);
  challengeGame.question = q;
  challengeGame.previousKey = q.key;
  challengeGame.accepting = true;
  $("challengeQuestion").textContent = q.blank === "a"
    ? "□ × " + q.b + " = " + q.product
    : q.blank === "b"
      ? q.a + " × □ = " + q.product
      : q.a + " × " + q.b + " = ?";
  $("challengeFeedback").textContent = challengeGame.level === 3
    ? "□に入る数を選んでね！"
    : "こたえを選んでね！";
  const area = $("challengeAnswerArea");
  if (challengeGame.level === 3) {
    area.innerHTML = "<div class='challenge-keypad'>" +
      [1,2,3,4,5,6,7,8,9].map(v =>
        "<button type='button' class='challenge-key' data-challenge-value='" + v + "'>" + v + "</button>"
      ).join("") + "</div>";
  } else {
    area.innerHTML = "<div class='challenge-choices count" + q.choices.length + "'>" +
      q.choices.map(v =>
        "<button type='button' class='challenge-choice' data-challenge-value='" + v + "'>" + v + "</button>"
      ).join("") + "</div>";
  }
  area.querySelectorAll("[data-challenge-value]").forEach(b => {
    b.onclick = () => submitChallengeChoice(Number(b.dataset.challengeValue), b);
  });
}
function submitChallengeChoice(value, button) {
  if (!challengeGame || !challengeGame.accepting || challengeGame.state.finished) return;
  if (performance.now() >= challengeGame.deadline) {
    finishChallenge(false);
    return;
  }
  challengeGame.accepting = false;
  const q = challengeGame.question;
  const result = L.submitChallengeAnswer(challengeGame.state, q, value);
  if (!result.accepted) return;
  if (button) button.classList.add(result.ok ? "correct" : "wrong");
  document.querySelectorAll("#challengeAnswerArea button").forEach(b => {
    b.disabled = true;
    if (Number(b.dataset.challengeValue) === q.answerValue) b.classList.add("correct");
  });
  $("challengeScore").textContent =
    "正解 " + challengeGame.state.correct + " / " + challengeGame.state.target + "問";
  if (result.ok) {
    band.sfxCoin();
    band.setCombo(challengeGame.state.correct);
    $("challengeFeedback").textContent = "せいかい！";
  } else {
    band.sfxWrong();
    band.setCombo(0);
    $("challengeFeedback").textContent = q.blank
      ? "ざんねん。□は " + q.answerValue + " だよ。"
      : "ざんねん。こたえは " + q.answerValue + " だよ。";
  }
  if (result.finished && result.cleared) {
    finishChallenge(true);
    return;
  }
  challengeGame.nextId = setTimeout(renderChallengeQuestion, result.ok ? 280 : 780);
}
function tickChallenge() {
  if (!challengeGame || challengeGame.state.finished) return;
  const remainMs = challengeGame.deadline - performance.now();
  const remainSec = Math.max(0, Math.ceil(remainMs / 1000));
  $("challengeTimerText").textContent = "のこり " + remainSec + "びょう";
  $("challengeTimerBar").style.width =
    Math.max(0, Math.min(100, remainMs / (challengeGame.seconds * 1000) * 100)) + "%";
  $("challengeTimerBar").className = remainSec <= 5 ? "warn" : "";
  if (remainMs <= 0) finishChallenge(false);
}
function finishChallenge(cleared) {
  if (!challengeGame || challengeGame.state.finished && challengeGame.resultShown) return;
  if (!cleared) L.expireChallenge(challengeGame.state);
  challengeGame.state.finished = true;
  challengeGame.state.cleared = !!cleared;
  challengeGame.accepting = false;
  stopChallengeTimers();
  const p = profile();
  if (!p.challengeClears) p.challengeClears = {};
  const key = L.challengeKey(challengeGame.seconds, challengeGame.level);
  challengeGame.newlyCleared = cleared && !p.challengeClears[key];
  if (cleared) {
    const before = L.challengeClearedCount(p.challengeClears);
    p.challengeClears[key] = true;
    challengeGame.titleAwarded = before < 9 && L.challengeClearedCount(p.challengeClears) >= 9;
    saveStore();
  }
  challengeGame.resultShown = true;
  showChallengeResult();
}
function showChallengeResult() {
  const game = challengeGame;
  const panel = $("resultPanel");
  show("screen-result");
  const cleared = game.state.cleared;
  if (cleared) {
    band.fanfare(game.titleAwarded || game.level === 3);
    band.sfxChest();
  } else {
    band.playScene("encourage", true);
  }
  const count = L.challengeClearedCount(profile().challengeClears);
  panel.innerHTML =
    (game.titleAwarded
      ? "<div class='title-award'>🏆 称号を授与します！<span class='title-name'>超スーパー九九名人</span>" +
        "9通りすべてクリアしました！</div>"
      : "") +
    "<img class='bigimg " + (cleared ? "bounce-big" : "") + "' src='" +
      (cleared ? LEVELS.jokyu.img : "gakkari.jpg") + "' alt=''>" +
    "<div class='result-msg'>" +
      (cleared
        ? game.seconds + "秒 × レベル" + game.level + "<br>クリア！"
        : "タイムアップ！") +
    "</div>" +
    "<div class='result-sub'>正解：" + game.state.correct + " / " + game.state.target + "問" +
      "<br>まちがえた回数：" + game.state.wrong + "回" +
      (game.newlyCleared ? "<br>✅ 新しい組み合わせをクリア！" : "") +
      "<br>チャレンジのクリア状況：" + count + " / 9" +
      (count >= 9 ? "<br>🏆 称号：超スーパー九九名人" : "") +
    "</div>";
  if (cleared) {
    confetti(game.titleAwarded);
    if (game.titleAwarded) fireworks();
  }
  const btns = [];
  btns.push(["おなじ組み合わせに もういちど", "orange", () => startChallenge()]);
  btns.push(["ホームで組み合わせを変える", "", goHome]);
  panel.appendChild(resultButtons(btns));
}
$("btn-challenge-start").onclick = startChallenge;
$("btn-challenge-quit").onclick = () => {
  stopChallengeTimers();
  challengeGame = null;
  goHome();
};

/* ===== 対戦モード（二人対戦／AIそうたろう） ===== */
const versusSetup = {
  mode: "two",
  activeName: 0,
  players: [
    { name: "", icon: "🦊" },
    { name: "", icon: "🐰" }
  ],
  challenger: { name: "", icon: "🦊" },
  aiLevel: 3
};
const SOUTAROU_IMG = "soutarou.jpg";
let versusGame = null;
let versusVoiceAudio = null;
const versusKanaTarget = {
  inputId: "versusName0",
  messageId: "versusNameMessage",
  label: "なまえ",
  onUpdate: value => {
    if (versusSetup.mode === "ai") {
      versusSetup.challenger.name = value;
    } else {
      versusSetup.players[versusSetup.activeName].name = value;
    }
  },
  onDecide: name => {
    if (versusSetup.mode === "two" && versusSetup.activeName === 0) {
      versusSetup.activeName = 1;
      renderVersusSetup();
      setNicknameMessage("つぎは 2人目の なまえを 入れてね", versusKanaTarget);
      $("versusName1").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    } else if (versusSetup.mode === "ai") {
      setNicknameMessage("なまえは「" + name + "」だね。AIそうたろうの つよさを えらんでね", versusKanaTarget);
      $("versusAiLevelWrap").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    } else {
      setNicknameMessage("なまえは「" + name + "」だね。たいせん スタート！", versusKanaTarget);
      $("btn-versus-start").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    }
  }
};

function versusFaceHtml(player, className) {
  if (player.isAI) {
    return "<img class='" + (className || "face-img") + "' src='" + SOUTAROU_IMG + "' alt='AIそうたろう'>";
  }
  return "<span class='face'>" + player.icon + "</span>";
}
function versusSetupCardHtml(index, player, title) {
  const active = versusSetup.activeName === index;
  return "<div class='versus-setup-card" + (active ? " active" : "") + "' id='versusCard" + index + "'>" +
    "<h2>" + title + "</h2>" +
    "<label for='versusName" + index + "' style='font-weight:bold;'>なまえ</label>" +
    "<input type='text' class='versus-name-input' id='versusName" + index + "' maxlength='10' " +
      "placeholder='あいうキーボードで 入れてね' readonly inputmode='none' value='" +
      escapeHtml(player.name) + "'>" +
    "<div style='font-weight:bold; margin-top:10px;'>かおを えらんでね</div>" +
    "<div class='versus-face-pick'>" +
      ICONS.map(icon => "<button type='button' data-versus-face='" + index + "' data-icon='" + icon +
        "' class='" + (icon === player.icon ? "on" : "") + "' aria-label='かお " + icon + "'>" +
        icon + "</button>").join("") +
    "</div></div>";
}
function renderVersusSetup() {
  const isAI = versusSetup.mode === "ai";
  $("versusSetupTitle").textContent = isAI ? "AIそうたろうに チャレンジ" : "ふたりで たいせん";
  $("versusSetupSubtitle").innerHTML = isAI
    ? "AIそうたろうより さきに せいかいして 10もん しょうぶ！<br>じかんせいげんは ありません。"
    : "おなじ もんだいを ふたりで きょうそう！<br>さきに せいかいした人が 1てん。じかんせいげんは ありません。";
  if (isAI) {
    versusSetup.activeName = 0;
    $("versusPlayers").innerHTML =
      versusSetupCardHtml(0, versusSetup.challenger, "チャレンジャー") +
      "<div class='versus-setup-card'><h2>あいて</h2><div class='ai-opponent'>" +
      "<img src='" + SOUTAROU_IMG + "' alt='AIそうたろう'><span>AIそうたろう</span></div></div>";
    $("versusAiLevelWrap").style.display = "block";
    $("versusAiLevels").innerHTML = [1,2,3,4,5].map(level => {
      const p = L.aiProfile(level);
      return "<button type='button' data-ai-level='" + level + "' class='" +
        (level === versusSetup.aiLevel ? "on" : "") + "'><b>" + level + "</b>" + p.label + "</button>";
    }).join("");
    const p = L.aiProfile(versusSetup.aiLevel);
    $("versusAiLevelText").textContent =
      "レベル" + p.level + "「" + p.label + "」：だいたい " +
      (p.minDelayMs / 1000).toFixed(1) + "〜" + (p.maxDelayMs / 1000).toFixed(1) +
      "びょうで こたえます。";
    document.querySelectorAll("[data-ai-level]").forEach(b => {
      b.onclick = () => { versusSetup.aiLevel = Number(b.dataset.aiLevel); renderVersusSetup(); };
    });
  } else {
    $("versusPlayers").innerHTML =
      versusSetupCardHtml(0, versusSetup.players[0], "1人目") +
      versusSetupCardHtml(1, versusSetup.players[1], "2人目");
    $("versusAiLevelWrap").style.display = "none";
  }
  versusKanaTarget.inputId = "versusName" + versusSetup.activeName;
  renderKanaKeyboard("versusKanaKeyboard", versusKanaTarget);
  document.querySelectorAll(".versus-name-input").forEach(input => {
    input.onclick = () => {
      versusSetup.activeName = Number(input.id.replace("versusName", ""));
      renderVersusSetup();
      setNicknameMessage("あいうキーボードで なまえを 入れてね", versusKanaTarget);
    };
  });
  document.querySelectorAll("[data-versus-face]").forEach(b => {
    b.onclick = () => {
      const index = Number(b.dataset.versusFace);
      if (versusSetup.mode === "ai") versusSetup.challenger.icon = b.dataset.icon;
      else versusSetup.players[index].icon = b.dataset.icon;
      renderVersusSetup();
    };
  });
}
function openVersusSetup(mode) {
  band.ensure();
  stopVersusTimers();
  stopVersusVoice();
  versusSetup.mode = mode;
  versusSetup.activeName = 0;
  renderVersusSetup();
  setNicknameMessage("あいうキーボードで なまえを 入れてね", versusKanaTarget);
  show("screen-versus-setup");
}
$("btn-versus-two").onclick = () => openVersusSetup("two");
$("btn-versus-ai").onclick = () => openVersusSetup("ai");

function stopVersusTimers() {
  if (!versusGame) return;
  if (versusGame.aiTimerId) clearTimeout(versusGame.aiTimerId);
  if (versusGame.nextTimerId) clearTimeout(versusGame.nextTimerId);
  versusGame.aiTimerId = null;
  versusGame.nextTimerId = null;
}
function stopVersusVoice() {
  if (versusVoiceAudio) {
    try { versusVoiceAudio.pause(); } catch (e) {}
    versusVoiceAudio = null;
    band.duck(false);
  }
}
function playVersusVoice() {
  if (!store.settings.voice) return;
  stopVersusVoice();
  band.duck(true);
  const text = "だいじょうぶ！よくがんばったね。もっと練習してから、また挑戦してね。";
  const done = () => { versusVoiceAudio = null; band.duck(false); };
  try {
    versusVoiceAudio = new Audio("voice-versus.mp3");
    versusVoiceAudio.onended = done;
    versusVoiceAudio.onerror = () => { fallbackSpeak(text); done(); };
    const pr = versusVoiceAudio.play();
    if (pr && pr.catch) pr.catch(() => { fallbackSpeak(text); done(); });
  } catch (e) {
    fallbackSpeak(text);
    done();
  }
}

$("btn-versus-start").onclick = () => {
  if (versusSetup.mode === "ai") {
    if (!versusSetup.challenger.name.trim()) {
      versusSetup.activeName = 0;
      renderVersusSetup();
      setNicknameMessage("まず チャレンジャーの なまえを 入れてね", versusKanaTarget);
      return;
    }
  } else {
    const missing = versusSetup.players.findIndex(p => !p.name.trim());
    if (missing >= 0) {
      versusSetup.activeName = missing;
      renderVersusSetup();
      setNicknameMessage((missing + 1) + "人目の なまえを 入れてね", versusKanaTarget);
      return;
    }
  }
  startVersusGame();
};

function startVersusGame() {
  band.ensure();
  stopVersusTimers();
  stopVersusVoice();
  const players = versusSetup.mode === "ai"
    ? [
        { name: "AIそうたろう", icon: "🧒", isAI: true },
        { name: versusSetup.challenger.name.trim(), icon: versusSetup.challenger.icon, isAI: false }
      ]
    : versusSetup.players.map(p => ({ name: p.name.trim(), icon: p.icon, isAI: false }));
  versusGame = {
    mode: versusSetup.mode,
    aiLevel: versusSetup.aiLevel,
    players: players,
    state: L.createVersus(10),
    questions: L.shuffle(L.allFormulas()).slice(0, 10),
    choicesByPlayer: [[], []],
    questionStartAt: 0,
    questionResolved: false,
    aiTimerId: null,
    nextTimerId: null
  };
  const scenes = ["shokyu", "chukyu", "jokyu", "jokyu", "shinkyu"];
  band.playScene(versusGame.mode === "ai" ? scenes[versusGame.aiLevel - 1] : "chukyu", true);
  show("screen-versus-game");
  renderVersusQuestion();
}
function versusQuestion() {
  const index = versusGame.state.index;
  while (versusGame.questions.length <= index) {
    const pool = L.allFormulas().filter(f =>
      !versusGame.questions.length || f.key !== versusGame.questions[versusGame.questions.length - 1].key);
    versusGame.questions.push(L.shuffle(pool)[0]);
  }
  return versusGame.questions[index];
}
function renderVersusPlayer(index) {
  const player = versusGame.players[index];
  const el = $("versusPlayer" + index);
  el.className = "versus-player player" + index +
    (versusGame.state.locked[index] ? " locked" : "");
  const thinking = player.isAI
    ? "<div class='versus-thinking' id='versusThinking" + index + "'>AIそうたろうは かんがえ中…</div>"
    : "<div class='versus-thinking' id='versusThinking" + index + "'></div>";
  el.innerHTML =
    "<div class='versus-player-head'>" + versusFaceHtml(player) +
      "<span>" + escapeHtml(player.name) + "</span>" +
      "<span class='score' id='versusScore" + index + "'>" + versusGame.state.scores[index] + "てん</span>" +
    "</div>" + thinking +
    "<div class='versus-choices'>" +
      versusGame.choicesByPlayer[index].map(v =>
        "<button type='button' class='versus-choice' data-versus-player='" + index +
        "' data-versus-value='" + v + "'" + (player.isAI ? " disabled" : "") + ">" + v + "</button>"
      ).join("") +
    "</div>";
  el.querySelectorAll(".versus-choice").forEach(b => {
    b.onclick = () => submitVersusChoice(index, Number(b.dataset.versusValue), b);
  });
}
function renderVersusQuestion() {
  const q = versusQuestion();
  const baseChoices = L.makeChoices(q, 3);
  versusGame.choicesByPlayer = [L.shuffle(baseChoices), L.shuffle(baseChoices)];
  versusGame.questionResolved = false;
  $("versusQuestion").textContent = q.a + " × " + q.b + " = ?";
  $("versusProgress").textContent = versusGame.state.suddenDeath
    ? "サドンデス！"
    : (versusGame.state.index + 1) + " / 10 もんめ";
  $("versusModeLabel").textContent = versusGame.mode === "ai"
    ? "AIそうたろう レベル" + versusGame.aiLevel
    : "ふたりで たいせん";
  $("versusFeedback").textContent = versusGame.state.suddenDeath
    ? "つぎに せいかいした人の かち！"
    : "さきに せいかいした人が 1てん！";
  renderVersusPlayer(0);
  renderVersusPlayer(1);
  versusGame.questionStartAt = performance.now();
  if (versusGame.mode === "ai") {
    const delay = L.aiDelayMs(versusGame.aiLevel);
    versusGame.aiTimerId = setTimeout(answerVersusAI, delay);
  }
}
function markVersusCorrect(q) {
  document.querySelectorAll(".versus-choice").forEach(b => {
    b.disabled = true;
    if (Number(b.dataset.versusValue) === q.ans) b.classList.add("correct");
  });
}
function scheduleVersusNext() {
  versusGame.nextTimerId = setTimeout(() => {
    if (!versusGame) return;
    if (versusGame.state.finished) showVersusResult();
    else renderVersusQuestion();
  }, 1150);
}
function submitVersusChoice(playerIndex, value, button) {
  if (!versusGame || versusGame.questionResolved || versusGame.state.finished) return;
  const q = versusQuestion();
  const elapsed = performance.now() - versusGame.questionStartAt;
  const result = L.submitVersusAnswer(versusGame.state, playerIndex, q, value, elapsed);
  if (!result.accepted) return;
  const player = versusGame.players[playerIndex];
  if (button) button.classList.add(result.ok ? "correct" : "wrong");
  if (result.ok) {
    versusGame.questionResolved = true;
    if (versusGame.aiTimerId) clearTimeout(versusGame.aiTimerId);
    versusGame.aiTimerId = null;
    markVersusCorrect(q);
    $("versusPlayer" + playerIndex).classList.add("winner-flash");
    $("versusScore" + playerIndex).textContent = versusGame.state.scores[playerIndex] + "てん";
    $("versusFeedback").textContent = player.name + "が せいかい！ 1てん！";
    band.sfxCoin();
    scheduleVersusNext();
  } else {
    $("versusPlayer" + playerIndex).classList.add("locked");
    $("versusPlayer" + playerIndex).querySelectorAll(".versus-choice").forEach(b => { b.disabled = true; });
    const thinking = $("versusThinking" + playerIndex);
    if (thinking) thinking.textContent = player.isAI ? "AIそうたろうは まちがえた！" : "まちがえた！あいての チャンス！";
    band.sfxWrong();
    if (result.questionResolved) {
      versusGame.questionResolved = true;
      if (versusGame.aiTimerId) clearTimeout(versusGame.aiTimerId);
      versusGame.aiTimerId = null;
      markVersusCorrect(q);
      $("versusFeedback").textContent = "ふたりとも まちがえた！こたえは " + q.ans + "だよ。";
      scheduleVersusNext();
    } else {
      $("versusFeedback").textContent = player.name + "は まちがえた！あいての チャンス！";
    }
  }
}
function answerVersusAI() {
  if (!versusGame || versusGame.mode !== "ai" || versusGame.questionResolved) return;
  const q = versusQuestion();
  const choices = versusGame.choicesByPlayer[0];
  const value = L.aiWillAnswerCorrect(versusGame.aiLevel)
    ? q.ans
    : choices.find(v => v !== q.ans);
  const button = document.querySelector(
    "#versusPlayer0 .versus-choice[data-versus-value='" + value + "']");
  submitVersusChoice(0, value, button);
}
$("btn-versus-quit").onclick = () => {
  stopVersusTimers();
  stopVersusVoice();
  versusGame = null;
  goHome();
};

function versusCelebrationHtml(challengerWonAI) {
  if (!challengerWonAI) return "";
  if (versusGame.aiLevel === 5) {
    return "<div class='celebration-stage' aria-label='ロケット発射'>" +
      "<div class='stars'>★　✦　★　✦　★<br>✦　★　✦　★　✦</div>" +
      "<div class='rocket'>🚀</div><div class='rocket-flame'>🔥</div></div>" +
      "<div class='result-msg'>さいきょうの AIそうたろうに かてた！<br>ロケット はっしゃ！</div>";
  }
  if (versusGame.aiLevel === 4) {
    return "<div class='celebration-stage' aria-label='大輪の花火'>" +
      "<div class='star-shower'>🎆 ✨ 🎇</div></div>" +
      "<div class='result-msg'>レベル4に しょうり！<br>大輪の 花火だ！</div>";
  }
  if (versusGame.aiLevel === 3) {
    return "<div class='celebration-stage' aria-label='風船の祝い'>" +
      "<span class='balloon' style='left:12%;animation-delay:0s;'>🎈</span>" +
      "<span class='balloon' style='left:38%;animation-delay:.35s;'>🎈</span>" +
      "<span class='balloon' style='left:64%;animation-delay:.7s;'>🎈</span>" +
      "<span class='balloon' style='left:84%;animation-delay:1.05s;'>🎈</span></div>" +
      "<div class='result-msg'>レベル3に しょうり！<br>ふうせんで おいわいだ！</div>";
  }
  if (versusGame.aiLevel === 2) {
    return "<div class='celebration-stage' aria-label='星の祝い'>" +
      "<div class='star-shower'>⭐ 🌟 ⭐</div></div>" +
      "<div class='result-msg'>レベル2に しょうり！<br>ほしが きらきら！</div>";
  }
  return "<div class='result-msg'>レベル1に しょうり！</div>";
}
function showVersusResult() {
  stopVersusTimers();
  const winnerIndex = versusGame.state.winnerIndex;
  const loserIndex = winnerIndex === 0 ? 1 : 0;
  const winner = versusGame.players[winnerIndex];
  const loser = versusGame.players[loserIndex];
  const challengerWonAI = versusGame.mode === "ai" && winnerIndex === 1;
  const panel = $("resultPanel");
  show("screen-result");
  if (challengerWonAI || versusGame.mode === "two") {
    band.fanfare(challengerWonAI && versusGame.aiLevel >= 4);
    band.sfxChest();
  } else {
    band.playScene("encourage", true);
  }
  panel.innerHTML =
    versusCelebrationHtml(challengerWonAI) +
    "<div class='result-msg'>" + escapeHtml(winner.name) + "の かち！</div>" +
    "<img class='versus-trophy' src='" + LEVELS.jokyu.img + "' alt='トロフィー'>" +
    "<div class='result-sub'>" + escapeHtml(winner.name) + "に トロフィーを あげます！<br>" +
      versusGame.state.scores[0] + " たい " + versusGame.state.scores[1] + "</div>" +
    "<div class='versus-result-players'>" +
      versusGame.players.map((player, i) =>
        "<div class='versus-result-card" + (i === winnerIndex ? " winner" : "") + "'>" +
          versusFaceHtml(player) +
          "<div class='name'>" + escapeHtml(player.name) + "</div>" +
          "<div class='score'>" + versusGame.state.scores[i] + "てん</div>" +
          "<div>" + (i === winnerIndex ? "🏆 かち" : "よく がんばったね") + "</div>" +
        "</div>").join("") +
    "</div>" +
    "<div class='versus-speech'>" + escapeHtml(winner.name) + "から " + escapeHtml(loser.name) + "へ<br>" +
      "「だいじょうぶ！よくがんばったね。<br>もっと練習してから、また挑戦してね。」</div>";
  if (challengerWonAI) {
    if (versusGame.aiLevel === 5) {
      confetti(true);
      fireworks();
      versusGame.nextTimerId = setTimeout(fireworks, 950);
    } else if (versusGame.aiLevel === 4) {
      confetti(true);
      fireworks();
      versusGame.nextTimerId = setTimeout(fireworks, 850);
    } else if (versusGame.aiLevel === 3) {
      confetti(true);
    } else {
      confetti(false);
    }
  } else if (versusGame.mode === "two") {
    confetti(true);
  }
  playVersusVoice();
  const btns = [];
  btns.push(["もういちど たいせん", "orange", () => startVersusGame()]);
  btns.push(["なまえ・つよさを かえる", "", () => openVersusSetup(versusGame.mode)]);
  btns.push(["ホームに もどる", "gray", () => { versusGame = null; goHome(); }]);
  panel.appendChild(resultButtons(btns));
}

/* ===== ゲーム進行 ===== */
let round = null;
let tenSecondAudio = null;
function stopTenSecondAnnouncement() {
  if (round && round.tenSecondNoticeId) {
    clearTimeout(round.tenSecondNoticeId);
    round.tenSecondNoticeId = null;
  }
  $("tenSecondNotice").style.display = "none";
  if (tenSecondAudio) {
    try { tenSecondAudio.pause(); } catch (e) {}
    tenSecondAudio = null;
    band.duck(false);
  }
}
function announceTenSeconds() {
  const notice = $("tenSecondNotice");
  notice.style.display = "block";
  if (round) {
    round.tenSecondNoticeId = setTimeout(() => {
      notice.style.display = "none";
      if (round) round.tenSecondNoticeId = null;
    }, 4500);
  }
  if (!store.settings.voice) return;
  band.duck(true);
  const done = () => { tenSecondAudio = null; band.duck(false); };
  try {
    tenSecondAudio = new Audio("voice-10byou.mp3");
    tenSecondAudio.onended = done;
    tenSecondAudio.onerror = () => { fallbackSpeak("残り10秒！でも、焦らなくていいよっ！！"); done(); };
    const pr = tenSecondAudio.play();
    if (pr && pr.catch) pr.catch(() => { fallbackSpeak("残り10秒！でも、焦らなくていいよっ！！"); done(); });
  } catch (e) {
    fallbackSpeak("残り10秒！でも、焦らなくていいよっ！！");
    done();
  }
}
function stopRoundTimers() {
  if (round && round.timerId) clearInterval(round.timerId);
  if (round && round.countdownId) clearInterval(round.countdownId);
  stopTenSecondAnnouncement();
}
function buildBridge(el, total, built, fixedFrom) {
  el.innerHTML = "";
  for (let i = 0; i < total; i++) {
    const d = document.createElement("div");
    d.className = "block" + (i < built ? " built" : "") +
      (fixedFrom !== undefined && i >= fixedFrom && i < built ? " fixed" : "");
    el.appendChild(d);
  }
}
function heroPos(heroEl, built, total) {
  const pct = 6 + (built / total) * 84;
  heroEl.style.left = pct + "%";
}
function questionText(q) {
  return q.hole ? q.a + " × □ = " + q.product : q.a + " × " + q.b + " = ?";
}

function startRound(mode, level, practiceOpts) {
  band.ensure();
  stopTenSecondAnnouncement();
  const p = profile();
  let questions, choices;
  if (mode === "practice") {
    questions = practiceOpts.questions;
    choices = practiceOpts.choices;
  } else {
    questions = L.makeQuestions(level, p.history);
    choices = LEVELS[level].choices;
  }
  round = {
    mode: mode, level: level, questions: questions, choices: choices,
    progress: L.createProgress(questions.length),
    combo: 0, locked: true,
    inputValue: "", startAt: 0, elapsedMs: 0, timerId: null, countdownId: null,
    timeLimitMs: mode === "game" ? levelLimitMs(level) : null,
    lastRemainSec: mode === "game" ? levelLimitSec(level) : 0,
    announcedTenSeconds: false, tenSecondNoticeId: null,
    overtime: false, finished: false,
    roundId: "r" + Date.now(),
  };
  show("screen-game", mode === "game" ? level : null);
  $("hero").textContent = p.icon === "⭐" ? "🧒" : p.icon;
  buildBridge($("bridge"), questions.length, 0);
  heroPos($("hero"), 0, questions.length);
  $("hero").classList.add("stepping");
  $("feedback").textContent = "";
  $("combo").textContent = "";
  band.playScene(mode === "game" ? LEVELS[level].scene : "shokyu", true);

  if (mode === "practice") {
    $("timerText").textContent = "れんしゅう中（じかんは むげんだい）";
    $("timerBar").style.width = "100%";
    $("timerBar").className = "";
    round.locked = false;
    renderQuestion();
    return;
  }
  $("timerText").textContent = "のこり " + levelLimitSec(level) + "びょう";
  $("timerBar").style.width = "100%";
  $("timerBar").className = "";
  // カウントダウン 3,2,1
  $("questionArea").style.display = "none";
  const cd = $("countdown");
  cd.style.display = "block";
  let n = 3;
  cd.textContent = n;
  band.countdownTick(false);
  round.countdownId = setInterval(() => {
    n--;
    if (n > 0) { cd.textContent = n; band.countdownTick(false); }
    else if (n === 0) { cd.textContent = "スタート！"; band.countdownTick(true); }
    else {
      clearInterval(round.countdownId);
      cd.style.display = "none";
      $("questionArea").style.display = "block";
      round.locked = false;
      round.startAt = performance.now();
      round.timerId = setInterval(tickTimer, 50);
      tickTimer();
      renderQuestion();
    }
  }, 650);
}
function tickTimer() {
  if (!round || round.finished) return;
  const elapsed = performance.now() - round.startAt;
  const remain = L.remainSeconds(elapsed, round.level);
  const bar = $("timerBar"), txt = $("timerText");
  if (elapsed <= round.timeLimitMs) {
    bar.style.width = Math.max(0, (1 - elapsed / round.timeLimitMs) * 100) + "%";
    bar.className = remain <= 10 ? "warn" : "";
    txt.textContent = "のこり " + remain + "びょう";
    if (remain <= 10) {
      band.strongDrums = true;
      if (!round.announcedTenSeconds) {
        round.announcedTenSeconds = true;
        announceTenSeconds();
      }
      if (remain !== round.lastRemainSec && remain > 0) band.countdownTick(remain === 1);
    }
  } else {
    bar.style.width = "100%";
    bar.className = "over";
    txt.textContent = "ここからは ゆっくりで いいよ（" + Math.floor(elapsed / 1000) + "びょう）";
    if (!round.overtime) {
      round.overtime = true;
      band.strongDrums = false;
      band.playScene("encourage", false);
    }
  }
  round.lastRemainSec = remain;
}
function renderQuestion() {
  const q = round.questions[round.progress.index];
  round.locked = false;
  round.inputValue = "";
  $("progressText").textContent =
    (round.progress.index + 1) + " / " + round.questions.length + " もんめ";
  $("question").textContent = questionText(q);
  const fb = $("feedback");
  if (round.progress.currentAttempts > 0) {
    fb.textContent = "もういちど チャレンジ！";
    fb.className = "ok";
  } else {
    fb.textContent = "";
    fb.className = "";
  }
  renderAnswerArea($("answerArea"), q, round.choices, v => judge(v));
}
function renderAnswerArea(area, q, choices, onAnswer) {
  area.innerHTML = "";
  if (choices > 0) {
    const div = document.createElement("div");
    div.className = "choices " + (choices === 3 ? "c3" : "c5");
    L.makeChoices(q, choices).forEach(v => {
      const b = document.createElement("button");
      b.className = "choice";
      b.textContent = v;
      b.onclick = () => {
        if (round && round.locked) return;
        if (round) round.locked = true;
        b.classList.add(v === q.ans ? "correct" : "wrong");
        div.querySelectorAll(".choice").forEach(x => {
          x.disabled = true;
          if (Number(x.textContent) === q.ans) x.classList.add("correct");
        });
        onAnswer(v);
      };
      div.appendChild(b);
    });
    area.appendChild(div);
  } else {
    const box = document.createElement("div");
    box.id = "answerBox";
    box.setAttribute("aria-label", "こたえ");
    area.appendChild(box);
    const pad = document.createElement("div");
    pad.className = "keypad";
    ["7","8","9","4","5","6","1","2","3","けす","0","こたえる"].forEach(k => {
      const b = document.createElement("button");
      b.className = "key" + (k === "こたえる" ? " enter" : k === "けす" ? " clear" : "");
      b.textContent = k;
      b.onclick = () => pressKey(k, q, onAnswer);
      pad.appendChild(b);
    });
    area.appendChild(pad);
  }
}
function pressKey(k, q, onAnswer) {
  if (round && round.locked) return;
  const box = $("answerBox");
  if (k === "けす") {
    round.inputValue = round.inputValue.slice(0, -1);
  } else if (k === "こたえる") {
    if (round.inputValue === "") return;
    round.locked = true;
    onAnswer(Number(round.inputValue));
    return;
  } else if (round.inputValue.length < 2) {
    round.inputValue += k;
  }
  if (box) box.textContent = round.inputValue;
}
document.addEventListener("keydown", e => {
  if (!round || round.locked || round.choices !== 0) return;
  if (!$("screen-game").classList.contains("active")) return;
  const q = round.questions[round.progress.index];
  if (!q) return;
  const onAnswer = v => judge(v);
  if (/^[0-9]$/.test(e.key)) pressKey(e.key, q, onAnswer);
  else if (e.key === "Backspace") pressKey("けす", q, onAnswer);
  else if (e.key === "Enter") pressKey("こたえる", q, onAnswer);
});

function recordAnswer(q, ok, selfCounted) {
  const p = profile();
  const h = p.history[q.key] || { wrong: 0, correct: 0, streak: 0 };
  if (ok) { h.correct++; h.streak++; } else { h.wrong++; h.streak = 0; }
  p.history[q.key] = h;
  const z = p.zukan[q.key] || { self: 0, review: 0, attempted: false };
  z.attempted = true;
  if (ok && selfCounted) z.self++;
  p.zukan[q.key] = z;
}
function judge(v) {
  const q = round.questions[round.progress.index];
  const res = L.submitAnswer(round.progress, q, v);
  if (!res.accepted) return; // 終了後の二重採点防止
  const p = profile();
  // 履歴・図鑑は初回解答で記録。再挑戦の正解は自力正解に数えない
  if (res.firstTry) {
    recordAnswer(q, res.ok, res.ok);
  } else if (res.ok) {
    const z = p.zukan[q.key] || { self: 0, review: 0, attempted: true };
    z.review++; p.zukan[q.key] = z;
    p.hintFixedTotal++;
  }
  const fb = $("feedback");
  if (res.ok) {
    if (res.finished && round.mode === "game") {
      round.elapsedMs = performance.now() - round.startAt;
    }
    round.combo++;
    fb.textContent = res.firstTry ? "⭕ せいかい！" : "⭕ せいかい！ ヒントで なおせたね！";
    fb.className = "ok";
    band.sfxCoin();
    band.setCombo(round.combo);
    buildBridge($("bridge"), round.questions.length, round.progress.solved);
    heroPos($("hero"), round.progress.solved, round.questions.length);
    const hero = $("hero");
    hero.classList.remove("jumping"); void hero.offsetWidth; hero.classList.add("jumping");
    $("combo").textContent = round.combo >= 2 ? "🔥 " + round.combo + "れんぞく せいかい！" : "";
    saveStore();
    setTimeout(() => {
      if (!round || round.finished) return;
      if (res.finished) {
        finishRound();
      } else {
        if (round.progress.index === round.questions.length - 1 &&
            round.mode === "game" && !round.overtime) {
          band.strongDrums = true; // 最後の問題の盛り上がり
        }
        renderQuestion();
      }
    }, 500);
  } else {
    round.combo = 0;
    band.setCombo(0); // コンボはリセット、楽器は残る
    fb.textContent = "❌ おしい！ ヒントを 見てみよう";
    fb.className = "ng";
    $("combo").textContent = "";
    band.sfxWrong();
    saveStore();
    // タイマーは止めず、その場でヒントを表示する
    setTimeout(() => { if (round && !round.finished) showHint(q, v); }, 750);
  }
}

/* その場でヒント表示（読み方・考え方・ブロック図）。タイマーは進み続ける。 */
function showHint(q, myAnswer) {
  const lines = L.tipText(q.a, q.b);
  const area = $("answerArea");
  area.innerHTML =
    "<div class='hint-panel'>" +
      "<div class='hint-title'>💡 ヒントだよ！</div>" +
      (q.hole ? "<p style='text-align:center;font-weight:bold;'>あなあき問題だね。もとの式で考えよう。</p>" : "") +
      "<div class='review-q'>" + q.a + " × " + q.b + " = " + (q.a * q.b) + "</div>" +
      "<div class='review-answers'>" +
        "<div class='mine'>じぶんの こたえ<span class='num'>" + myAnswer + "</span></div>" +
        "<div class='right'>ただしい こたえ<span class='num'>" + (q.hole ? q.b : q.ans) + "</span></div>" +
      "</div>" +
      diagramHtml(q.a, q.b) +
      "<div class='tip'><span class='yomi'>" + lines[0] + "</span>" +
        lines.slice(1).join("<br>") + "</div>" +
      "<button class='btn' id='btn-hint-retry'>もういちど チャレンジ</button>" +
    "</div>";
  $("feedback").textContent = "";
  $("btn-hint-retry").onclick = () => renderQuestion();
}
$("btn-quit").onclick = () => { stopRoundTimers(); band.stopAll(); round = null; goHome(); };

function finishRound() {
  round.finished = true;
  stopRoundTimers();
  $("hero").classList.remove("stepping");
  const p = profile();

  if (round.mode === "practice") {
    showPracticeResult();
    return;
  }

  const prog = round.progress;
  const result = L.judgeRound(prog.solved, round.elapsedMs, prog.wrongCount, round.level);
  const prev = p.lastResult && p.lastResult.level === round.level ? p.lastResult : null;
  p.attempts.unshift({
    date: todayStr(), level: round.level, timeMs: Math.round(round.elapsedMs),
    correct: prog.firstTryCorrect, hintFixed: prog.hintFixed,
    wrongCount: prog.wrongCount,
  });
  p.attempts = p.attempts.slice(0, 50);
  p.lastResult = { level: round.level, timeMs: Math.round(round.elapsedMs),
                   correct: prog.firstTryCorrect };
  round.result = result;
  round.prevResult = prev;

  if (result.passed) {
    const wasCleared = p.cleared[round.level];
    p.cleared[round.level] = true;
    const previousBests = validBests(p, round.level);
    const prevBest = previousBests.length
      ? Math.min(...previousBests.map(x => x.timeMs)) : Infinity;
    round.isNewRecord = round.elapsedMs < prevBest;
    previousBests.push({ timeMs: Math.round(round.elapsedMs), date: todayStr() });
    p.bests[round.level] = L.topRecords(previousBests, 3);
    if (round.level === "jokyu" && !p.cert) {
      p.cert = { date: todayStr(), timeMs: Math.round(round.elapsedMs) };
      round.certIssued = true;
    }
    round.firstClear = !wasCleared;
    if (round.level === "shinkyu" && round.firstClear) round.titleAwarded = "九九名人";
  }
  // ダイヤは合格時のみ1個（ヒントで直しても増えない）
  round.diamondEarned = L.diamondForRound(result.passed);
  p.diamonds += round.diamondEarned;
  saveStore();
  showResult();
}

/* ===== 結果と合格演出 ===== */
let voiceAudio = null;
function playVoice(level) {
  if (!store.settings.voice) return;
  const lv = LEVELS[level];
  band.duck(true);
  const done = () => band.duck(false);
  try {
    voiceAudio = new Audio(lv.voice);
    voiceAudio.onended = done;
    voiceAudio.onerror = () => { fallbackSpeak(lv.voiceText); done(); };
    const pr = voiceAudio.play();
    if (pr && pr.catch) pr.catch(() => { fallbackSpeak(lv.voiceText); done(); });
  } catch (e) { fallbackSpeak(lv.voiceText); done(); }
}
function fallbackSpeak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP"; u.rate = 1.05; u.pitch = 1.3;
    speechSynthesis.speak(u);
  } catch (e) {}
}
function resultButtons(buttons) {
  const wrap = document.createElement("div");
  buttons.forEach(([label, cls, fn]) => {
    const b = document.createElement("button");
    b.className = "btn " + (cls || "");
    b.innerHTML = label;
    b.onclick = fn;
    wrap.appendChild(b);
  });
  return wrap;
}
function statsHtml() {
  const prev = round.prevResult;
  let change = "";
  if (prev) {
    const diff = (round.elapsedMs - prev.timeMs) / 1000;
    change = "<br>まえの タイム：" + fmtSec(prev.timeMs) + "（" +
      (diff <= 0 ? Math.abs(diff).toFixed(1) + "びょう はやくなった！" :
                   diff.toFixed(1) + "びょう おそくなった") + "）";
  }
  const prog = round.progress;
  return "タイム：" + fmtSec(round.elapsedMs) +
    "<br>まちがえた回数：" + prog.wrongCount + "回（" + prog.wrongQuestions + "もん）" +
    (prog.wrongCount === 0 ? " ノーミス！" : "") + change;
}
function showResult() {
  const lv = LEVELS[round.level];
  const panel = $("resultPanel");
  show("screen-result", round.level);
  if (round.result.passed) {
    band.fanfare(round.level === "jokyu" || round.level === "shinkyu");
    band.sfxChest();
    panel.innerHTML =
      (round.titleAwarded
        ? "<div class='title-award'>🏆 称号を授与します！<span class='title-name'>" +
          round.titleAwarded + "</span>神級をクリアしました！</div>"
        : "") +
      "<div class='chest'>🎁</div>" +
      "<img class='bigimg " + lv.bounce + (round.level === "jokyu" ? " gold-glow" : "") +
        "' src='" + lv.img + "' alt=''>" +
      "<div class='result-msg'>" + lv.msgHtml + "</div>" +
      "<div class='result-sub'>" + statsHtml() +
      "<br>てにいれた：" + lv.medal + " ／ 💎ダイヤ1こ" +
      (round.isNewRecord ? "<br>🎉 <b>じこベスト こうしん！</b>" : "") +
      (round.certIssued ? "<br>📜 九九達人認定証を もらったよ！" : "") +
      (round.level === "jokyu" && round.firstClear ? "<br>⭐ かくしステージ「かみきゅう」が あらわれた！" : "") +
      "</div>";
    confetti(round.level === "shinkyu");
    if (round.level === "shinkyu") fireworks();
    playVoice(round.level);
    const btns = [];
    if (lv.next) btns.push([LEVELS[lv.next].name + "に チャレンジ！", "orange",
      () => startRound("game", lv.next)]);
    if (round.certIssued) btns.push(["📜 にんていしょうを 見る", "purple", () => renderCert()]);
    btns.push(["おなじ きゅうに もういちど", "", () => startRound("game", round.level)]);
    btns.push(["ホームに もどる", "gray", goHome]);
    panel.appendChild(resultButtons(btns));
  } else {
    band.playScene("encourage", true);
    panel.innerHTML =
      "<img class='bigimg' src='gakkari.jpg' alt=''>" +
      "<div class='result-msg'>ぜんぶ できたね！<br>つぎは " + levelLimitSec(round.level) + "びょうに ちょうせん！</div>" +
      "<div class='result-sub'>" + statsHtml() + "</div>";
    const btns = [];
    btns.push(["おなじ きゅうに もういちど", "", () => startRound("game", round.level)]);
    btns.push(["ホームに もどる", "gray", goHome]);
    panel.appendChild(resultButtons(btns));
  }
}
function showPracticeResult() {
  const panel = $("resultPanel");
  show("screen-result");
  band.playScene("encourage", true);
  const prog = round.progress;
  panel.innerHTML =
    "<img class='bigimg " + (prog.wrongCount === 0 ? "bounce-big" : "bounce-small") +
      "' src='banzai.jpg' alt=''>" +
    "<div class='result-msg'>" +
      (prog.wrongCount === 0 ? "れんしゅう ぜんぶ せいかい！" : "れんしゅう ぜんぶ できたね！") +
    "</div><div class='result-sub'>もんだい：" + round.questions.length + "もん" +
    "<br>まちがえた回数：" + prog.wrongCount + "回（" + prog.wrongQuestions + "もん）" +
    (prog.wrongCount === 0 ? " ノーミス！" : "") + "</div>";
  confetti(false);
  const btns = [];
  btns.push(["もういちど れんしゅう", "", () => { renderPractice(); show("screen-practice"); }]);
  btns.push(["ホームに もどる", "gray", goHome]);
  panel.appendChild(resultButtons(btns));
}

/* ===== ヒントのブロック図 ===== */
function diagramHtml(a, b) {
  const d = L.diagramData(a, b);
  let html = "<div class='diagram' aria-hidden='true'>";
  d.groups.forEach(g => {
    html += "<div class='group' style='grid-template-columns:repeat(" + a + ",auto);'>";
    for (let i = 0; i < g.count * g.perGroup; i++) {
      html += "<div class='cell c" + g.color + "'></div>";
    }
    html += "</div>";
  });
  return html + "</div>";
}

/* ===== 練習 ===== */
const practiceState = { dans: new Set([7]), order: "junban", choices: 3 };
function renderPractice() {
  const grid = $("danGrid");
  grid.innerHTML = "";
  for (let d = 1; d <= 9; d++) {
    const b = document.createElement("button");
    b.textContent = d + "の段";
    b.className = practiceState.dans.has(d) ? "on" : "";
    b.onclick = () => {
      if (practiceState.dans.has(d)) practiceState.dans.delete(d);
      else practiceState.dans.add(d);
      renderPractice();
    };
    grid.appendChild(b);
  }
  $("practiceOrder").classList.toggle("on", practiceState.order === "junban");
  $("practiceRandom").classList.toggle("on", practiceState.order === "random");
  $("practiceChoice").classList.toggle("on", practiceState.choices === 3);
  $("practiceInput").classList.toggle("on", practiceState.choices === 0);
}
$("practiceOrder").onclick = () => { practiceState.order = "junban"; renderPractice(); };
$("practiceRandom").onclick = () => { practiceState.order = "random"; renderPractice(); };
$("practiceChoice").onclick = () => { practiceState.choices = 3; renderPractice(); };
$("practiceInput").onclick = () => { practiceState.choices = 0; renderPractice(); };
$("btn-practice-start").onclick = () => {
  if (practiceState.dans.size === 0) return;
  let qs = [];
  practiceState.dans.forEach(d => {
    for (let b = 1; b <= 9; b++) qs.push({ a: d, b: b, ans: d * b, product: d * b, key: d + "x" + b, hole: false });
  });
  if (practiceState.dans.size === 1) {
    if (practiceState.order === "random") qs = L.shuffle(qs);
  } else {
    qs = L.shuffle(qs).slice(0, 10);
  }
  startRound("practice", "shokyu", { questions: qs, choices: practiceState.choices });
};

/* ===== 図鑑 ===== */
function renderZukan() {
  const p = profile();
  const grid = $("zukanGrid");
  grid.innerHTML = "";
  let mastered = 0;
  for (let a = 1; a <= 9; a++) {
    for (let b = 1; b <= 9; b++) {
      const z = p.zukan[a + "x" + b] || { self: 0, attempted: false };
      const state = L.zukanState(z.self, z.attempted);
      if (state === 4) mastered++;
      const icons = ["⬜","🟨","🟫","🟩","💎"];
      const cell = document.createElement("div");
      cell.className = "z s" + state;
      cell.innerHTML = "<span>" + a + "×" + b + "</span><span class='ans'>" +
        (state === 0 ? "?" : a * b) + "</span><span>" + icons[state] + "</span>";
      grid.appendChild(cell);
    }
  }
  $("zukanSummary").textContent = "ダイヤに なった式：" + mastered + " / 81式";
}

/* ===== 家 ===== */
function renderHouse() {
  const p = profile();
  $("houseDiamonds").textContent = "💎 ダイヤ " + p.diamonds + "こ";
  const eq = p.house.equipped;
  const viewOf = slot => {
    const item = SHOP.find(i => i.id === eq[slot]);
    return item ? item.view : "";
  };
  $("houseView").innerHTML =
    (viewOf("roof") || "　") + "<br>" +
    "🧱" + (viewOf("window") || "⬜") + "🏠" + (viewOf("door") || "⬜") + "🧱<br>" +
    (viewOf("garden") || "🌱🌱🌱");
  const list = $("shopList");
  list.innerHTML = "";
  SHOP.forEach(item => {
    const owned = p.house.owned.includes(item.id);
    const equipped = eq[item.slot] === item.id;
    const row = document.createElement("div");
    row.className = "shop-item";
    row.innerHTML = "<span class='grow'>" + item.name + "<br><small>💎" + item.price + "こ</small></span>";
    const b = document.createElement("button");
    if (equipped) { b.textContent = "つけている"; b.className = "equipped"; b.disabled = true; }
    else if (owned) { b.textContent = "つけかえる"; }
    else { b.textContent = "かう"; b.disabled = p.diamonds < item.price; }
    b.onclick = () => {
      if (!owned) {
        if (p.diamonds < item.price) return;
        p.diamonds -= item.price;
        p.house.owned.push(item.id);
        band.sfxDiamond();
      }
      p.house.equipped[item.slot] = item.id;
      saveStore();
      renderHouse();
    };
    row.appendChild(b);
    list.appendChild(row);
  });
}

/* ===== 記録・保護者・認定証 ===== */
function renderRecords() {
  const p = profile();
  let html = "<table class='best-table'><tr><th>級</th><th>1い</th><th>2い</th><th>3い</th></tr>";
  LEVEL_ORDER.forEach(lv => {
    const top = L.topRecords(validBests(p, lv), 3);
    html += "<tr><th>" + LEVELS[lv].kanji + "</th>" +
      [0,1,2].map(i => "<td>" + (top[i] ? fmtSec(top[i].timeMs) : "―") + "</td>").join("") + "</tr>";
  });
  $("recordsBest").innerHTML = html + "</table>";
  const titles = profileTitles(p);
  $("certArea").innerHTML =
    "<p style='font-weight:bold;line-height:1.8;margin:10px 0;'>🏆 称号：" +
    (titles.length ? titles.join(" ／ ") : "まだありません") +
    "<br>⏱️ 秒数×レベルチャレンジ：" + L.challengeClearedCount(p.challengeClears) + " / 9 クリア</p>" +
    (p.cert ? "<button class='btn purple' id='btn-view-cert'>📜 九九達人認定証を 見る</button>" : "");
  if (p.cert) $("btn-view-cert").onclick = renderCert;

  const weak = Object.entries(p.history)
    .filter(([, h]) => h.wrong > 0)
    .sort((x, y) => y[1].wrong - x[1].wrong).slice(0, 5);
  const danWrong = {};
  Object.entries(p.history).forEach(([key, h]) => {
    const dan = key.split("x")[0];
    danWrong[dan] = (danWrong[dan] || 0) + h.wrong;
  });
  const suggestDan = Object.entries(danWrong).sort((x, y) => y[1] - x[1])[0];
  let info = "";
  if (p.attempts.length === 0) {
    info = "<p>まだ挑戦の記録がありません。</p>";
  } else {
    info = "<table class='parent-table'><tr><th>日付</th><th>級</th><th>時間</th><th>初回正答</th><th>ヒントで直した数</th></tr>" +
      p.attempts.slice(0, 10).map(a =>
        "<tr><td>" + a.date + "</td><td>" + LEVELS[a.level].kanji + "</td><td>" +
        fmtSec(a.timeMs) + "</td><td>" + a.correct + "/10</td><td>" +
        (a.hintFixed !== undefined ? a.hintFixed : (a.reviewFixed || 0)) + "</td></tr>"
      ).join("") + "</table>";
  }
  info += "<p style='line-height:1.9;margin-top:10px;'>" +
    "苦手な式：" + (weak.length ? weak.map(([k, h]) => k.replace("x", "×") + "（誤答" + h.wrong + "回）").join("、") : "まだありません") + "<br>" +
    "ヒントで直せた合計：" + (p.hintFixedTotal || 0) + "問<br>" +
    (suggestDan && suggestDan[1] > 0
      ? "次に練習するとよい段：<b>" + suggestDan[0] + "の段</b>（誤答" + suggestDan[1] + "回）"
      : "次に練習するとよい段：今の調子で大丈夫です") + "</p>";
  $("parentInfo").innerHTML = info;
}
$("btn-delete-record").onclick = () => {
  const p = profile();
  if (!confirm("「" + p.nickname + "」の記録（進度・タイム・図鑑・ダイヤ・家）をすべて消します。よろしいですか？")) return;
  if (!confirm("本当に消しますか？ この操作は取り消せません。")) return;
  const idx = store.profiles.findIndex(x => x.id === p.id);
  const fresh = newProfile(p.nickname, p.icon);
  store.profiles[idx] = fresh;
  store.currentId = fresh.id;
  saveStore();
  goHome();
};
function renderCert() {
  const p = profile();
  if (!p.cert) return;
  $("certificate").innerHTML =
    "<h2>九九達人認定証</h2>" +
    "<div class='cert-name'>" + p.icon + " " + escapeHtml(p.nickname) + " さん</div>" +
    "<p>あなたは 九九の 上級に 合格し、<br>九九の 達人と 認定されました。</p>" +
    "<p>タイム：" + fmtSec(p.cert.timeMs) + "<br>日付：" + p.cert.date + "</p>" +
    "<p style='margin-top:16px;'>🏆 " + CONFIG.title + " 🏆</p>";
  show("screen-cert");
}
$("btn-print-cert").onclick = () => window.print();

/* ===== 音設定 ===== */
function renderSettings() {
  const s = store.settings;
  $("setBgmOn").className = s.bgm ? "on" : "";
  $("setBgmOff").className = s.bgm ? "" : "on";
  $("setSfxOn").className = s.sfx ? "on" : "";
  $("setSfxOff").className = s.sfx ? "" : "on";
  $("setVoiceOn").className = s.voice ? "on" : "";
  $("setVoiceOff").className = s.voice ? "" : "on";
}
function applySettings() {
  band.setEnabled(store.settings.bgm, store.settings.sfx);
  saveStore();
  renderSettings();
}
$("setBgmOn").onclick = () => { store.settings.bgm = true; applySettings(); band.playScene("home", true); };
$("setBgmOff").onclick = () => { store.settings.bgm = false; applySettings(); };
$("setSfxOn").onclick = () => { store.settings.sfx = true; applySettings(); band.sfxCoin(); };
$("setSfxOff").onclick = () => { store.settings.sfx = false; applySettings(); };
$("setVoiceOn").onclick = () => { store.settings.voice = true; applySettings(); };
$("setVoiceOff").onclick = () => { store.settings.voice = false; applySettings(); };

/* ===== 花吹雪・花火 ===== */
function confetti(grand) {
  if (reducedMotion) return;
  const cv = $("confetti"), ctx = cv.getContext("2d");
  cv.width = innerWidth; cv.height = innerHeight;
  const colors = ["#ff5c7a","#ffb03a","#7ac74f","#4db2ff","#c77dff","#fff176"];
  const parts = Array.from({ length: grand ? 260 : 160 }, () => ({
    x: Math.random() * cv.width, y: -30 - Math.random() * cv.height * 0.5,
    w: 7 + Math.random() * 8, h: 10 + Math.random() * 10,
    vy: 2.2 + Math.random() * 3.2, vx: -1.4 + Math.random() * 2.8,
    rot: Math.random() * Math.PI, vr: -0.12 + Math.random() * 0.24,
    c: colors[Math.floor(Math.random() * colors.length)]
  }));
  const t0 = performance.now();
  (function frame(now) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const p of parts) {
      p.y += p.vy; p.x += p.vx + Math.sin(now / 300 + p.rot) * 0.8; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (now - t0 < 4200) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, cv.width, cv.height);
  })(t0);
}
function fireworks() {
  if (reducedMotion) return;
  const cv = $("confetti"), ctx = cv.getContext("2d");
  cv.width = innerWidth; cv.height = innerHeight;
  const colors = ["#ffd93f","#ff5c7a","#4db2ff","#7ac74f","#c77dff"];
  let bursts = [];
  const launch = () => {
    const cx = cv.width * (0.2 + Math.random() * 0.6);
    const cy = cv.height * (0.15 + Math.random() * 0.35);
    const color = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2, sp = 2 + Math.random() * 3;
      bursts.push({ x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
                    life: 1, c: color });
    }
    band.firework();
  };
  launch();
  const launchId = setInterval(launch, 750);
  setTimeout(() => clearInterval(launchId), 3000);
  const t0 = performance.now();
  (function frame(now) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    bursts = bursts.filter(p => p.life > 0);
    for (const p of bursts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.045; p.life -= 0.014;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
    if (now - t0 < 4600) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, cv.width, cv.height);
  })(t0);
}


/* ===== 無操作1分でサウンド自動停止 ===== */
const IDLE_SOUND_MS = 60000;
let idleSoundTimer = null;
let soundStoppedByIdle = false;
function updateSoundIdleStatus() {
  const el = $("soundIdleStatus");
  if (el) {
    el.textContent = soundStoppedByIdle
      ? "いまは無操作のため音を止めています。画面をタップすると再開します。"
      : "1分間操作しないと、音は自動で止まります。画面をタップすると再開します。";
  }
}
function stopSoundForIdle() {
  soundStoppedByIdle = true;
  band.stopLoop();
  band.duck(false);
  [voiceAudio, tenSecondAudio, versusVoiceAudio].forEach(audio => {
    if (audio) { try { audio.pause(); } catch (e) {} }
  });
  voiceAudio = null;
  tenSecondAudio = null;
  versusVoiceAudio = null;
  try { speechSynthesis.cancel(); } catch (e) {}
  updateSoundIdleStatus();
}
function resumeSoundAfterIdle() {
  if (!soundStoppedByIdle) return;
  soundStoppedByIdle = false;
  band.ensure();
  if (store.settings.bgm && band.scene) band.playScene(band.scene, false);
  updateSoundIdleStatus();
}
function resetIdleSoundTimer() {
  if (idleSoundTimer) clearTimeout(idleSoundTimer);
  idleSoundTimer = setTimeout(stopSoundForIdle, IDLE_SOUND_MS);
}
function noteUserActivity() {
  resumeSoundAfterIdle();
  resetIdleSoundTimer();
}
["pointerdown", "touchstart", "mousedown", "keydown", "wheel"].forEach(type => {
  document.addEventListener(type, noteUserActivity, { passive: true });
});
resetIdleSoundTimer();
updateSoundIdleStatus();

/* ===== 初期化 ===== */
loadStore();
band.setEnabled(store.settings.bgm, store.settings.sfx);
renderHome();
document.addEventListener("pointerdown", function firstTap() {
  band.ensure();
  if (store.settings.bgm && !round) band.playScene("home", true);
  document.removeEventListener("pointerdown", firstTap);
});
