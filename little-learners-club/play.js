"use strict";

const q = (prompt, clue, options, correct, hint, heard = prompt) => ({prompt, clue, options, correct, hint, heard});
const game = (title, icon, copy, questions) => ({title, icon, copy, questions});
const pictures = {"🍎":"apple","🍌":"banana","🍓":"strawberry","🐸":"frog","🐝":"bee","🦋":"butterfly","🚀":"rocket","🚁":"helicopter","✈️":"airplane","🌻":"sunflower","🌷":"tulip","🌵":"cactus","🐱":"cat","🐶":"dog","🐰":"rabbit"};
const match = (clue, options, hint) => q("Tap the same picture.", clue, options, clue, hint, "Tap the picture that matches the " + pictures[clue] + ".");
const curriculum = {
  k: [
    game("Picture Match", "🧩", "Find the picture that looks the same.", [
      match("🍎", ["🍌", "🍎", "🍓"], "Look for the apple with a little leaf."),
      match("🐸", ["🐸", "🐝", "🦋"], "Look for the green frog face."),
      match("🚀", ["🚁", "✈️", "🚀"], "Look for the rocket pointing up."),
      match("🌻", ["🌷", "🌻", "🌵"], "Look for the sunflower with yellow petals."),
      match("🐰", ["🐰", "🐱", "🐶"], "Look for the rabbit with long ears.")
    ]),
    game("Letter Match", "Aa", "Match big letters to little letters.", [
      q("Which little letter matches A?", "A", ["a", "o", "c"], "a", "Look for little a.", "Which lowercase letter matches uppercase A?"),
      q("Which little letter matches M?", "M", ["n", "w", "m"], "m", "Look for little m.", "Which lowercase letter matches uppercase M?"),
      q("Which little letter matches T?", "T", ["i", "t", "l"], "t", "Look for a letter with a line across its stem."),
      q("Which little letter matches S?", "S", ["z", "c", "s"], "s", "Look for a shape that curves like a snake."),
      q("Which little letter matches B?", "B", ["b", "d", "p"], "b", "Little b starts with a tall line on the left.")
    ]),
    game("Count & Tap", "123", "Count the pictures and tap the number.", [
      q("How many apples?", "🍎 🍎 🍎", ["2", "3", "4"], "3", "Touch each apple once as you count."),
      q("How many balloons?", "🎈 🎈 🎈 🎈 🎈", ["4", "6", "5"], "5", "Start at the left and count one at a time."),
      q("How many frogs?", "🐸 🐸", ["2", "1", "3"], "2", "Count the first frog, then the next one."),
      q("How many flowers?", "🌻 🌻 🌻 🌻", ["3", "4", "5"], "4", "Point to each flower as you count."),
      q("How many butterflies?", "🦋 🦋 🦋 🦋 🦋 🦋", ["7", "5", "6"], "6", "Count slowly from left to right.")
    ]),
    game("Pattern Play", "● ■", "Find what comes next in a repeating pattern.", [
      q("What comes next?", "● ■ ● ■ ?", ["● Circle", "■ Square", "▲ Triangle"], "● Circle", "The pattern starts again with a circle.", "Circle, square, circle, square. What comes next?"),
      q("What comes next?", "▲ ● ▲ ● ?", ["■ Square", "▲ Triangle", "● Circle"], "▲ Triangle", "Look for the shape that started the pattern.", "Triangle, circle, triangle, circle. What comes next?"),
      q("What comes next?", "■ ■ ● ■ ■ ?", ["▲ Triangle", "■ Square", "● Circle"], "● Circle", "Two squares come before each circle.", "Square, square, circle, square, square. What comes next?"),
      q("What comes next?", "🐸 🐝 🐸 🐝 ?", ["🐸 Frog", "🐝 Bee", "🦋 Butterfly"], "🐸 Frog", "A frog comes after each bee.", "Frog, bee, frog, bee. What comes next?"),
      q("What comes next?", "● ● ▲ ● ● ?", ["■ Square", "▲ Triangle", "● Circle"], "▲ Triangle", "Two circles come before each triangle.", "Circle, circle, triangle, circle, circle. What comes next?")
    ])
  ],
  one: [
    game("Word Builder", "CAt", "Fill in a missing letter to make a word.", [
      q("Fill in the missing letter to spell CAT.", "C _ T", ["E", "A", "O"], "A", "Say “cat” slowly and listen for the middle sound."),
      q("Fill in the missing letter to spell DOG.", "D _ G", ["O", "E", "I"], "O", "Say “dog” slowly and listen for the middle sound."),
      q("Fill in the missing letter to spell SUN.", "_ U N", ["R", "M", "S"], "S", "What sound do you hear first in “sun”?"),
      q("Fill in the missing letter to spell MAP.", "M A _", ["T", "P", "M"], "P", "What sound do you hear last in “map”?"),
      q("Fill in the missing letter to spell FISH.", "F _ S H", ["A", "U", "I"], "I", "Listen for the vowel sound in “fish.”")
    ]),
    game("Math Mission", "2+3", "Add and subtract numbers up to 10.", [
      q("What is 2 plus 3?", "2 + 3", ["4", "5", "6"], "5", "Start at 2 and count up 3 more."),
      q("What is 7 minus 2?", "7 − 2", ["5", "6", "4"], "5", "Start at 7 and count back 2."),
      q("What is 4 plus 4?", "4 + 4", ["6", "7", "8"], "8", "Double 4, or count up 4 from 4."),
      q("What is 10 minus 3?", "10 − 3", ["6", "7", "8"], "7", "Start at 10 and count back 3."),
      q("What is 6 plus 3?", "6 + 3", ["9", "8", "10"], "9", "Start at 6 and count up 3 more.")
    ]),
    game("Number Patterns", "2·4·6", "Skip-count and fill in the missing number.", [
      q("Count by 2s. What comes next?", "2, 4, 6, ?", ["7", "8", "10"], "8", "Add 2 to the last number.", "Count by twos. Two, four, six. What comes next?"),
      q("Count by 5s. What comes next?", "5, 10, 15, ?", ["20", "16", "25"], "20", "Add 5 to 15.", "Count by fives. Five, ten, fifteen. What comes next?"),
      q("Count by 10s. Find the missing number.", "10, ?, 30, 40", ["15", "25", "20"], "20", "Add 10 to the first number.", "Count by tens. Ten, blank, thirty, forty. What is missing?"),
      q("Count by 2s. Find the missing number.", "6, 8, ?, 12", ["10", "9", "11"], "10", "Add 2 to 8.", "Count by twos. Six, eight, blank, twelve. What is missing?"),
      q("Count by 5s. What comes next?", "20, 25, 30, ?", ["40", "31", "35"], "35", "Add 5 to 30.", "Count by fives. Twenty, twenty-five, thirty. What comes next?")
    ])
  ]
};
if (typeof module === "object") module.exports = curriculum;
if (typeof document !== "undefined") {
const id = name => document.getElementById(name);
const gradeNames = {k:"Kindergarten", one:"First Grade"};
const main = document.querySelector("main"), footer = document.querySelector("footer"), view = id("gameView");
const answerArea = id("answers"), title = id("gameTitle"), next = id("next"), listen = id("listen"), hint = id("hint"), feedback = id("feedback");
const cards = id("cards"), levelButtons = [...document.querySelectorAll("[data-grade]")];
const starsKey = "bam.little-learners-club.stars.v1";
function loadStars() {
  try {
    const value = Number(localStorage.getItem(starsKey));
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch { return 0; }
}
let grade = "k", played = loadStars(), index = 0, current, locked = false, finished = false, cardIndex = 0;
const completed = {k: new Set(), one: new Set()};
const continueTrail = id("continueTrail");
function recommended() {
  return curriculum[grade].findIndex((_, n) => !completed[grade].has(n));
}
function choose(n) {
  cardIndex = n; current = curriculum[grade][n]; index = 0; start();
}
function renderTrail() {
  const list = curriculum[grade], total = completed[grade].size, nextGame = recommended();
  id("trailTitle").textContent = nextGame < 0 ? "You finished the trail!" :
    (total ? "Try " : "Start with ") + list[nextGame].title;
  id("trailText").textContent = nextGame < 0 ? "Pip is cheering for you. Play any game again, or try the other grade." :
    "Follow Pip one game at a time, or choose any game below.";
  id("trailCount").textContent = total + " of " + list.length + " games finished";
  const dots = id("trailDots"); dots.replaceChildren();
  list.forEach((_, n) => {
    const dot = document.createElement("span");
    dot.className = completed[grade].has(n) ? "trail-dot done" : n === nextGame ? "trail-dot upcoming" : "trail-dot";
    dot.textContent = completed[grade].has(n) ? "✓" : n + 1;
    dots.appendChild(dot);
  });
  const launch = id("trailPlay");
  launch.textContent = nextGame < 0 ? "Play again" : total ? "Keep going" : "Start here";
  launch.setAttribute("aria-label", launch.textContent + ": " + list[Math.max(0,nextGame)].title);
  cards.dataset.count = list.length;
}
id("trailPlay").addEventListener("click", () => choose(Math.max(0,recommended())));
continueTrail.addEventListener("click", () => { const n = recommended(); if (finished && n >= 0) choose(n); });
const updateStars = () => { id("starCount").textContent = played + (played === 1 ? " star" : " stars"); };
function earnStar() {
  played = Math.min(Number.MAX_SAFE_INTEGER, Math.max(played, loadStars()) + 1);
  try { localStorage.setItem(starsKey, String(played)); } catch { /* Keep playing if storage is unavailable. */ }
  updateStars();
}
window.addEventListener("storage", (event) => {
  if (event.key !== starsKey && event.key !== null) return;
  played = loadStars();
  updateStars();
});
updateStars();
const cancelSpeech = () => window.speechSynthesis?.cancel();

function closeGame(focus = true) {
  cancelSpeech(); view.hidden = true; main.hidden = false; footer.hidden = false;
  if (focus) { const card = cards.children[cardIndex]; card?.focus({preventScroll:true}); id("games").scrollIntoView({behavior:"instant"}); }
}
function renderCards() {
  cards.replaceChildren();
  curriculum[grade].forEach((activity, n) => {
    const button = document.createElement("button"); button.className = "card"; button.type = "button";
    for (const [klass, content] of [["card-icon c"+n,activity.icon],["card-title",activity.title],["card-copy",activity.copy],["play","Play game"]]) {
      const span = document.createElement("span"); span.className = klass; span.textContent = content;
      if (klass.startsWith("card-icon") || klass === "play") span.setAttribute("aria-hidden","true");
      button.appendChild(span);
    }
    if (completed[grade].has(n)) {
      const done = document.createElement("span"); done.className = "card-done";
      done.textContent = "✓ Finished"; button.appendChild(done);
    }
    button.addEventListener("click", () => choose(n));
    cards.appendChild(button);
  });
  renderTrail();
}
levelButtons.forEach(button => button.addEventListener("click", () => {
  const newGrade = button.dataset.grade;
  if (newGrade === grade) return;
  grade = newGrade;
  levelButtons.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
  renderCards(); id("levelNote").textContent = gradeNames[grade] + " games";
}));

function start() {
  view.hidden = false; main.hidden = true; footer.hidden = true; finished = false;
  id("gameLevel").textContent = gradeNames[grade]; showQuestion();
}
function showQuestion() {
  cancelSpeech(); locked = false; next.hidden = true; continueTrail.hidden = true; next.className = "primary"; hint.disabled = false; feedback.textContent = ""; delete feedback.dataset.mood; answerArea.replaceChildren();
  title.textContent = current.title;
  const item = current.questions[index];
  id("progress").value = index; id("roundLabel").textContent = "Question " + (index+1) + " of " + current.questions.length;
  id("promptBlock").hidden = false; id("prompt").textContent = item.prompt;
  id("clue").textContent = item.clue;
  const isPictureMatch = current.title === "Picture Match";
  const isCounting = current.title === "Count & Tap";
  id("clue").classList.toggle("match-clue",isPictureMatch);
  id("clue").setAttribute("aria-hidden", String(!isPictureMatch && !isCounting));
  if (isPictureMatch) {
    id("clue").setAttribute("aria-label","Picture to match: " + pictures[item.clue]);
    id("clue").setAttribute("role","img");
  } else if (isCounting) {
    const name = item.prompt.replace("How many ","").replace("?","");
    const sequence = item.clue.trim().split(/\s+/).map(() => ({apples:"apple",balloons:"balloon",frogs:"frog",flowers:"flower",butterflies:"butterfly"})[name]).join(", ");
    id("clue").setAttribute("aria-label", sequence);
    id("clue").setAttribute("role","img");
  } else { id("clue").removeAttribute("aria-label"); id("clue").removeAttribute("role"); }
  if (item.heard !== item.prompt) id("prompt").setAttribute("aria-label",item.heard); else id("prompt").removeAttribute("aria-label");
  listen.hidden = !(window.speechSynthesis && typeof SpeechSynthesisUtterance === "function");
  item.options.forEach(option => {
    const b = document.createElement("button"); b.type = "button"; b.className = "answer"; b.textContent = option;
    if (isPictureMatch) { b.classList.add("match-choice"); b.setAttribute("aria-label", pictures[option]); }
    b.addEventListener("click", () => {
      if (locked) return;
      for (const el of answerArea.children) el.classList.remove("retry");
      if (option !== item.correct) { b.classList.add("retry"); feedback.dataset.mood = "hint"; feedback.textContent = "That’s okay. Try again! " + item.hint; return; }
      b.classList.add("good"); locked = true; earnStar();
      for (const el of answerArea.children) el.setAttribute("aria-disabled","true");
      id("progress").value = index + 1; hint.disabled = true; feedback.dataset.mood = "good"; feedback.textContent = "You got it! You earned a star.";
      next.textContent = index + 1 === current.questions.length ? "See my stars" : "Next question";
      next.hidden = false; next.focus({preventScroll:true});
    });
    answerArea.appendChild(b);
  });
  window.scrollTo(0,0); title.focus({preventScroll:true});
}
function finishGame() {
  cancelSpeech(); finished = true; title.textContent = "You did it!";
  id("promptBlock").hidden = true; listen.hidden = true; answerArea.replaceChildren();
  id("roundLabel").textContent = "Game complete";
  completed[grade].add(cardIndex);
  renderCards();
  const nextGame = recommended();
  continueTrail.hidden = nextGame < 0;
  if (nextGame >= 0) continueTrail.setAttribute("aria-label", "Try the next game: " + curriculum[grade][nextGame].title);
  next.className = nextGame < 0 ? "primary" : "secondary";
  feedback.dataset.mood = "good"; feedback.textContent = "You earned " + current.questions.length + " stars in " + current.title + "!";
  next.textContent = "Play again"; next.hidden = false; title.focus();
}
next.addEventListener("click", () => {
  if (finished) { index = 0; start(); }
  else if (locked) { index += 1; if (index < current.questions.length) showQuestion(); else finishGame(); }
});
id("back").addEventListener("click", () => closeGame());
document.addEventListener("keydown", event => { if (event.key === "Escape" && !view.hidden) closeGame(); });
hint.addEventListener("click", () => {
  if (locked || finished) return;
  feedback.dataset.mood = "hint";
  feedback.textContent = "Hint: " + current.questions[index].hint;
});
listen.addEventListener("click", () => {
  cancelSpeech();
  const item = current.questions[index];
  const u = new SpeechSynthesisUtterance(item.heard);
  u.lang = "en-US";
  u.rate = 0.66;
  u.pitch = 0.92;
  u.volume = 0.72;
  const available = window.speechSynthesis.getVoices();
  const english = available.filter(v => v.localService && v.lang.toLowerCase().replace("_", "-") === "en-us");
  const voice = english.find(v => /premium|enhanced|natural/i.test(v.name)) ||
    english.find(v => v.default) || english[0];
  if (voice) u.voice = voice;
  u.onerror = event => { if (!["canceled","interrupted"].includes(event.error)) feedback.textContent = "Sound isn’t available on this device."; };
  window.speechSynthesis.speak(u);
});
renderCards();
}
