import { getDocument, GlobalWorkerOptions, AnnotationMode } from './pdfjs/pdf.min.mjs';

GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.min.mjs', import.meta.url).href;
const file = new URL('./st-john-church-funds-request-fillable.pdf?v=st-john-name', import.meta.url);
const canvas = document.querySelector('canvas');
const fields = document.querySelector('#fields');
const paper = document.querySelector('#paper');
const status = document.querySelector('#status');
const save = document.querySelector('#save');
const dialog = document.querySelector('dialog');
const label = document.querySelector('#label');
const entry = document.querySelector('#entry');
let editor, active, pdf, lastUrl;
let changed = false;

function apply() {
  const value = editor.value;
  if (value !== active.value) {
    pdf.annotationStorage.setValue(active.id, {value});
    active.button.textContent = active.value = value;
    changed = true;
  }
  dialog.close();
}
document.querySelector('#apply').addEventListener('click', apply);
document.querySelector('#cancel').addEventListener('click', () => dialog.close());
window.addEventListener('beforeunload', event => {
  if (changed) { event.preventDefault(); event.returnValue = ''; }
});
window.addEventListener('pagehide', () => {
  if (lastUrl) { URL.revokeObjectURL(lastUrl); lastUrl = undefined; }
});

function addField(annotation, viewport) {
  const [a,b,c,d,e,f] = viewport.transform;
  const [x1,y1,x2,y2] = annotation.rect;
  const rect = [a*x1+c*y1+e,b*x1+d*y1+f,a*x2+c*y2+e,b*x2+d*y2+f];
  const [left, top] = [Math.min(rect[0], rect[2]), Math.min(rect[1], rect[3])];
  const width = Math.abs(rect[2] - rect[0]);
  const height = Math.abs(rect[3] - rect[1]);
  const title = annotation.alternativeText || annotation.fieldName.replaceAll('_', ' ');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'field';
  button.setAttribute('aria-label', title);
  button.style.cssText = `left:${100 * left / viewport.width}%;top:${100 * top / viewport.height}%;width:${100 * width / viewport.width}%;height:${100 * height / viewport.height}%`;
  button.textContent = annotation.fieldValue || '';
  if (annotation.multiLine) button.dataset.multiline = '';
  const item = { id: annotation.id, button, value: button.textContent };
  button.addEventListener('click', () => {
    active = item;
    label.textContent = title;
    editor = document.createElement(annotation.multiLine ? 'textarea' : 'input');
    editor.setAttribute('aria-labelledby','label');
    editor.setAttribute('autocomplete','off');
    editor.spellcheck = false;
    if (annotation.multiLine) editor.rows = 4;
    else if (/amount|total|disbursed|owed|returned/.test(annotation.fieldName)) editor.inputMode = 'decimal';
    if (annotation.maxLen > 0) editor.maxLength = annotation.maxLen;
    editor.value = item.value;
    editor.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !annotation.multiLine) { event.preventDefault(); apply(); }
    });
    entry.replaceChildren(editor);
    dialog.showModal();
    editor.focus();
  });
  fields.append(button);
}
save.addEventListener('click', async () => {
  save.disabled = true;
  try {
    const bytes = pdf.annotationStorage.size ? await pdf.saveDocument() : await pdf.getData();
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    lastUrl = URL.createObjectURL(new Blob([bytes], { type:'application/pdf' }));
    const link = document.createElement('a');
    link.href = lastUrl;
    link.download = 'St-John-Church-Funds-Request.pdf';
    link.textContent = 'Save a copy of the filled PDF';
    status.replaceChildren(link);
    const note = document.createTextNode(' · Nothing was submitted online.');
    status.append(note);
    link.addEventListener('click', () => { changed = false; });
    link.click();
  } catch {
    status.textContent = 'Could not save yet. Your entries are still here. Try again without closing this tab.';
  } finally { save.disabled = false; }
});

try {
  pdf = await getDocument({url:file.href,isEvalSupported:false,useWasm:false}).promise;
  if (pdf.numPages !== 1) throw new Error('Unexpected page count');
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({scale: 2});
  const annotations = (await page.getAnnotations()).filter(a => a.subtype === 'Widget' && a.fieldType === 'Tx' && !a.readOnly);
  if (annotations.length !== 19) throw new Error('Some PDF fields could not open');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({canvas,viewport,annotationMode:AnnotationMode.DISABLE}).promise;
  annotations.forEach(a => addField(a, viewport));
  paper.hidden = false;
  status.textContent = '';
  save.disabled = false;
} catch (error) {
  console.warn(error.stack || error.message);
  status.textContent = 'This browser couldn’t open the editor. Open the original PDF below with a PDF app that supports forms.';
}
