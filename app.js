const STORAGE_KEY = "doctor_quiz_progress_v1";

let currentIndex = 0;
let answers = new Array(questions.length).fill(null);
let lastScores = null;
let lastRanking = [];

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;

    const saved = JSON.parse(raw);
    if (
      Array.isArray(saved.answers) &&
      saved.answers.length === questions.length &&
      typeof saved.currentIndex === "number"
    ) {
      answers = saved.answers;
      currentIndex = Math.min(
        Math.max(saved.currentIndex, 0),
        questions.length - 1
      );
      return true;
    }
  } catch (error) {
    console.warn("读取进度失败：", error);
  }

  return false;
}

function saveProgress() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        answers,
        currentIndex,
        savedAt: new Date().toISOString()
      })
    );

    const status = document.getElementById("saveStatus");
    if (status) {
      status.textContent = "进度已自动保存";
      setTimeout(() => {
        status.textContent = "";
      }, 1600);
    }
  } catch (error) {
    console.warn("保存进度失败：", error);
  }
}

function clearSavedProgress() {
  localStorage.removeItem(STORAGE_KEY);
  answers = new Array(questions.length).fill(null);
  currentIndex = 0;

  document.getElementById("resumeHint").textContent = "";
  document.getElementById("startBtn").textContent = "开始穿越";
  alert("已清除本地答题进度。");
}

function refreshStartPage() {
  const hasProgress = answers.some((answer) => answer !== null);
  const answeredCount = answers.filter((answer) => answer !== null).length;
  const hint = document.getElementById("resumeHint");
  const startBtn = document.getElementById("startBtn");

  if (hasProgress) {
    hint.textContent = `检测到上次进度：已完成 ${answeredCount}/${questions.length} 题。`;
    startBtn.textContent = "继续测试";
  } else {
    hint.textContent = "";
    startBtn.textContent = "开始穿越";
  }
}

function startQuiz() {
  document.getElementById("startPage").classList.add("hidden");
  document.getElementById("resultPage").classList.add("hidden");
  document.getElementById("quizPage").classList.remove("hidden");
  renderQuestion();
}

function renderQuestion() {
  const question = questions[currentIndex];
  const total = questions.length;

  document.getElementById("progressBar").style.width =
    `${((currentIndex + 1) / total) * 100}%`;

  document.getElementById("questionNumber").textContent =
    `第 ${currentIndex + 1} / ${total} 题`;

  document.getElementById("questionText").textContent = question.text;

  const optionsEl = document.getElementById("options");
  optionsEl.innerHTML = "";

  question.options.forEach((option, index) => {
    const button = document.createElement("button");
    button.className =
      "option" + (answers[currentIndex] === index ? " selected" : "");
    button.textContent = option.text;

    button.onclick = () => {
      answers[currentIndex] = index;
      saveProgress();

      // 只更新高亮，不跳转
      document.querySelectorAll(".option").forEach((btn) => {
        btn.classList.remove("selected");
      });
      button.classList.add("selected");
    };

    optionsEl.appendChild(button);
  });

  const prevBtn = document.getElementById("prevBtn");
  prevBtn.disabled = currentIndex === 0;
  prevBtn.style.opacity = currentIndex === 0 ? "0.4" : "1";

  document.getElementById("nextBtn").textContent =
    currentIndex === total - 1 ? "查看结果" : "下一题";
}

function nextQuestion() {
  if (answers[currentIndex] === null) {
    alert("请先选择一个答案。");
    return;
  }

  saveProgress();

  if (currentIndex < questions.length - 1) {
    currentIndex++;
    renderQuestion();
  } else {
    showResult();
  }
}

function prevQuestion() {
  if (currentIndex > 0) {
    currentIndex--;
    saveProgress();
    renderQuestion();
  }
}

function calculateScores() {
  const scores = {
    E: 0, I: 0,
    S: 0, N: 0,
    T: 0, F: 0,
    J: 0, P: 0,
    C: 0, O: 0,
    A: 0, G: 0
  };

  questions.forEach((question, qIndex) => {
    const selected = answers[qIndex];
    if (selected === null) return;

    const score = question.options[selected].score;
    Object.keys(score).forEach((key) => {
      scores[key] += score[key];
    });
  });

  return scores;
}

function getPercent(leftScore, rightScore) {
  const total = leftScore + rightScore;
  if (total === 0) return 50;
  return Math.round((leftScore / total) * 100);
}

function getUserProfile(scores) {
  return {
    E: scores.E + scores.I === 0 ? 50 : Math.round((scores.E / (scores.E + scores.I)) * 100),
    N: scores.N + scores.S === 0 ? 50 : Math.round((scores.N / (scores.N + scores.S)) * 100),
    T: scores.T + scores.F === 0 ? 50 : Math.round((scores.T / (scores.T + scores.F)) * 100),
    P: scores.P + scores.J === 0 ? 50 : Math.round((scores.P / (scores.P + scores.J)) * 100),
    C: scores.C + scores.O === 0 ? 50 : Math.round((scores.C / (scores.C + scores.O)) * 100),
    A: scores.A + scores.G === 0 ? 50 : Math.round((scores.A / (scores.A + scores.G)) * 100)
  };
}

function getRanking(scores) {
  const user = getUserProfile(scores);

  const ranked = characters.map((character) => {
    const c = character.profile;
    const distance = Math.sqrt(
      Math.pow(user.E - c.E, 2) +
      Math.pow(user.N - c.N, 2) +
      Math.pow(user.T - c.T, 2) +
      Math.pow(user.P - c.P, 2) +
      Math.pow(user.C - c.C, 2) +
      Math.pow(user.A - c.A, 2)
    );

    const matchScore = Math.max(0, 100 - Math.round(distance / 2.5));

    return {
      ...character,
      matchScore
    };
  });

  return ranked.sort((a, b) => b.matchScore - a.matchScore);
}

function normalizeTopFive(ranking) {
  const top5 = ranking.slice(0, 5);
  const total = top5.reduce((sum, item) => sum + item.matchScore, 0);

  if (total === 0) {
    const share = Math.round(100 / 5);
    return top5.map((item) => ({ ...item, matchPercent: share }));
  }

  let allocated = 0;
  const normalized = top5.map((item, index) => {
    let percent;
    if (index === top5.length - 1) {
      percent = 100 - allocated;
    } else {
      percent = Math.round((item.matchScore / total) * 100);
      allocated += percent;
    }
    return { ...item, matchPercent: percent };
  });

  return normalized;
}

function getRadarValues(scores, character) {
  const user = getUserProfile(scores);
  const c = character.profile;

  return [
    { label: "外向/内向", user: user.E / 100, character: c.E / 100 },
    { label: "实感/直觉", user: user.N / 100, character: c.N / 100 },
    { label: "思考/情感", user: user.T / 100, character: c.T / 100 },
    { label: "计划/灵活", user: user.P / 100, character: c.P / 100 },
    { label: "混沌/秩序", user: user.C / 100, character: c.C / 100 },
    { label: "自主/协作", user: user.A / 100, character: c.A / 100 }
  ];
}

function drawRadarChart(values) {
  const canvas = document.getElementById("radarCanvas");
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) * 0.34;
  const sides = values.length;

  ctx.clearRect(0, 0, width, height);

  function point(index, ratio) {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / sides;
    return {
      x: centerX + Math.cos(angle) * radius * ratio,
      y: centerY + Math.sin(angle) * radius * ratio
    };
  }

  for (let ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const p = point(i, ring / 4);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = "rgba(144,224,239,0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (let i = 0; i < sides; i++) {
    const p = point(i, 1);
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = "rgba(144,224,239,0.14)";
    ctx.stroke();
  }

  function drawPolygon(key, fill, stroke) {
    ctx.beginPath();
    values.forEach((item, index) => {
      const p = point(index, item[key]);
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  drawPolygon("character", "rgba(255,209,102,0.12)", "#ffd166");
  drawPolygon("user", "rgba(76,201,240,0.22)", "#4cc9f0");

  values.forEach((item, index) => {
    const p = point(index, item.user);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#4cc9f0";
    ctx.fill();

    const labelPoint = point(index, 1.22);
    ctx.fillStyle = "#9fb6d1";
    ctx.font = "600 15px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.label, labelPoint.x, labelPoint.y);
  });
}

function showResult() {
  const scores = calculateScores();
  const rawRanking = getRanking(scores);
  const ranking = normalizeTopFive(rawRanking);
  const character = ranking[0];

  lastScores = scores;
  lastRanking = ranking;

  localStorage.removeItem(STORAGE_KEY);

  document.getElementById("quizPage").classList.add("hidden");
  document.getElementById("resultPage").classList.remove("hidden");

  document.getElementById("resultName").textContent = character.name;
  document.getElementById("resultTitle").textContent = character.title;
  document.getElementById("resultTag").textContent = character.tag;
  document.getElementById("resultDesc").textContent = character.desc;
  document.getElementById("adventure").textContent = character.adventure;

  const resultImage = document.getElementById("resultImage");
  if (character.image) {
    resultImage.src = character.image;
    resultImage.style.display = "block";
  } else {
    resultImage.style.display = "none";
  }

  const radarValues = getRadarValues(scores, character);
  drawRadarChart(radarValues);

  const dimensions = [
    {
      left: "外向",
      right: "内向",
      value: getPercent(scores.E, scores.I)
    },
    {
      left: "实感",
      right: "直觉",
      value: getPercent(scores.S, scores.N)
    },
    {
      left: "思考",
      right: "情感",
      value: getPercent(scores.T, scores.F)
    },
    {
      left: "计划",
      right: "灵活",
      value: getPercent(scores.J, scores.P)
    }
  ];

  const dimensionsEl = document.getElementById("dimensions");
  dimensionsEl.innerHTML = "";

  dimensions.forEach((item) => {
    const row = document.createElement("div");
    row.className = "dimension";
    row.innerHTML = `
      <div class="dimension-label">
        <span>${item.left}</span>
        <span>${item.value}%</span>
        <span>${item.right}</span>
      </div>
      <div class="dimension-bar">
        <div class="dimension-fill" style="width:${item.value}%"></div>
      </div>
    `;
    dimensionsEl.appendChild(row);
  });

  const traitsEl = document.getElementById("traits");
  traitsEl.innerHTML = "";

  character.traits.forEach((trait) => {
    const item = document.createElement("div");
    item.className = "trait";
    item.innerHTML = `<strong>${trait}</strong>`;
    traitsEl.appendChild(item);
  });

  const rankingEl = document.getElementById("ranking");
  rankingEl.innerHTML = "";

  ranking.slice(0, 5).forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "rank-item";
    row.innerHTML = `
      <div class="rank-num">${index + 1}</div>
      <div class="rank-main">
        <strong>${item.name}</strong>
        <span>${item.title}</span>
      </div>
      <div class="rank-percent">${item.matchPercent}%</div>
    `;
    rankingEl.appendChild(row);
  });
}

function restartQuiz() {
  answers = new Array(questions.length).fill(null);
  currentIndex = 0;
  lastScores = null;
  lastRanking = [];
  localStorage.removeItem(STORAGE_KEY);
  startQuiz();
}

function copyResult() {
  const name = document.getElementById("resultName").textContent;
  const title = document.getElementById("resultTitle").textContent;
  const tag = document.getElementById("resultTag").textContent;
  const desc = document.getElementById("resultDesc").textContent;
  const adventure = document.getElementById("adventure").textContent;

  const topThree = lastRanking
    .slice(0, 3)
    .map((item, index) => `${index + 1}. ${item.name}（${item.matchPercent}%）`)
    .join("\n");

  const text =
    `我的时间旅人测试结果：${name}｜${title}（${tag}）\n\n` +
    `${desc}\n\n${adventure}\n\n` +
    `匹配排行：\n${topThree}`;

  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => {
      alert("结果已复制到剪贴板。");
    }).catch(() => {
      prompt("请复制结果：", text);
    });
  } else {
    prompt("请复制结果：", text);
  }
}

function openGallery() {
  const grid = document.getElementById("galleryGrid");
  grid.innerHTML = "";

  characters.forEach((character) => {
    const card = document.createElement("div");
    card.className = "gallery-card";
    card.innerHTML = `
      <div class="gallery-card-top">
        ${character.image ? `<img class="gallery-avatar" src="${character.image}" alt="${character.name}">` : `<div class="gallery-avatar placeholder">?</div>`}
        <div>
          <h3>${character.name}</h3>
          <div class="title">${character.title}</div>
          <div class="en">${character.english}</div>
        </div>
      </div>
      <div class="tag">${character.tag}</div>
      <p>${character.desc}</p>
    `;
    card.onclick = () => openDetail(character);
    grid.appendChild(card);
  });

  document.getElementById("galleryModal").classList.remove("hidden");
}

function openDetail(character) {
  document.getElementById("detailName").textContent = character.name;
  document.getElementById("detailEnglish").textContent = character.english;
  document.getElementById("detailTitle").textContent = character.title;
  document.getElementById("detailTag").textContent = character.tag;
  document.getElementById("detailDesc").textContent = character.desc;
  document.getElementById("detailAdventure").textContent = character.adventure;

  const detailImage = document.getElementById("detailImage");
  if (detailImage) {
    if (character.image) {
      detailImage.src = character.image;
      detailImage.style.display = "block";
    } else {
      detailImage.style.display = "none";
    }
  }

  const traits = document.getElementById("detailTraits");
  traits.innerHTML = "";

  character.traits.forEach((trait) => {
    const item = document.createElement("div");
    item.className = "trait";
    item.innerHTML = `<strong>${trait}</strong>`;
    traits.appendChild(item);
  });

  document.getElementById("detailModal").classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const paragraphs = text.split("\n");
  let currentY = y;

  paragraphs.forEach((paragraph) => {
    const words = paragraph.split("");
    let line = "";

    for (let i = 0; i < words.length; i++) {
      const testLine = line + words[i];
      const metrics = ctx.measureText(testLine);

      if (metrics.width > maxWidth && i > 0) {
        ctx.fillText(line, x, currentY);
        line = words[i];
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }

    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  });

  return currentY;
}

function openPoster() {
  if (!lastRanking.length) return;

  const character = lastRanking[0];
  const canvas = document.getElementById("posterCanvas");
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, 900, 1200);
  gradient.addColorStop(0, "#050b16");
  gradient.addColorStop(0.55, "#0b1d35");
  gradient.addColorStop(1, "#07111f");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 900, 1200);

  ctx.strokeStyle = "rgba(144,224,239,0.16)";
  ctx.lineWidth = 1;

  for (let x = 0; x < 900; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1200);
    ctx.stroke();
  }

  for (let y = 0; y < 1200; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(900, y);
    ctx.stroke();
  }

  ctx.fillStyle = "#90e0ef";
  ctx.font = "700 26px sans-serif";
  ctx.fillText("TIME TRAVEL PERSONALITY TEST", 70, 90);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 64px sans-serif";
  wrapText(ctx, "你的时间旅人是", 70, 175, 760, 78);

  ctx.fillStyle = "#90e0ef";
  ctx.font = "900 76px sans-serif";
  wrapText(ctx, character.name, 70, 285, 760, 88);

  ctx.fillStyle = "#ffd166";
  ctx.font = "800 34px sans-serif";
  wrapText(ctx, character.title, 70, 385, 760, 44);

  ctx.fillStyle = "#9fb6d1";
  ctx.font = "500 26px sans-serif";
  let y = wrapText(ctx, character.desc, 70, 465, 760, 42);

  ctx.fillStyle = "#90e0ef";
  ctx.font = "800 28px sans-serif";
  ctx.fillText("性格关键词", 70, y + 42);

  ctx.fillStyle = "#eaf4ff";
  ctx.font = "600 24px sans-serif";
  y = wrapText(ctx, character.traits.join(" · "), 70, y + 88, 760, 38);

  ctx.fillStyle = "#90e0ef";
  ctx.font = "800 28px sans-serif";
  ctx.fillText("匹配排行", 70, y + 50);

  const topThree = lastRanking.slice(0, 3);
  ctx.font = "600 24px sans-serif";

  topThree.forEach((item, index) => {
    const rowY = y + 105 + index * 58;
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    roundRect(ctx, 70, rowY - 32, 760, 46, 18);
    ctx.fill();

    ctx.fillStyle = "#90e0ef";
    ctx.fillText(`${index + 1}`, 92, rowY);

    ctx.fillStyle = "#eaf4ff";
    ctx.fillText(item.name, 145, rowY);

    ctx.fillStyle = "#ffd166";
    ctx.textAlign = "right";
    ctx.fillText(`${item.matchPercent}%`, 805, rowY);
    ctx.textAlign = "left";
  });

  ctx.fillStyle = "rgba(159,182,209,0.75)";
  ctx.font = "500 20px sans-serif";
  ctx.fillText("趣味测试 · 仅供娱乐", 70, 1130);

  document.getElementById("posterModal").classList.remove("hidden");
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function downloadPoster() {
  const canvas = document.getElementById("posterCanvas");
  const link = document.createElement("a");
  link.download = "时间旅人测试结果.png";
  link.href = canvas.toDataURL("image/png");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // 下载成功提示
  const btn = event.target;
  const originalText = btn.textContent;
  btn.textContent = "✅ 已保存到下载目录";
  btn.disabled = true;
  setTimeout(() => {
    btn.textContent = originalText;
    btn.disabled = false;
  }, 2000);
}

loadProgress();
refreshStartPage();
