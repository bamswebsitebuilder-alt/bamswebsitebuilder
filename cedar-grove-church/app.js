document.querySelector('#copyright-year').textContent = new Date().getFullYear();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const navigation = document.querySelector('#navigation');
const menuToggle = document.querySelector('.menu-toggle');
const motionQuery = window.matchMedia('(max-width: 850px)');
const setIcon = (button, icon) => button.querySelector('use').setAttribute('href', `#i-${icon}`);

function setMenu(open) {
  navigation.classList.toggle('is-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  setIcon(menuToggle, open ? 'close' : 'menu');
}

menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
navigation.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menuToggle.focus();
  }
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.site-header') && menuToggle.getAttribute('aria-expanded') === 'true') setMenu(false);
});
motionQuery.addEventListener('change', () => setMenu(false));

// Keep links to the former homepage sections working.
const previousSections = new Map([
  ['#about', '/about/'],
  ['#ministries', '/ministries/'],
  ['#messages', '/messages/'],
  ['#visit', '/plan-a-visit/'],
  ['#worship-time', '/plan-a-visit/#worship-time'],
  ['#church-location', '/plan-a-visit/#church-location'],
  ['#contact', '/contact/']
]);
if (location.pathname.replace(/\/$/, '') === '/cedar-grove-church' && previousSections.has(location.hash)) {
  location.replace('/cedar-grove-church' + previousSections.get(location.hash));
}

if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('reveal-ready');
  const reveals = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, { threshold: .13 });
  document.querySelectorAll('.reveal').forEach((element) => reveals.observe(element));
  document.addEventListener('focusin', (event) => {
    const section = event.target.closest('.reveal');
    if (section) section.classList.add('is-visible');
  });
}

const dialog = document.querySelector('#detail-dialog');
const dialogLabel = document.querySelector('#dialog-label');
const dialogTitle = document.querySelector('#dialog-title');
const dialogBody = document.querySelector('#dialog-body');
const welcomeVideo = document.querySelector('#welcome-video');

function configureBackdrop(video) {
  const section = video.closest('section');
  const button = section.querySelector('.motion-toggle');
  const name = video.dataset.motionName || 'background video';
  let userChoice;
  let inView = false;

  function refreshButton() {
    const verb = video.paused ? 'Play' : 'Pause';
    const label = `${verb} ${name}`;
    button.setAttribute('aria-label', label);
    button.title = label;
    setIcon(button, video.paused ? 'play' : 'pause');
  }

  function updatePlayback() {
    const wantsPlayback = userChoice ?? !reduceMotion.matches;
    const filmPlaying = welcomeVideo && !welcomeVideo.paused;
    button.disabled = filmPlaying || Boolean(video.error);
    if (!wantsPlayback || !inView || document.hidden || dialog.open || filmPlaying || video.error) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.video;
    video.play().catch(refreshButton);
  }

  button.addEventListener('click', () => {
    userChoice = video.paused;
    if (userChoice) inView = true;
    updatePlayback();
  });

  video.addEventListener('play', refreshButton);
  video.addEventListener('pause', refreshButton);
  video.addEventListener('error', () => {
    button.disabled = true;
    button.title = 'Background video unavailable';
  });
  reduceMotion.addEventListener('change', () => {
    userChoice = undefined;
    updatePlayback();
  });
  document.addEventListener('visibilitychange', updatePlayback);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updatePlayback();
    }, { threshold: .12 });
    observer.observe(section);
  } else {
    inView = true;
    updatePlayback();
  }

  return updatePlayback;
}

const updatePlayback = [...document.querySelectorAll('[data-video]')].map(configureBackdrop);

function updateBackdrops() {
  updatePlayback.forEach((update) => update());
}

if (welcomeVideo) {
  const filmLaunch = document.querySelector('.film-launch');
  const filmStatus = document.querySelector('.film-status');
  filmLaunch.addEventListener('click', () => {
    filmStatus.hidden = true;
    welcomeVideo.hidden = false;
    filmLaunch.hidden = true;
    welcomeVideo.focus({ preventScroll: true });
    welcomeVideo.play().catch(() => {
      filmStatus.textContent = 'The welcome film could not start. Try using the video controls.';
      filmStatus.hidden = false;
    });
  });
  for (const event of ['play', 'pause', 'ended']) {
    welcomeVideo.addEventListener(event, updateBackdrops);
  }
  welcomeVideo.addEventListener('playing', () => { filmStatus.hidden = true; });
}

const details = {
  worship: {
    label: 'Sample Ministry',
    title: 'Worship',
    paragraphs: ['A sample Sunday gathering centers on prayer, congregational singing, Scripture, and preaching.', 'Placeholder · The church’s worship format and schedule are pending confirmation.'],
    link: ['/cedar-grove-church/plan-a-visit/', 'Plan a Visit']
  },
  study: {
    label: 'Sample Ministry',
    title: 'Bible study',
    paragraphs: ['A Bible study might begin with a shared reading, followed by discussion and prayer. Bring a Bible and the questions on your mind.', 'Placeholder · Study topics, meeting times, and leaders are pending church confirmation.']
  },
  serve: {
    label: 'Sample Ministry',
    title: 'Community outreach',
    paragraphs: ['A care-package drive is one example of how a congregation could serve its neighbors together.', 'Placeholder · Outreach programs, partner organizations, and volunteer openings are pending church confirmation.']
  }
};

function addVisitDates(form) {
  const sunday = new Date();
  sunday.setDate(sunday.getDate() + (7 - sunday.getDay()));
  const format = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  for (let week = 0; week < 4; week += 1) {
    const date = format.format(sunday);
    form.elements.date.add(new Option(date, date));
    sunday.setDate(sunday.getDate() + 7);
  }
}

function configureForm(form) {
  const key = form.dataset.form;
  const status = form.querySelector('.form-status');
  if (key === 'visit') addVisitDates(form);
  form.addEventListener('input', () => { status.hidden = true; });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (key === 'visit') {
      const guests = form.elements.guests.selectedOptions[0].textContent;
      status.textContent = `Demo visit preview: ${form.elements.date.value}, ${guests}. No reservation was made.`;
    } else {
      status.textContent = 'Sample submission complete. Your message was not sent.';
      form.reset();
    }
    status.hidden = false;
  });
  form.querySelector('[type="submit"]').disabled = false;
}

document.querySelectorAll('.demo-form').forEach(configureForm);

let lastTrigger;

function showDialog(trigger) {
  lastTrigger = trigger;
  dialogBody.replaceChildren();
  const key = trigger.dataset.detail;
  const detail = details[key];
  dialogLabel.textContent = detail.label;
  dialogTitle.textContent = detail.title;
  for (const paragraph of detail.paragraphs ?? []) {
    const text = document.createElement('p');
    text.textContent = paragraph;
    dialogBody.append(text);
  }
  if (detail.link) {
    const link = document.createElement('a');
    link.href = detail.link[0];
    link.textContent = detail.link[1];
    link.className = 'text-button';
    link.addEventListener('click', () => {
      lastTrigger = undefined;
      dialog.close();
    });
    dialogBody.append(link);
  }
  welcomeVideo?.pause();
  dialog.showModal();
  updateBackdrops();
}

document.querySelectorAll('[data-detail]').forEach((button) => {
  button.addEventListener('click', () => showDialog(button));
});
dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  dialogBody.replaceChildren();
  lastTrigger?.focus({ preventScroll: true });
  updateBackdrops();
});
