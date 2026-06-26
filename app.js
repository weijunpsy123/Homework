const state = {
  submitted: false,
  wrongOnly: false,
  answers: new Map()
};

const listEl = document.querySelector("#questionList");
const totalEl = document.querySelector("#totalCount");
const answeredEl = document.querySelector("#answeredCount");
const chapterFilter = document.querySelector("#chapterFilter");
const resultPanel = document.querySelector("#resultPanel");
const scoreValue = document.querySelector("#scoreValue");
const resultText = document.querySelector("#resultText");
const rightCount = document.querySelector("#rightCount");
const wrongCount = document.querySelector("#wrongCount");
const blankCount = document.querySelector("#blankCount");
const submitBtn = document.querySelector("#submitBtn");
const wrongOnlyBtn = document.querySelector("#wrongOnlyBtn");
const resetBtn = document.querySelector("#resetBtn");
const jumpInput = document.querySelector("#jumpInput");
const jumpBtn = document.querySelector("#jumpBtn");
const urlInput = document.querySelector("#urlInput");
const qrBtn = document.querySelector("#qrBtn");
const qrImage = document.querySelector("#qrImage");

const normalize = (value) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, "")
    .replace(/[（）]/g, (m) => (m === "（" ? "(" : ")"))
    .toLowerCase();

function isCorrect(question, value) {
  if (!value) return false;
  if (question.type === "blank") {
    return question.answer.map(normalize).includes(normalize(value));
  }
  return value === question.answer;
}

function getAnswer(question) {
  return state.answers.get(question.id) || "";
}

function hasAnswer(value) {
  return String(value || "").trim().length > 0;
}

function getStats() {
  let right = 0;
  let wrong = 0;
  let blank = 0;
  for (const question of window.QUESTIONS) {
    const answer = getAnswer(question);
    if (!hasAnswer(answer)) blank += 1;
    else if (isCorrect(question, answer)) right += 1;
    else wrong += 1;
  }
  return { right, wrong, blank, score: right };
}

function updateAnsweredCount() {
  answeredEl.textContent = [...state.answers.values()].filter(hasAnswer).length;
}

function answerLabel(question) {
  return Array.isArray(question.answer) ? question.answer[0] : question.answer;
}

function updateScorePanel() {
  if (resultPanel.classList.contains("hidden")) return;
  const stats = getStats();
  scoreValue.textContent = stats.score;
  rightCount.textContent = stats.right;
  wrongCount.textContent = stats.wrong;
  blankCount.textContent = stats.blank;
  resultText.textContent =
    stats.score >= 90
      ? "掌握度很好，可以重点复盘错题解释。"
      : stats.score >= 75
        ? "整体不错，建议把错题和未答题再过一遍。"
        : "建议按章节筛选复习，先补定义、分类和经典理论。";
}

function revealQuestionFeedback(question) {
  const card = document.querySelector(`#q-${question.id}`);
  if (!card) return;
  const answer = getAnswer(question);
  const feedback = card.querySelector("[data-role='feedback']");
  card.classList.remove("correct", "wrong", "unanswered", "hidden");

  if (!hasAnswer(answer)) {
    feedback.innerHTML = "";
    if (state.wrongOnly) card.classList.add("hidden");
    return;
  }

  const correct = isCorrect(question, answer);
  card.classList.add(correct ? "correct" : "wrong");
  if (state.wrongOnly && correct) card.classList.add("hidden");

  const status = correct
    ? "<strong class='ok'>回答正确</strong>"
    : "<strong class='bad'>回答错误</strong>";
  feedback.innerHTML = `
    <p>${status}。正确答案：<strong>${answerLabel(question)}</strong></p>
    <p>${question.explanation}</p>
  `;
}

function createQuestionCard(question) {
  const card = document.createElement("article");
  card.className = "question-card";
  card.id = `q-${question.id}`;
  card.dataset.chapter = question.chapter;

  const head = document.createElement("div");
  head.className = "question-head";
  head.innerHTML = `
    <div>
      <p class="meta">第 ${question.id} 题 · ${question.source}</p>
      <h3 class="question-title">${question.question}</h3>
    </div>
    <span class="tag">${question.type === "choice" ? "选择题" : "填空题"}</span>
  `;
  card.appendChild(head);

  if (question.type === "choice") {
    const options = document.createElement("div");
    options.className = "option-list";
    question.options.forEach((option, index) => {
      const label = document.createElement("label");
      label.className = "option";
      label.innerHTML = `
        <input type="radio" name="q-${question.id}" value="${option}">
        <span>${String.fromCharCode(65 + index)}. ${option}</span>
      `;
      options.appendChild(label);
    });
    options.addEventListener("change", (event) => {
      state.answers.set(question.id, event.target.value);
      updateAnsweredCount();
      revealQuestionFeedback(question);
      updateScorePanel();
    });
    card.appendChild(options);
  } else {
    const input = document.createElement("input");
    input.className = "blank-answer";
    input.type = "text";
    input.placeholder = "请输入答案";
    input.addEventListener("input", () => {
      state.answers.set(question.id, input.value);
      updateAnsweredCount();
      revealQuestionFeedback(question);
      updateScorePanel();
    });
    card.appendChild(input);
  }

  const feedback = document.createElement("div");
  feedback.className = "feedback";
  feedback.dataset.role = "feedback";
  card.appendChild(feedback);
  return card;
}

function renderQuestions() {
  listEl.innerHTML = "";
  const selected = chapterFilter.value || "all";
  const fragment = document.createDocumentFragment();
  for (const question of window.QUESTIONS) {
    if (selected !== "all" && question.chapter !== selected) continue;
    const card = createQuestionCard(question);
    fragment.appendChild(card);
  }
  listEl.appendChild(fragment);
  restoreAnswers();
  applyResults();
}

function restoreAnswers() {
  for (const question of window.QUESTIONS) {
    const answer = getAnswer(question);
    const card = document.querySelector(`#q-${question.id}`);
    if (!card || !answer) continue;
    if (question.type === "choice") {
      const input = card.querySelector(`input[value="${CSS.escape(answer)}"]`);
      if (input) input.checked = true;
    } else {
      card.querySelector("input").value = answer;
    }
  }
}

function applyResults() {
  for (const question of window.QUESTIONS) {
    const card = document.querySelector(`#q-${question.id}`);
    if (!card) continue;
    const answer = getAnswer(question);
    card.classList.remove("correct", "wrong", "unanswered", "hidden");
    const feedback = card.querySelector("[data-role='feedback']");

    if (!hasAnswer(answer)) {
      if (state.submitted) {
        card.classList.add("unanswered");
        feedback.innerHTML = `
          <p><strong class='bad'>未作答</strong>。正确答案：<strong>${answerLabel(question)}</strong></p>
          <p>${question.explanation}</p>
        `;
      } else {
        feedback.innerHTML = "";
      }
      if (state.wrongOnly) card.classList.add("hidden");
      continue;
    }

    const correct = isCorrect(question, answer);
    card.classList.add(correct ? "correct" : "wrong");
    if (state.wrongOnly && correct) card.classList.add("hidden");
    const status = correct
      ? "<strong class='ok'>回答正确</strong>"
      : "<strong class='bad'>回答错误</strong>";
    feedback.innerHTML = `
      <p>${status}。正确答案：<strong>${answerLabel(question)}</strong></p>
      <p>${question.explanation}</p>
    `;
  }
}

function submitQuiz() {
  state.submitted = true;
  state.wrongOnly = false;
  wrongOnlyBtn.disabled = false;
  wrongOnlyBtn.textContent = "只看错题";
  resultPanel.classList.remove("hidden");
  updateScorePanel();
  applyResults();
  resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetQuiz() {
  state.submitted = false;
  state.wrongOnly = false;
  state.answers.clear();
  resultPanel.classList.add("hidden");
  wrongOnlyBtn.disabled = true;
  wrongOnlyBtn.textContent = "只看错题";
  updateAnsweredCount();
  renderQuestions();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setupChapters() {
  const chapters = [...new Set(window.QUESTIONS.map((q) => q.chapter))];
  chapters.forEach((chapter) => {
    const option = document.createElement("option");
    option.value = chapter;
    option.textContent = chapter;
    chapterFilter.appendChild(option);
  });
}

function setQr(url) {
  const target = url || window.location.href;
  urlInput.value = target;
  qrImage.src = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=12&data=${encodeURIComponent(target)}`;
}

submitBtn.addEventListener("click", submitQuiz);
resetBtn.addEventListener("click", resetQuiz);
wrongOnlyBtn.addEventListener("click", () => {
  state.wrongOnly = !state.wrongOnly;
  wrongOnlyBtn.textContent = state.wrongOnly ? "显示全部" : "只看错题";
  applyResults();
});
chapterFilter.addEventListener("change", renderQuestions);
jumpBtn.addEventListener("click", () => {
  const id = Number(jumpInput.value);
  const target = document.querySelector(`#q-${id}`);
  if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
});
qrBtn.addEventListener("click", () => setQr(urlInput.value.trim()));

totalEl.textContent = window.QUESTIONS.length;
jumpInput.max = window.QUESTIONS.length;
setupChapters();
renderQuestions();
updateAnsweredCount();
setQr(window.location.href);
