/* そうたろうの九九クエスト - 純粋ロジック
   ブラウザ（window.KukuLogic）とNode（module.exports）の両方で使える。 */
(function (global) {
  "use strict";

  var TIME_LIMITS_MS = {
    shokyu: 60000,
    chukyu: 50000,
    jokyu: 40000,
    shinkyu: 30000
  };
  var TIME_LIMIT_MS = TIME_LIMITS_MS.shokyu;
  var QUESTIONS_PER_ROUND = 10;

  function timeLimitMs(level) {
    return TIME_LIMITS_MS[level] || TIME_LIMIT_MS;
  }

  /* 九九の読み方（aの段、b=1..9） */
  var YOMI = {
    1: ["いんいちがいち","いんにがに","いんさんがさん","いんしがし","いんごがご","いんろくがろく","いんしちがしち","いんはちがはち","いんくがく"],
    2: ["にいちがに","ににんがし","にさんがろく","にしがはち","にごじゅう","にろくじゅうに","にしちじゅうし","にはちじゅうろく","にくじゅうはち"],
    3: ["さんいちがさん","さんにがろく","さざんがく","さんしじゅうに","さんごじゅうご","さぶろくじゅうはち","さんしちにじゅういち","さんぱにじゅうし","さんくにじゅうしち"],
    4: ["しいちがし","しにがはち","しさんがじゅうに","ししじゅうろく","しごにじゅう","しろくにじゅうし","ししちにじゅうはち","しはさんじゅうに","しくさんじゅうろく"],
    5: ["ごいちがご","ごにじゅう","ごさんじゅうご","ごしにじゅう","ごごにじゅうご","ごろくさんじゅう","ごしちさんじゅうご","ごはしじゅう","ごっくしじゅうご"],
    6: ["ろくいちがろく","ろくにじゅうに","ろくさんじゅうはち","ろくしにじゅうし","ろくごさんじゅう","ろくろくさんじゅうろく","ろくしちしじゅうに","ろくはしじゅうはち","ろっくごじゅうし"],
    7: ["しちいちがしち","しちにじゅうし","しちさんにじゅういち","しちしにじゅうはち","しちごさんじゅうご","しちろくしじゅうに","しちしちしじゅうく","しちはごじゅうろく","しちくろくじゅうさん"],
    8: ["はちいちがはち","はちにじゅうろく","はちさんにじゅうし","はちしさんじゅうに","はちごしじゅう","はちろくしじゅうはち","はちしちごじゅうろく","はっぱろくじゅうし","はっくしちじゅうに"],
    9: ["くいちがく","くにじゅうはち","くさんにじゅうしち","くしさんじゅうろく","くごしじゅうご","くろくごじゅうし","くしちろくじゅうさん","くはしちじゅうに","くくはちじゅういち"]
  };

  function allFormulas() {
    var list = [];
    for (var a = 1; a <= 9; a++)
      for (var b = 1; b <= 9; b++)
        list.push({ a: a, b: b, ans: a * b, key: a + "x" + b });
    return list;
  }

  function shuffle(arr, rng) {
    rng = rng || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* 苦手履歴から重みを計算する。
     history: { "7x8": {wrong:n, correct:n, streak:n}, ... }
     誤答が多いほど重く、連続正解で軽くなる。最低でも1は残す。 */
  function weightOf(formula, history) {
    var h = (history && history[formula.key]) || null;
    if (!h) return 2; // 未挑戦は少し優先
    var w = 1 + (h.wrong || 0) * 2 - Math.min(h.streak || 0, 3);
    return Math.max(1, w);
  }

  /* 重み付きで重複なしに n 件選ぶ */
  function weightedPick(pool, n, history, rng) {
    rng = rng || Math.random;
    var items = pool.map(function (f) { return { f: f, w: weightOf(f, history) }; });
    var picked = [];
    while (picked.length < n && items.length > 0) {
      var total = items.reduce(function (s, it) { return s + it.w; }, 0);
      var r = rng() * total, idx = 0;
      while (idx < items.length - 1 && r >= items[idx].w) { r -= items[idx].w; idx++; }
      picked.push(items[idx].f);
      items.splice(idx, 1);
    }
    return picked;
  }

  function isHardFormula(f, history) {
    if (f.a >= 6 && f.b >= 6) return true;
    var h = history && history[f.key];
    return !!(h && (h.wrong || 0) >= 2);
  }

  /* 級ごとの10問を作る。level: shokyu/chukyu/jokyu/shinkyu */
  function makeQuestions(level, history, rng) {
    rng = rng || Math.random;
    var all = allFormulas();
    var picked;
    if (level === "jokyu") {
      var hard = all.filter(function (f) { return isHardFormula(f, history); });
      var rest = all.filter(function (f) { return !isHardFormula(f, history); });
      var hardPicked = weightedPick(hard, 7, history, rng);
      var usedKeys = {};
      hardPicked.forEach(function (f) { usedKeys[f.key] = true; });
      var restPool = rest.filter(function (f) { return !usedKeys[f.key]; });
      var restPicked = weightedPick(restPool, 10 - hardPicked.length, history, rng);
      picked = shuffle(hardPicked.concat(restPicked), rng);
    } else if (level === "shinkyu") {
      var normal = weightedPick(all, 5, history, rng);
      var used2 = {};
      normal.forEach(function (f) { used2[f.key] = true; });
      var holePool = all.filter(function (f) { return !used2[f.key] && f.b >= 2; });
      var holes = weightedPick(holePool, 5, history, rng).map(function (f) {
        return { a: f.a, b: f.b, ans: f.b, product: f.ans, key: f.key, hole: true };
      });
      picked = shuffle(normal.concat(holes), rng);
    } else {
      picked = weightedPick(all, QUESTIONS_PER_ROUND, history, rng);
    }
    return picked.map(function (f) {
      return { a: f.a, b: f.b, ans: f.ans, product: f.product || f.ans,
               key: f.key, hole: !!f.hole };
    });
  }

  /* 選択肢を作る。正解1個、誤答は隣の段・前後の積など、1〜81の異なる値。 */
  function makeChoices(q, count, rng) {
    rng = rng || Math.random;
    var set = {};
    set[q.ans] = true;
    var cands = [
      q.a * (q.b + 1), q.a * (q.b - 1), (q.a + 1) * q.b, (q.a - 1) * q.b,
      q.ans + q.a, q.ans - q.a, q.ans + q.b, q.ans - q.b,
      q.ans + 10, q.ans - 10, q.ans + 1, q.ans - 1, q.a + q.b,
      Number(String(q.ans).split("").reverse().join(""))
    ];
    cands = shuffle(cands, rng);
    for (var i = 0; i < cands.length && Object.keys(set).length < count; i++) {
      var c = cands[i];
      if (c >= 1 && c <= 81 && !set[c]) set[c] = true;
    }
    for (var d = 2; Object.keys(set).length < count && d <= 81; d++) {
      if (q.ans + d <= 81 && !set[q.ans + d]) set[q.ans + d] = true;
      if (Object.keys(set).length >= count) break;
      if (q.ans - d >= 1 && !set[q.ans - d]) set[q.ans - d] = true;
    }
    return shuffle(Object.keys(set).map(Number), rng);
  }

  /* 合否判定。間違えてヒントで直しても、10問すべてを正解し終えた時点で
     級ごとの制限時間以内なら合格。表示の丸めでは判定しない。 */
  function judgeRound(completedCount, elapsedMs, wrongCount, level) {
    var limitMs = timeLimitMs(level);
    var completedAll = completedCount === QUESTIONS_PER_ROUND;
    var inTime = elapsedMs <= limitMs;
    return {
      passed: completedAll && inTime,
      completedAll: completedAll,
      allCorrect: completedAll,
      inTime: inTime,
      overtimeAllCorrect: completedAll && !inTime,
      wrongCount: wrongCount || 0,
      timeLimitMs: limitMs
    };
  }

  /* 1回の進行状態。間違えたら同じ問題にとどまり、正解するまで再挑戦する。 */
  function createProgress(total) {
    return {
      total: total, index: 0, solved: 0,
      wrongCount: 0, wrongQuestions: 0,
      firstTryCorrect: 0, hintFixed: 0,
      currentAttempts: 0, finished: false
    };
  }

  /* 解答を1回分受け付ける。終了後の解答は受け付けない（二重採点防止）。
     戻り値: {accepted, ok, firstTry, finished} */
  function submitAnswer(state, q, value) {
    if (state.finished) {
      return { accepted: false, ok: false, firstTry: false, finished: true };
    }
    var ok = value === q.ans;
    var firstTry = state.currentAttempts === 0;
    if (ok) {
      state.solved++;
      if (firstTry) state.firstTryCorrect++; else state.hintFixed++;
      state.index++;
      state.currentAttempts = 0;
      state.finished = state.index >= state.total;
    } else {
      state.wrongCount++;
      if (firstTry) state.wrongQuestions++;
      state.currentAttempts++;
    }
    return { accepted: true, ok: ok, firstTry: firstTry, finished: state.finished };
  }

  /* 残り秒数の表示（切り上げ、0で止める） */
  function remainSeconds(elapsedMs, level) {
    return Math.max(0, Math.ceil((timeLimitMs(level) - elapsedMs) / 1000));
  }

  /* ブロック図データ: a個ずつ b組。bが6以上なら5組と残りに分ける。 */
  function diagramData(a, b) {
    var groups = [];
    if (b > 5) {
      groups.push({ count: 5, perGroup: a, subtotal: a * 5, color: 0 });
      groups.push({ count: b - 5, perGroup: a, subtotal: a * (b - 5), color: 1 });
    } else {
      groups.push({ count: b, perGroup: a, subtotal: a * b, color: 0 });
    }
    var totalBlocks = groups.reduce(function (s, g) { return s + g.count * g.perGroup; }, 0);
    return { a: a, b: b, ans: a * b, groups: groups, totalBlocks: totalBlocks };
  }

  /* おぼえるコツの文章 */
  function tipText(a, b) {
    var ans = a * b;
    var lines = [];
    lines.push("「" + YOMI[a][b - 1] + "」");
    if (b > 5) {
      lines.push(a + "×5 は " + (a * 5) + "。あと " + a + " が " + (b - 5) +
                 "つで " + (a * (b - 5)) + "。" + (a * 5) + " と " + (a * (b - 5)) +
                 " で " + ans + "！");
    } else if (b >= 2) {
      lines.push(a + "×" + (b - 1) + " は " + (a * (b - 1)) + "。あと " + a +
                 " を たすと " + ans + "！");
    } else {
      lines.push(a + " が 1つで " + ans + " だよ。");
    }
    if (a !== b) lines.push("ひっくり返した " + b + "×" + a + " も 同じ " + ans + " だよ。");
    return lines;
  }

  /* ランキング: 記録配列 [{name, timeMs, date}] を速い順に上位n件 */
  function topRecords(records, n) {
    return records.slice().sort(function (x, y) { return x.timeMs - y.timeMs; }).slice(0, n || 3);
  }

  /* 現在の級別制限時間で合格扱いになるベストタイムだけを残す。
     旧制限時間で記録された、現在の制限時間を超えるタイムは表示・比較に使わない。 */
  function validBestRecords(records, level) {
    var limitMs = timeLimitMs(level);
    return (records || []).filter(function (r) { return r && r.timeMs <= limitMs; });
  }

  /* みんなランキング: プロフィールごとの自己ベストを比較して上位3人 */
  function everyoneRanking(profiles, level) {
    var rows = [];
    profiles.forEach(function (p) {
      var bests = validBestRecords((p.bests && p.bests[level]) || [], level);
      if (bests.length > 0) {
        var best = Math.min.apply(null, bests.map(function (b) { return b.timeMs; }));
        rows.push({ name: p.nickname, icon: p.icon, timeMs: best });
      }
    });
    return topRecords(rows, 3);
  }

  /* ダイヤは合格したときだけ1個（毎日の初回起動分は別に付与する）。
     間違えてヒントで直してもダイヤは増えない。 */
  function diamondForRound(passed) {
    return passed ? 1 : 0;
  }

  /* 図鑑の状態: 自力正解数 -> 0未挑戦/1挑戦中/2木/3草/4ダイヤ */
  function zukanState(selfCorrect, attempted) {
    if (selfCorrect >= 3) return 4;
    if (selfCorrect === 2) return 3;
    if (selfCorrect === 1) return 2;
    if (attempted) return 1;
    return 0;
  }

  /* 対戦モード。同じ問題を二人で競い、先に正解した人が1点。
     間違えた人はその問題では答え直せない。両方間違えたら無得点で次へ。
     10問終了時に同点ならサドンデスで決着するまで続ける。 */
  function createVersus(total) {
    return {
      total: total || QUESTIONS_PER_ROUND,
      index: 0,
      resolved: 0,
      scores: [0, 0],
      locked: [false, false],
      correctTimesMs: [0, 0],
      suddenDeath: false,
      finished: false,
      winnerIndex: null
    };
  }

  function finishVersusQuestion(state) {
    state.resolved++;
    state.index++;
    state.locked = [false, false];
    if (state.resolved >= state.total) {
      if (state.scores[0] === state.scores[1]) {
        state.suddenDeath = true;
      } else {
        state.finished = true;
        state.suddenDeath = false;
        state.winnerIndex = state.scores[0] > state.scores[1] ? 0 : 1;
      }
    }
  }

  function submitVersusAnswer(state, playerIndex, q, value, elapsedMs) {
    if (state.finished || state.locked[playerIndex]) {
      return { accepted: false, ok: false, questionResolved: false,
               finished: state.finished, winnerIndex: state.winnerIndex };
    }
    var ok = value === q.ans;
    var questionResolved = false;
    if (ok) {
      state.scores[playerIndex]++;
      state.correctTimesMs[playerIndex] += Math.max(0, elapsedMs || 0);
      questionResolved = true;
      finishVersusQuestion(state);
    } else {
      state.locked[playerIndex] = true;
      if (state.locked[0] && state.locked[1]) {
        questionResolved = true;
        finishVersusQuestion(state);
      }
    }
    return {
      accepted: true,
      ok: ok,
      questionResolved: questionResolved,
      finished: state.finished,
      winnerIndex: state.winnerIndex,
      suddenDeath: state.suddenDeath
    };
  }

  /* AIそうたろうの強さ。delayは問題表示から答えるまでの時間、accuracyは正答率。 */
  var AI_PROFILES = {
    1: { level: 1, label: "やさしい", minDelayMs: 4500, maxDelayMs: 7000, accuracy: 0.55 },
    2: { level: 2, label: "ふつう", minDelayMs: 3500, maxDelayMs: 5500, accuracy: 0.70 },
    3: { level: 3, label: "つよい", minDelayMs: 2500, maxDelayMs: 4200, accuracy: 0.82 },
    4: { level: 4, label: "とてもつよい", minDelayMs: 1600, maxDelayMs: 3000, accuracy: 0.90 },
    5: { level: 5, label: "さいきょう", minDelayMs: 900, maxDelayMs: 2000, accuracy: 0.96 }
  };

  function aiProfile(level) {
    return AI_PROFILES[level] || AI_PROFILES[3];
  }

  function aiDelayMs(level, rng) {
    var p = aiProfile(level);
    rng = rng || Math.random;
    return Math.round(p.minDelayMs + rng() * (p.maxDelayMs - p.minDelayMs));
  }

  function aiWillAnswerCorrect(level, rng) {
    rng = rng || Math.random;
    return rng() < aiProfile(level).accuracy;
  }

  /* 秒数×レベルチャレンジ。級とは独立で、制限時間内に目標数の正解を目指す。
     30秒=10問、20秒=7問、10秒=4問。間違えたら次の問題へ進む。 */
  var CHALLENGE_SECONDS = [30, 20, 10];
  var CHALLENGE_LEVELS = [1, 2, 3];
  var CHALLENGE_TARGETS = { 30: 10, 20: 7, 10: 4 };

  function challengeKey(seconds, level) {
    return seconds + "-" + level;
  }

  function challengeTarget(seconds) {
    return CHALLENGE_TARGETS[seconds] || CHALLENGE_TARGETS[30];
  }

  function challengeClearedCount(clears) {
    clears = clears || {};
    var count = 0;
    CHALLENGE_SECONDS.forEach(function (seconds) {
      CHALLENGE_LEVELS.forEach(function (level) {
        if (clears[challengeKey(seconds, level)]) count++;
      });
    });
    return count;
  }

  function challengeTitle(clears) {
    return challengeClearedCount(clears) >= 9 ? "超スーパー九九名人" : null;
  }

  function pickFormula(pool, rng, previousKey) {
    var candidates = pool.filter(function (f) { return f.key !== previousKey; });
    if (!candidates.length) candidates = pool;
    return candidates[Math.floor(rng() * candidates.length)];
  }

  function easyChoices(q, rng) {
    var set = {};
    set[q.ans] = true;
    var offsets = shuffle([10, -10, 20, -20, q.a * 2, -q.a * 2, q.b * 2, -q.b * 2, 5, -5], rng);
    for (var i = 0; i < offsets.length && Object.keys(set).length < 3; i++) {
      var c = q.ans + offsets[i];
      if (c >= 1 && c <= 81 && !set[c]) set[c] = true;
    }
    for (var d = 3; Object.keys(set).length < 3 && d <= 81; d++) {
      if (q.ans + d <= 81 && !set[q.ans + d]) set[q.ans + d] = true;
      if (Object.keys(set).length >= 3) break;
      if (q.ans - d >= 1 && !set[q.ans - d]) set[q.ans - d] = true;
    }
    return shuffle(Object.keys(set).map(Number), rng);
  }

  function challengeQuestion(level, rng, previousKey) {
    rng = rng || Math.random;
    var all = allFormulas();
    var pool;
    if (level === 1) {
      pool = all.filter(function (f) { return Math.min(f.a, f.b) <= 5; });
    } else if (level === 3) {
      pool = all.filter(function (f) { return f.a >= 6 && f.b >= 6; });
    } else {
      pool = all;
    }
    var f = pickFormula(pool, rng, previousKey);
    if (level === 3) {
      var blank = rng() < 0.5 ? "a" : "b";
      return {
        a: f.a, b: f.b, product: f.ans, key: f.key,
        blank: blank, answerValue: blank === "a" ? f.a : f.b,
        choices: []
      };
    }
    return {
      a: f.a, b: f.b, product: f.ans, key: f.key,
      blank: null, answerValue: f.ans,
      choices: level === 1 ? easyChoices(f, rng) : makeChoices(f, 5, rng)
    };
  }

  function createChallenge(seconds, level) {
    return {
      seconds: seconds,
      level: level,
      target: challengeTarget(seconds),
      correct: 0,
      wrong: 0,
      answered: 0,
      finished: false,
      cleared: false
    };
  }

  function submitChallengeAnswer(state, q, value) {
    if (state.finished) {
      return { accepted: false, ok: false, finished: true, cleared: state.cleared };
    }
    var ok = value === q.answerValue;
    state.answered++;
    if (ok) state.correct++; else state.wrong++;
    if (state.correct >= state.target) {
      state.finished = true;
      state.cleared = true;
    }
    return { accepted: true, ok: ok, finished: state.finished, cleared: state.cleared };
  }

  function expireChallenge(state) {
    if (!state.finished) {
      state.finished = true;
      state.cleared = state.correct >= state.target;
    }
    return state;
  }

  var api = {
    TIME_LIMIT_MS: TIME_LIMIT_MS,
    TIME_LIMITS_MS: TIME_LIMITS_MS,
    timeLimitMs: timeLimitMs,
    QUESTIONS_PER_ROUND: QUESTIONS_PER_ROUND,
    YOMI: YOMI,
    allFormulas: allFormulas,
    shuffle: shuffle,
    weightOf: weightOf,
    weightedPick: weightedPick,
    isHardFormula: isHardFormula,
    makeQuestions: makeQuestions,
    makeChoices: makeChoices,
    judgeRound: judgeRound,
    createProgress: createProgress,
    submitAnswer: submitAnswer,
    remainSeconds: remainSeconds,
    diagramData: diagramData,
    tipText: tipText,
    topRecords: topRecords,
    validBestRecords: validBestRecords,
    everyoneRanking: everyoneRanking,
    diamondForRound: diamondForRound,
    zukanState: zukanState,
    createVersus: createVersus,
    submitVersusAnswer: submitVersusAnswer,
    AI_PROFILES: AI_PROFILES,
    aiProfile: aiProfile,
    aiDelayMs: aiDelayMs,
    aiWillAnswerCorrect: aiWillAnswerCorrect,
    CHALLENGE_SECONDS: CHALLENGE_SECONDS,
    CHALLENGE_LEVELS: CHALLENGE_LEVELS,
    CHALLENGE_TARGETS: CHALLENGE_TARGETS,
    challengeKey: challengeKey,
    challengeTarget: challengeTarget,
    challengeClearedCount: challengeClearedCount,
    challengeTitle: challengeTitle,
    challengeQuestion: challengeQuestion,
    createChallenge: createChallenge,
    submitChallengeAnswer: submitChallengeAnswer,
    expireChallenge: expireChallenge
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.KukuLogic = api;
})(typeof window !== "undefined" ? window : globalThis);
