"use strict";

const wordModules = {
 A: ["I","you","we","he","she","they"],
 B: ["a","the","this","that","these","those"],
 C: ["am","is","are","was","were","be"],
 D: ["go","play","look","help","see","stop"],
 E: ["in","on","at","by","up","out"],
 F: ["who","what","when","where","why","how"],
 G: ["and","but","or","so","then","because"],
 H: ["can","do","did","not","will","have"]
};
const wordGroupNames = {
 A:"People", B:"Pointing words", C:"Being words", D:"Actions",
 E:"Position words", F:"Question words", G:"Joining words", H:"Helper words"
};
function shuffleWords(words, random = Math.random) {
 const copy=[...words];
 for (let n=copy.length-1;n>0;n--) {
  const index=Math.floor(random()*(n+1));
  [copy[n],copy[index]]=[copy[index],copy[n]];
 }
 return copy;
}
function wordHuntRound(words, random = Math.random) {
 return shuffleWords(words,random).slice(0,5).map(word => ({
  word,choices:shuffleWords([word,...shuffleWords(words.filter(w=>w!==word),random).slice(0,2)],random)
 }));
}
if (typeof module === "object") module.exports = {wordModules,wordHuntRound};
if (typeof document !== "undefined") {
 const node = name => document.getElementById(name);
 const voiceStatus = node("voiceStatus");
 const grid = node("hundredGrid"), numberStatus = node("numberStatus");
 const finder = node("findNumber"), tens = node("showTens"), sayNumber = node("sayNumber");
 const wordModule = node("wordModule"), chips = node("wordChips"), face = node("wordFace"), pos = node("wordPosition"), sayWord = node("sayWord");
 const voicesAvailable = !!(window.speechSynthesis && typeof SpeechSynthesisUtterance === "function");
 const wordClips = window.littleLearnersWordAudio || {};
 const wordAudio = typeof Audio === "function" && Object.keys(wordClips).length ? new Audio() : null;
 const wordAudioAvailable = Boolean(wordAudio || voicesAvailable);
 function playWord(word, onError) {
  stopWordAudio();
  const version = utteranceVersion;
  const fail = () => { if (version === utteranceVersion) onError(); };
  if (!wordAudio || !Object.hasOwn(wordClips, word)) { speak(word, fail); return; }
  try {
   wordAudio.onerror = fail;
   wordAudio.src = "data:audio/mpeg;base64," + wordClips[word];
   wordAudio.play()?.catch(error => { if (error?.name !== "AbortError") fail(); });
  } catch { fail(); }
 }
 let selected = 0, target = 0, hunt = false, found = false, showTens = false, currentWord = 0;
 const speak = (text, onError) => {
  if (!voicesAvailable) { onError(); return; }
  const engine = window.speechSynthesis;
  engine.cancel();
  const phrase = new SpeechSynthesisUtterance(text);
  phrase.lang = "en-US"; phrase.rate = .66; phrase.pitch = .92; phrase.volume = .72;
  const options = engine.getVoices().filter(v => v.localService && /^en[-_]us$/i.test(v.lang));
  const voice = options.find(v => /enhanced|premium|natural/i.test(v.name)) || options.find(v => v.default) || options[0];
  if (voice) phrase.voice = voice;
  phrase.onerror = e => { if (!["canceled","interrupted"].includes(e.error)) onError(); };
  engine.speak(phrase);
 };
 const pill = (label, fn) => {
  const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.addEventListener("click", fn); return b;
 };
 const markNumber = number => {
  if (selected) grid.children[selected-1].setAttribute("aria-pressed","false");
  selected = number;
  if (selected) grid.children[selected-1].setAttribute("aria-pressed","true");
 };
 const showPrompt = message => { numberStatus.textContent = message; };
 for (let n = 1; n <= 100; n++) {
  const b = pill(n, () => {
   if (hunt && found) return;
   markNumber(n);
   sayNumber.disabled = false;
   if (!hunt) showPrompt("You picked " + n + ".");
   else if (n === target) {
    found = true;
    finder.textContent = "New number";
    showPrompt("You found " + n + "! Great job.");
    finder.focus({preventScroll:true});
   } else showPrompt("Keep looking for " + target + ". Try a " + (n > target ? "smaller" : "bigger") + " number.");
  });
  b.setAttribute("aria-pressed","false");
  if (n % 10 === 0) b.classList.add("multiple-ten");
  grid.appendChild(b);
 }
 node("freeCount").addEventListener("click", () => {
  hunt = false; found = false;
  finder.textContent = "Find a number"; finder.setAttribute("aria-pressed","false");
  sayNumber.textContent = "Hear number"; sayNumber.disabled = !selected;
  showPrompt(selected ? "You picked " + selected + "." : "Pick any number on the chart.");
 });
 finder.addEventListener("click", () => {
  hunt = true; found = false;
  const old = target;
  target = Math.floor(Math.random()*100)+1;
  if (target===old) target = (target % 100)+1;
  markNumber(0);
  finder.textContent = "New number"; finder.setAttribute("aria-pressed","true");
  sayNumber.textContent = "Hear target"; sayNumber.disabled = false;
  showPrompt("Can you find " + target + "?");
 });
 tens.addEventListener("click", () => {
  showTens = !showTens; tens.setAttribute("aria-pressed",String(showTens)); grid.classList.toggle("show-tens",showTens);
  tens.textContent = showTens ? "Hide the 10s" : "Show the 10s";
 });
 sayNumber.addEventListener("click", () => {
  const n = hunt ? target : selected;
  if (n) speak(String(n), () => {
   const message = hunt ? "Find " + n + "." : "You picked " + n + ".";
   showPrompt(message + " Audio is unavailable on this device.");
  });
 });
 Object.keys(wordModules).forEach(letter => {
  const o = document.createElement("option"); o.value = letter; o.textContent = letter + " · " + wordGroupNames[letter];
  wordModule.appendChild(o);
 });
 const getWords = () => wordModules[wordModule.value];
 function pickWord(i) {
  stopWordAudio();
  const list = getWords();
  currentWord = (i+list.length)%list.length;
  face.textContent = list[currentWord];
  pos.textContent = "Word " + (currentWord+1) + " of " + list.length;
  Array.from(chips.children).forEach((b,n) => b.setAttribute("aria-pressed",String(n===currentWord)));
  voiceStatus.textContent = "";
 }
 function renderWords() {
  chips.replaceChildren(...getWords().map((word,i) => pill(word,() => pickWord(i))));
  pickWord(0);
 }
 const wordCardsMode=node("wordCardsMode"), huntMode=node("wordHuntMode"), huntView=node("wordHunt");
 const huntHear=node("huntHear"), huntReveal=node("huntReveal"), huntNext=node("huntNext");
 const huntTitle=node("huntTitle"), huntProgress=node("huntProgress"), huntChoices=node("huntChoices");
 const huntFeedback=node("huntFeedback"), huntClue=node("huntClue");
 let round=[], roundIndex=0, huntAnswered=false, huntFinished=false, utteranceVersion=0;
 function stopWordAudio(){
  utteranceVersion++;
  if (wordAudio) {wordAudio.onerror=null;wordAudio.pause();}
  window.speechSynthesis?.cancel();
 }
 function showHuntClue(){
  if(huntFinished || !round[roundIndex])return;
  huntClue.hidden=false;huntClue.textContent="Find this word: " + round[roundIndex].word;
 }
 function showPromptWord(focus=false){
  stopWordAudio();huntAnswered=false;huntFinished=false;
  huntTitle.textContent="Listen, then tap the word";
  huntProgress.textContent="Word " + (roundIndex+1) + " of " + round.length;
  node("huntHelp").hidden=false;huntHear.hidden=!wordAudioAvailable;huntHear.disabled=false;huntReveal.disabled=false;
  huntClue.hidden=true;huntClue.textContent="";huntFeedback.textContent="";delete huntFeedback.dataset.mood;
  huntNext.hidden=true;
  const entry=round[roundIndex];
  huntChoices.replaceChildren(...entry.choices.map(word=>{
   const b=pill(word,()=>{
    if(huntAnswered||huntFinished)return;
    for(const choice of huntChoices.children)choice.classList.remove("retry");
    if(word!==entry.word){
      b.classList.add("retry");huntFeedback.dataset.mood="hint";
      huntFeedback.textContent=wordAudioAvailable?"Good try. Listen again or show the word.":"Good try. Look at the word and try again.";return;
    }
    huntAnswered=true;stopWordAudio();huntReveal.disabled=true;
    b.classList.add("good");
    for(const choice of huntChoices.children)choice.setAttribute("aria-disabled","true");
    huntFeedback.dataset.mood="good";huntFeedback.textContent="You found it! The word is “"+entry.word+"”.";
    huntNext.textContent=roundIndex+1===round.length?"Finish round":"Next word";
    huntNext.hidden=false;huntNext.focus({preventScroll:true});
   });
   b.className="answer";
   return b;
  }));
  if(!wordAudioAvailable)showHuntClue();
  if(focus)huntTitle.focus({preventScroll:true});
 }
 function beginHunt(focus=false){
  round=wordHuntRound(getWords());roundIndex=0;showPromptWord(focus);
 }
 function changeWordMode(useHunt){
  if(useHunt===!huntView.hidden)return;
  stopWordAudio();voiceStatus.textContent="";
  huntView.hidden=!useHunt;node("wordCards").hidden=useHunt;
  wordCardsMode.setAttribute("aria-pressed",String(!useHunt));huntMode.setAttribute("aria-pressed",String(useHunt));
  if(useHunt)beginHunt(true);
 }
 wordCardsMode.addEventListener("click",()=>changeWordMode(false));
 huntMode.addEventListener("click",()=>changeWordMode(true));
 huntReveal.addEventListener("click",showHuntClue);
 huntHear.addEventListener("click",()=>{
  if(huntFinished||!round[roundIndex])return;
  playWord(round[roundIndex].word,()=>{
   if(huntView.hidden||huntAnswered)return;
   huntFeedback.dataset.mood="hint";huntFeedback.textContent="Audio isn’t available. Match the word you see instead.";
   showHuntClue();
  });
 });
 huntNext.addEventListener("click",()=>{
  if(huntFinished){beginHunt(true);return;}
  if(!huntAnswered)return;
  if(roundIndex+1<round.length){roundIndex++;showPromptWord(true);return;}
  huntFinished=true;stopWordAudio();
  huntProgress.textContent="Round complete";huntTitle.textContent="You found every word!";
  huntFeedback.textContent="You matched "+round.length+" words. Ready for another round?";
  node("huntHelp").hidden=true;huntClue.hidden=true;huntChoices.replaceChildren();
  huntNext.textContent="Play again";huntTitle.focus({preventScroll:true});
 });
 wordModule.addEventListener("change",()=>{
  stopWordAudio();renderWords();if(!huntView.hidden)beginHunt();
 });
 node("wordPractice").addEventListener("toggle",()=>{if(!node("wordPractice").open)stopWordAudio();});
 node("prevWord").addEventListener("click", () => pickWord(currentWord-1));
 node("nextWord").addEventListener("click", () => pickWord(currentWord+1));
 sayWord.addEventListener("click", () => {
  voiceStatus.textContent = "";
  playWord(getWords()[currentWord], () => {voiceStatus.textContent = "Audio couldn’t play. You can still read the word on the card.";});
 });
 renderWords();
}
