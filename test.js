/* そうたろうの九九クエスト ロジックテスト
   実行: node test.js */
"use strict";
const L = require("./logic.js");

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; }
  else { fail++; console.log("  NG: " + name); }
}
function section(name) { console.log("■ " + name); }

/* 決定的な疑似乱数（再現性のため） */
function seeded(seed) {
  let s = seed;
  return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

/* 1. 全81式の積と図の個数 */
section("全81式の積とブロック図");
const all = L.allFormulas();
ok(all.length === 81, "81式ある");
ok(new Set(all.map(f => f.key)).size === 81, "式の重複なし");
let diagramOk = true, tipOk = true;
for (const f of all) {
  if (f.ans !== f.a * f.b) diagramOk = false;
  const d = L.diagramData(f.a, f.b);
  if (d.totalBlocks !== f.ans) diagramOk = false;
  const groupSum = d.groups.reduce((s, g) => s + g.subtotal, 0);
  if (groupSum !== f.ans) diagramOk = false;
  const lines = L.tipText(f.a, f.b);
  if (!lines[0].includes(L.YOMI[f.a][f.b - 1])) tipOk = false;
  if (f.b > 5) {
    const expect = `${f.a}×5 は ${f.a * 5}。あと ${f.a} が ${f.b - 5}つで ${f.a * (f.b - 5)}。${f.a * 5} と ${f.a * (f.b - 5)} で ${f.ans}！`;
    if (!lines.includes(expect)) tipOk = false;
  }
}
ok(diagramOk, "全81式: 積・図の個数・部分合計が一致");
ok(tipOk, "全81式: 読み方と分解の説明が正しい");
const d78 = L.diagramData(7, 8);
ok(d78.groups.length === 2 && d78.groups[0].count === 5 && d78.groups[1].count === 3,
   "7×8 は5組と3組に分かれる");
ok(L.tipText(7, 8).includes("7×5 は 35。あと 7 が 3つで 21。35 と 21 で 56！"),
   "7×8 の説明文が仕様例と一致");

/* 2. 選択肢 */
section("選択肢（3択・5択）");
let choiceOk = true;
for (let trial = 0; trial < 300; trial++) {
  const rng = seeded(trial * 7 + 1);
  for (const f of all) {
    for (const count of [3, 5]) {
      const ch = L.makeChoices(f, count, rng);
      if (ch.length !== count) choiceOk = false;
      if (new Set(ch).size !== count) choiceOk = false;
      if (ch.filter(v => v === f.ans).length !== 1) choiceOk = false;
      if (ch.some(v => v < 1 || v > 81)) choiceOk = false;
    }
  }
}
ok(choiceOk, "300回×81式×(3択/5択): 個数・重複なし・正解1個・1〜81の範囲");

/* 3. 出題（10問・重複なし・級別構成） */
section("出題構成");
for (const level of ["shokyu", "chukyu", "jokyu", "shinkyu"]) {
  let okAll = true;
  for (let trial = 0; trial < 200; trial++) {
    const qs = L.makeQuestions(level, {}, seeded(trial * 13 + 5));
    if (qs.length !== 10) okAll = false;
    if (new Set(qs.map(q => q.key)).size !== 10) okAll = false;
    if (level === "jokyu") {
      const hardCount = qs.filter(q => q.a >= 6 && q.b >= 6).length;
      if (hardCount < 7) okAll = false; // 履歴なしでは重点集合=6〜9同士
    }
    if (level === "shinkyu") {
      const holes = qs.filter(q => q.hole);
      if (holes.length !== 5) okAll = false;
      for (const h of holes) {
        if (h.a * h.ans !== h.product) okAll = false;      // □の解が正しい
        if (h.ans < 1 || h.ans > 9) okAll = false;          // □は1〜9
      }
      const normal = qs.filter(q => !q.hole);
      if (normal.some(q => q.ans !== q.a * q.b)) okAll = false;
    }
  }
  ok(okAll, level + ": 10問・重複なし・構成が仕様どおり（200回）");
}

/* 苦手履歴が上級の重点集合に入る */
{
  const history = { "2x3": { wrong: 5, correct: 0, streak: 0 } };
  let seen = 0;
  for (let trial = 0; trial < 200; trial++) {
    const qs = L.makeQuestions("jokyu", history, seeded(trial * 3 + 2));
    if (qs.some(q => q.key === "2x3")) seen++;
  }
  ok(seen > 60, "上級: 苦手な式(2x3)が重点的に出る（200回中" + seen + "回）");
}

/* 4. 重み付け */
section("重み付け抽選");
{
  const f = { a: 7, b: 8, key: "7x8" };
  ok(L.weightOf(f, {}) === 2, "未挑戦の重みは2");
  ok(L.weightOf(f, { "7x8": { wrong: 3, correct: 0, streak: 0 } }) === 7, "誤答3回で重み7");
  ok(L.weightOf(f, { "7x8": { wrong: 3, correct: 3, streak: 3 } }) === 4, "連続正解で重みが下がる");
  ok(L.weightOf(f, { "7x8": { wrong: 0, correct: 9, streak: 9 } }) === 1, "重みは最低1（出題機会が残る）");
  // 誤答の多い式が実際に多く選ばれるか
  const pool = L.allFormulas();
  const history = { "7x8": { wrong: 10, correct: 0, streak: 0 } };
  let count = 0;
  for (let trial = 0; trial < 500; trial++) {
    const picked = L.weightedPick(pool, 10, history, seeded(trial * 11 + 3));
    if (picked.some(q => q.key === "7x8")) count++;
  }
  ok(count > 200, "誤答10回の式は10問中によく入る（500回中" + count + "回）");
}

/* 5. 合否境界（級別制限時間。間違えてヒントで直しても、時間内に全問完了で合格） */
section("合否判定の境界");
const limits = { shokyu: 60000, chukyu: 50000, jokyu: 40000, shinkyu: 30000 };
for (const [level, limit] of Object.entries(limits)) {
  ok(L.timeLimitMs(level) === limit, level + ": 制限時間は" + limit + "ms");
  ok(L.judgeRound(10, limit, 0, level).passed === true,
     level + ": 間違いなし・制限時間ちょうど = 合格");
  ok(L.judgeRound(10, limit, 3, level).passed === true,
     level + ": 間違い3回ありでも制限時間以内に全問完了 = 合格");
  ok(L.judgeRound(10, limit + 1, 0, level).passed === false,
     level + ": 制限時間+1ms = 不合格");
  ok(L.judgeRound(10, limit + 1, 2, level).overtimeAllCorrect === true,
     level + ": 時間超過でも全問完了の扱い");
  ok(L.remainSeconds(0, level) === limit / 1000,
     level + ": 残り表示は開始時に" + (limit / 1000) + "秒");
  ok(L.remainSeconds(limit - 10000, level) === 10,
     level + ": 制限10秒前で残り10秒");
  ok(L.remainSeconds(limit, level) === 0,
     level + ": 制限時間で残り0秒");
}
ok(L.judgeRound(10, 45000, 12, "shokyu").passed === true, "間違いが多くても時間内に全問完了 = 合格");
ok(L.judgeRound(9, 30000, 0, "shokyu").passed === false, "9問しか完了していない = 不合格");
ok(L.judgeRound(0, 1000, 0, "shokyu").passed === false, "速くても未完了 = 不合格");
ok(L.remainSeconds(1, "shokyu") === 60, "残り表示: 1ms経過でも切り上げ60");
ok(L.remainSeconds(1000, "shokyu") === 59, "残り表示: 1秒経過で59");
ok(L.remainSeconds(59500, "shokyu") === 1, "残り表示: 59.5秒で1");
ok(L.remainSeconds(90000, "shokyu") === 0, "残り表示: 超過しても0で止まる");

/* 5b. ヒント再挑戦の進行 */
section("ヒント再挑戦の進行");
{
  const qs = L.makeQuestions("shokyu", {}, seeded(42));
  const st = L.createProgress(qs.length);
  // 1問目: 間違い → 同じ問題にとどまる
  let r = L.submitAnswer(st, qs[0], qs[0].ans + 1);
  ok(r.accepted && !r.ok && !r.finished, "誤答は受け付けて未完了");
  ok(st.index === 0 && st.solved === 0, "誤答では次の問題へ進まない（同じ問題に再挑戦）");
  ok(st.wrongCount === 1 && st.wrongQuestions === 1, "間違えた回数・問題数を数える");
  // 再度間違い → まだ同じ問題、wrongQuestionsは増えない
  r = L.submitAnswer(st, qs[0], qs[0].ans + 2);
  ok(st.index === 0 && st.wrongCount === 2 && st.wrongQuestions === 1,
     "再誤答でも同じ問題、問題数は二重に数えない");
  // ヒント後の正解 → 次へ、firstTryではない
  r = L.submitAnswer(st, qs[0], qs[0].ans);
  ok(r.ok && !r.firstTry, "再挑戦の正解は初回正解ではない");
  ok(st.index === 1 && st.solved === 1 && st.hintFixed === 1 && st.firstTryCorrect === 0,
     "ヒントで直した数が記録される");
  // 2問目: 初回正解
  r = L.submitAnswer(st, qs[1], qs[1].ans);
  ok(r.ok && r.firstTry && st.firstTryCorrect === 1, "初回正解が記録される");
  // 残りをすべて初回正解で完了
  for (let i = 2; i < qs.length; i++) L.submitAnswer(st, qs[i], qs[i].ans);
  ok(st.finished && st.solved === 10, "10問すべて正解し終えて終了");
  ok(st.firstTryCorrect === 9 && st.hintFixed === 1, "初回正解9・ヒント修正1");
  // 終了後の解答は受け付けない（二重採点防止）
  r = L.submitAnswer(st, qs[9], qs[9].ans);
  ok(!r.accepted && st.solved === 10 && st.wrongCount === 2, "終了後の解答は二重採点されない");
  // 間違いありでも時間内完了なら合格（進行と判定の組み合わせ）
  ok(L.judgeRound(st.solved, 60000, st.wrongCount, "shokyu").passed === true,
     "間違い2回でも初級60,000ms完了なら合格");
  ok(L.judgeRound(st.solved, 60001, st.wrongCount, "shokyu").passed === false,
     "間違い2回・初級60,001ms完了は不合格");
}

/* 6. ランキング */
section("ランキング");
{
  const recs = [
    { name: "A", timeMs: 45000 }, { name: "B", timeMs: 30000 },
    { name: "C", timeMs: 38000 }, { name: "D", timeMs: 52000 }
  ];
  const top = L.topRecords(recs, 3);
  ok(top.map(r => r.name).join("") === "BCA", "上位3件が速い順");
  const profiles = [
    { nickname: "たろう", icon: "🦊", bests: { shokyu: [{ timeMs: 40000 }, { timeMs: 35000 }] } },
    { nickname: "はな", icon: "🐰", bests: { shokyu: [{ timeMs: 32000 }] } },
    { nickname: "じろう", icon: "🐸", bests: { shokyu: [] } },
    { nickname: "ゆき", icon: "🐱", bests: { shokyu: [{ timeMs: 48000 }] } }
  ];
  ok(L.validBestRecords([{ timeMs: 50000 }, { timeMs: 50001 }], "chukyu").length === 1,
     "ベストタイム: 現在の制限時間を超える旧記録は使わない");
  const everyone = L.everyoneRanking(profiles, "shokyu");
  ok(everyone.length === 3, "みんな: 記録のある3人");
  ok(everyone[0].name === "はな" && everyone[1].name === "たろう" && everyone[2].name === "ゆき",
     "みんな: 自己ベスト比較で並ぶ");
}

/* 7. ダイヤ付与条件（合格時のみ） */
section("ダイヤ付与");
ok(L.diamondForRound(true) === 1, "合格でダイヤ1個");
ok(L.diamondForRound(false) === 0, "不合格ではダイヤなし（ヒントで直しても増えない）");

/* 8. 図鑑 */
section("図鑑の状態");
ok(L.zukanState(0, false) === 0, "未挑戦");
ok(L.zukanState(0, true) === 1, "挑戦中");
ok(L.zukanState(1, true) === 2, "自力正解1回=木");
ok(L.zukanState(2, true) === 3, "自力正解2回=草");
ok(L.zukanState(3, true) === 4, "自力正解3回以上=ダイヤ");
ok(L.zukanState(9, true) === 4, "9回でもダイヤのまま");


/* 9. 対戦モード */
section("対戦モード");
{
  const q = { a: 7, b: 8, ans: 56, key: "7x8" };
  let st = L.createVersus(10);
  let r = L.submitVersusAnswer(st, 0, q, 55, 1200);
  ok(r.accepted && !r.ok && !r.questionResolved, "対戦: 片方の誤答では問題は終わらない");
  ok(st.locked[0] && !st.locked[1], "対戦: 間違えた人だけ答え直せない");
  r = L.submitVersusAnswer(st, 0, q, 56, 1300);
  ok(!r.accepted && st.scores[0] === 0, "対戦: ロックされた人の再解答は受け付けない");
  r = L.submitVersusAnswer(st, 1, q, 56, 1800);
  ok(r.ok && r.questionResolved && st.scores[1] === 1 && st.index === 1,
     "対戦: 後から正解した相手に1点入り次問へ");
  ok(!st.locked[0] && !st.locked[1], "対戦: 次問では両方のロックが解ける");

  st = L.createVersus(10);
  L.submitVersusAnswer(st, 0, q, 55, 1000);
  r = L.submitVersusAnswer(st, 1, q, 54, 1100);
  ok(r.questionResolved && st.scores[0] === 0 && st.scores[1] === 0 && st.index === 1,
     "対戦: 両方誤答なら無得点で次問へ");

  st = L.createVersus(10);
  for (let i = 0; i < 10; i++) {
    L.submitVersusAnswer(st, i % 2, q, 56, 1000 + i);
  }
  ok(!st.finished && st.suddenDeath && st.scores[0] === 5 && st.scores[1] === 5,
     "対戦: 10問で5対5ならサドンデス");
  L.submitVersusAnswer(st, 0, q, 55, 900);
  r = L.submitVersusAnswer(st, 1, q, 54, 950);
  ok(r.questionResolved && !st.finished && st.suddenDeath,
     "対戦: サドンデスで両方誤答なら続行");
  r = L.submitVersusAnswer(st, 1, q, 56, 800);
  ok(r.finished && st.winnerIndex === 1 && st.scores[1] === 6,
     "対戦: サドンデスで先に正解した人が勝者");

  st = L.createVersus(10);
  for (let i = 0; i < 6; i++) L.submitVersusAnswer(st, 0, q, 56, 1000);
  for (let i = 0; i < 4; i++) L.submitVersusAnswer(st, 1, q, 56, 1000);
  ok(st.finished && st.winnerIndex === 0, "対戦: 10問終了時に得点が多い人が勝者");

  const profiles = [1,2,3,4,5].map(level => L.aiProfile(level));
  ok(profiles.every((p, i) => p.level === i + 1), "AI: 強さは5段階");
  ok(profiles.every((p, i) => i === 0 || p.maxDelayMs < profiles[i - 1].maxDelayMs),
     "AI: レベルが上がるほど最大回答時間が短い");
  ok(profiles.every((p, i) => i === 0 || p.accuracy > profiles[i - 1].accuracy),
     "AI: レベルが上がるほど正答率が高い");
  ok(L.aiDelayMs(5, () => 0) === 900 && L.aiDelayMs(5, () => 1) === 2000,
     "AI: レベル5の回答時間は0.9〜2.0秒");
  ok(L.aiWillAnswerCorrect(1, () => 0.54) && !L.aiWillAnswerCorrect(1, () => 0.56),
     "AI: レベル1の正答判定");
  ok(L.aiWillAnswerCorrect(5, () => 0.95) && !L.aiWillAnswerCorrect(5, () => 0.97),
     "AI: レベル5の正答判定");
}


/* 10. 秒数×レベルチャレンジ */
section("秒数×レベルチャレンジ");
{
  ok(L.CHALLENGE_SECONDS.join(",") === "30,20,10", "チャレンジ: 秒数は30・20・10");
  ok(L.CHALLENGE_LEVELS.join(",") === "1,2,3", "チャレンジ: レベルは1・2・3");
  ok(L.challengeTarget(30) === 10 && L.challengeTarget(20) === 7 && L.challengeTarget(10) === 4,
     "チャレンジ: 目標は30秒10問・20秒7問・10秒4問");
  ok(L.challengeKey(10, 3) === "10-3", "チャレンジ: 組み合わせキー");

  for (let i = 0; i < 100; i++) {
    const q1 = L.challengeQuestion(1, seeded(1000 + i));
    if (!(Math.min(q1.a, q1.b) <= 5 && q1.choices.length === 3 &&
          q1.choices.includes(q1.answerValue) && new Set(q1.choices).size === 3)) {
      ok(false, "チャレンジ レベル1: 易しい式と重複なし3択");
      break;
    }
    if (i === 99) ok(true, "チャレンジ レベル1: 易しい式と重複なし3択");
  }
  for (let i = 0; i < 100; i++) {
    const q2 = L.challengeQuestion(2, seeded(2000 + i));
    if (!(q2.choices.length === 5 && q2.choices.includes(q2.answerValue) &&
          new Set(q2.choices).size === 5)) {
      ok(false, "チャレンジ レベル2: 重複なし5択");
      break;
    }
    if (i === 99) ok(true, "チャレンジ レベル2: 重複なし5択");
  }
  for (let i = 0; i < 100; i++) {
    const q3 = L.challengeQuestion(3, seeded(3000 + i));
    const restored = q3.blank === "a" ? q3.answerValue * q3.b : q3.a * q3.answerValue;
    if (!(q3.a >= 6 && q3.b >= 6 && (q3.blank === "a" || q3.blank === "b") &&
          restored === q3.product && q3.answerValue >= 6 && q3.answerValue <= 9)) {
      ok(false, "チャレンジ レベル3: 6〜9同士の穴埋め");
      break;
    }
    if (i === 99) ok(true, "チャレンジ レベル3: 6〜9同士の穴埋め");
  }
  const noRepeat = L.challengeQuestion(2, seeded(42), "7x8");
  ok(noRepeat.key !== "7x8", "チャレンジ: 直前と同じ問題を避ける");

  let st = L.createChallenge(10, 3);
  let q = { answerValue: 7 };
  let r = L.submitChallengeAnswer(st, q, 6);
  ok(r.accepted && !r.ok && st.correct === 0 && st.wrong === 1 && !st.finished,
     "チャレンジ: 誤答では終了せず次へ進める");
  for (let i = 0; i < 4; i++) r = L.submitChallengeAnswer(st, q, 7);
  ok(r.finished && r.cleared && st.correct === 4, "チャレンジ: 目標数でクリア");
  r = L.submitChallengeAnswer(st, q, 7);
  ok(!r.accepted && st.correct === 4, "チャレンジ: 終了後の解答は二重採点しない");

  st = L.createChallenge(20, 2);
  L.submitChallengeAnswer(st, q, 7);
  L.expireChallenge(st);
  ok(st.finished && !st.cleared, "チャレンジ: 目標未達で時間切れなら未クリア");

  const clears = {};
  ok(L.challengeClearedCount(clears) === 0 && L.challengeTitle(clears) === null,
     "称号: 未クリアでは超スーパー九九名人なし");
  for (const seconds of L.CHALLENGE_SECONDS) {
    for (const level of L.CHALLENGE_LEVELS) clears[L.challengeKey(seconds, level)] = true;
  }
  ok(L.challengeClearedCount(clears) === 9, "称号: 9通りすべて数える");
  ok(L.challengeTitle(clears) === "超スーパー九九名人", "称号: 9通りクリアで超スーパー九九名人");
  delete clears["10-3"];
  ok(L.challengeClearedCount(clears) === 8 && L.challengeTitle(clears) === null,
     "称号: 8通りではまだ授与しない");
}

console.log("");
console.log("結果: " + pass + " 件合格 / " + fail + " 件失敗");
process.exit(fail === 0 ? 0 : 1);
