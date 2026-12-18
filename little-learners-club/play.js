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
  ],
  four: [
    {...game("Story Detective", "📖", "Read a story and look for clues about its characters and theme.", [
      q("Why did Mari ask the office for spare cardboard?", "", ["To make a sign for the garden", "To build a cover for the book box", "To pack books to take home"], "To build a cover for the book box", "Reread what Mari noticed about the pages and what she built afterward."),
      q("What does the word soggy mean in this story?", "", ["Wet and soft", "Old and dusty", "Smooth and clean"], "Wet and soft", "The rain changed the pages. What would water do to paper?"),
      q("Which detail shows that Mari tested her idea before trusting it?", "", ["She asked for spare cardboard.", "She watched water roll off the cover.", "A student added a comic."], "She watched water roll off the cover.", "Look for the step where Mari checked what happened when it rained."),
      q("What can you infer about the student who added a comic?", "", ["They probably wanted to help keep the book swap going.", "They probably did not know books were in the box.", "They probably wanted the box moved indoors."], "They probably wanted to help keep the book swap going.", "Think about what adding a book lets the next reader do."),
      q("Which lesson fits the story best?", "", ["A shared problem can be solved with care and teamwork.", "New books should always be kept inside.", "It is better not to change a plan once it starts."], "A shared problem can be solved with care and teamwork.", "Think about how Mari and the other student both helped.")
    ]), passage:{title:"The Rainy-Day Book Swap", paragraphs:[
      "Every Friday, students left books to trade in a box outside the school office. After a rainstorm, Mari opened the box and found the top pages soggy. She could have moved the box inside, but she knew families often stopped by after the office closed.",
      "Mari asked the office for spare cardboard. She folded it into a slanted cover and wrapped it with a leftover piece of waterproof tablecloth. When it rained again, she watched water roll off the cover instead of dripping into the box.",
      "The next Friday, a younger student slipped a comic into the dry box. A note on its cover read, “For the next reader.” Mari smiled. Now the box could stay where everyone could reach it."
    ]}},
    {...game("Fact Finder", "🔎", "Read a short article and use details to answer questions.", [
      q("What is the main idea of the passage?", "", ["Rain gardens catch runoff and give it time to soak in.", "Rain gardens only work when they have tall plants.", "Puddles always mean the ground is too dry."], "Rain gardens catch runoff and give it time to soak in.", "Look for the idea that connects the garden’s shape, plants, and soil."),
      q("What does runoff mean here?", "", ["Water that flows over a surface", "Soil that has dried in the sun", "Water stored deep underground"], "Water that flows over a surface", "The first paragraph tells where the water goes after falling on the roof."),
      q("Why is the center of the rain garden lower than the edges?", "", ["To hold water temporarily", "To keep the flowers hidden", "To make the roots grow upward"], "To hold water temporarily", "Think about how water moves toward a low spot."),
      q("Which detail explains why the students checked the garden two days later?", "", ["The water is supposed to soak in rather than stand for days.", "The planted flowers need two days to open.", "The path dries only when the students return."], "The water is supposed to soak in rather than stand for days.", "Compare what they saw after the storm with what they saw two days later."),
      q("What change did the class observe after planting the garden?", "", ["Less water collected on the path.", "More water ran off the roof.", "The school roof stopped getting wet."], "Less water collected on the path.", "Look for the change reported in the last paragraph.")
    ]), passage:{title:"A Garden That Catches Rain", paragraphs:[
      "After heavy rain, water ran off the school roof and across the walking path. Water that travels over a surface like this is called runoff. To keep some of it off the path, a class planted a rain garden near a downspout.",
      "A rain garden has a shallow dip in the center. The dip holds water for a short time, giving it a chance to soak into the soil. Deep-rooted plants help water move into the ground and keep the soil from washing away.",
      "After the next storm, the class saw water in the garden but fewer puddles on the path. Two days later, the garden had no standing water. The students recorded both observations so they could compare what happened during different storms."
    ]}}
  ],
  five: [
    game("Fraction Workshop", "¾", "Add, subtract, multiply, and divide fractions.", [
      q("What is 2/3 + 1/4?", "", ["3/7", "11/12", "3/4"], "11/12", "Use twelfths: 2/3 is 8/12 and 1/4 is 3/12.", "What is two thirds plus one fourth?"),
      q("What is 1 1/2 − 3/4?", "", ["3/4", "1/4", "1 1/4"], "3/4", "One and one half is six fourths. Take away three fourths.", "What is one and one half minus three fourths?"),
      q("What is 2/3 of 3/5?", "", ["2/5", "5/8", "1/5"], "2/5", "Multiply across to get 6/15, then simplify.", "What is two thirds of three fifths?"),
      q("Three friends share 1/2 pound of trail mix equally. How much does each get?", "", ["1/5 pound", "1/6 pound", "1 1/2 pounds"], "1/6 pound", "Divide one half into three equal pieces."),
      q("A recipe needs 3/4 cup of oats. How much do two batches need?", "", ["1 1/2 cups", "1 1/4 cups", "3/8 cup"], "1 1/2 cups", "Double three fourths. Six fourths is one whole and two fourths.")
    ]),
    game("Decimal Dash", "0.01", "Compare place values and work with decimals to the hundredths.", [
      q("Which decimal is greatest?", "", ["0.56", "0.65", "0.60"], "0.65", "Compare tenths first. If they match, compare hundredths."),
      q("What is 4.08 + 2.7?", "", ["6.78", "6.15", "7.05"], "6.78", "Line up the decimal points. Write 2.7 as 2.70."),
      q("What is 7.00 − 2.46?", "", ["5.46", "4.54", "4.64"], "4.54", "Subtract 2.46 from 7.00. Check by adding your answer to 2.46."),
      q("What is 0.6 × 0.4?", "", ["2.4", "0.24", "0.024"], "0.24", "Six tenths times four tenths is 24 hundredths."),
      q("Three identical notebooks cost $10.50 in all. What is the price of one notebook?", "", ["$3.15", "$3.05", "$3.50"], "$3.50", "Share 10 dollars and 50 cents among three notebooks.")
    ]),
    game("Volume Builders", "▣", "Find how many unit cubes fit inside rectangular boxes.", [
      q("A box is 5 cm long, 3 cm wide, and 4 cm high. What is its volume?", "", ["12 cubic cm", "60 cubic cm", "24 cubic cm"], "60 cubic cm", "There are 5 × 3 cubes in each layer and 4 layers."),
      q("A crate has a base area of 18 square inches and is 3 inches tall. What is its volume?", "", ["54 cubic inches", "21 cubic inches", "6 cubic inches"], "54 cubic inches", "Multiply the base area by the height."),
      q("A rectangular box has a volume of 48 cubic feet. Its base is 4 feet by 3 feet. How tall is it?", "", ["12 feet", "6 feet", "4 feet"], "4 feet", "Each layer has 12 cubic feet. How many layers make 48?"),
      q("Which two boxes have the same volume? All dimensions are in units.", "", ["2 × 3 × 6 and 3 × 3 × 4", "2 × 2 × 5 and 2 × 3 × 5", "1 × 4 × 5 and 2 × 2 × 4"], "2 × 3 × 6 and 3 × 3 × 4", "Multiply all three dimensions for each box, then compare."),
      q("A solid is built from two boxes with no overlap. One holds 24 unit cubes and the other holds 16. What is the total volume?", "", ["8 cubic units", "40 cubic units", "384 cubic units"], "40 cubic units", "Add the cubes in both boxes. None are counted twice.")
    ])
  ]
};
if (typeof module === "object") module.exports = curriculum;
if (typeof document !== "undefined") {
const id = name => document.getElementById(name);
const gradeNames = {k:"Kindergarten", one:"First Grade", four:"Fourth Grade Reading", five:"Fifth Grade Math"};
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
const completed = Object.fromEntries(Object.keys(curriculum).map((key) => [key, new Set()]));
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
  id("trailText").textContent = nextGame < 0 ? "Pip is cheering for you. Play any game again, or try another grade." :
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
const practiceContent = {
  early: ["Practice charts", "Explore numbers to 100 or practice your kindergarten words."],
  four: ["Fourth Grade Reading Practice", "Try a short passage and use clues from the text to check your thinking."],
  five: ["Fifth Grade Math Practice", "Review fractions, decimal place value, and volume with worked examples."]
};
function updatePractice() {
  const key = grade === "four" || grade === "five" ? grade : "early";
  for (const name of Object.keys(practiceContent)) {
    id("practice-" + name).hidden = name !== key;
  }
  if (key !== "early") {
    id("wordPractice").open = false;
    id("numberPractice").open = false;
  }
  const [heading, description] = practiceContent[key];
  id("practiceTitle").textContent = heading;
  id("practiceIntro").textContent = description;
  id("practiceLink").textContent = ({early:"Practice charts",four:"Reading practice",five:"Math practice"})[key];
}
levelButtons.forEach(button => button.addEventListener("click", () => {
  const newGrade = button.dataset.grade;
  if (newGrade === grade) return;
  grade = newGrade;
  levelButtons.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
  renderCards(); updatePractice(); id("levelNote").textContent = gradeNames[grade] + " games";
}));

const speechAvailable = () => Boolean(window.speechSynthesis && typeof SpeechSynthesisUtterance === "function");
function start() {
  view.hidden = false; main.hidden = true; footer.hidden = true; finished = false;
  id("gameLevel").textContent = gradeNames[grade];
  const passage = current.passage;
  id("readingPanel").hidden = !passage;
  answerArea.classList.toggle("reading-answers", Boolean(passage));
  id("readingTitle").textContent = passage?.title || "";
  id("readingText").replaceChildren(...(passage?.paragraphs || []).map((text) => {
    const p = document.createElement("p"); p.textContent = text; return p;
  }));
  id("listenPassage").hidden = !speechAvailable();
  showQuestion();
}
function showQuestion() {
  cancelSpeech(); locked = false; next.hidden = true; continueTrail.hidden = true; next.className = "primary"; hint.disabled = false; feedback.textContent = ""; delete feedback.dataset.mood; answerArea.replaceChildren();
  title.textContent = current.title;
  const item = current.questions[index];
  id("progress").value = index; id("roundLabel").textContent = "Question " + (index+1) + " of " + current.questions.length;
  id("promptBlock").hidden = false; id("prompt").textContent = item.prompt;
  id("clue").textContent = item.clue;
  id("clue").hidden = !item.clue;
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
  listen.hidden = !speechAvailable();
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
function speak(text) {
  if (!speechAvailable() || !text) return;
  cancelSpeech();
  const u = new SpeechSynthesisUtterance(text);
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
}
listen.addEventListener("click", () => speak(current.questions[index].heard));
id("listenPassage").addEventListener("click", () => {
  if (current.passage) speak([current.passage.title, ...current.passage.paragraphs].join(". "));
});
renderCards();
}
