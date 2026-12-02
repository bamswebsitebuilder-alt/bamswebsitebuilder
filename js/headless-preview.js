(() => {
  const editor = document.getElementById('headless-editor');
  const form = document.getElementById('project');
  const sample = Object.freeze({
    name: 'Largo Hair Studio',
    service: 'Signature haircut',
    price: 45,
    hours: 'Tue–Sat, 10 AM–6 PM',
  });
  const currency = { style: 'currency', currency: 'USD' };
  const wholePriceFormat = new Intl.NumberFormat('en-US', { ...currency, maximumFractionDigits: 0 });
  const decimalPriceFormat = new Intl.NumberFormat('en-US', currency);
  const fields = Object.fromEntries(Object.keys(sample).map((key) => [
    key, editor.elements.namedItem(key),
  ]));
  const targets = Object.fromEntries(Object.keys(sample).map((key) => [
    key, document.getElementById(`demo-view-${key}`),
  ]));
  const status = document.getElementById('headless-demo-status');
  const jump = document.getElementById('headless-preview-jump');
  const textKeys = ['name', 'service', 'hours'];
  const render = (content) => {
    for (const key of textKeys) targets[key].textContent = content[key];
    const priceFormat = Number.isInteger(content.price) ? wholePriceFormat : decimalPriceFormat;
    targets.price.textContent = `From ${priceFormat.format(content.price)}`;
  };
  const reset = () => {
    for (const key of Object.keys(sample)) {
      fields[key].value = sample[key];
      fields[key].setCustomValidity('');
    }
    render(sample);
  };

  for (const key of textKeys) {
    fields[key].addEventListener('input', () => fields[key].setCustomValidity(''));
  }
  editor.addEventListener('submit', (event) => {
    event.preventDefault();
    for (const key of textKeys) {
      fields[key].setCustomValidity(fields[key].value.trim() ? '' : 'Please enter a value.');
    }
    if (!editor.reportValidity()) return;
    render({
      name: fields.name.value.trim(),
      service: fields.service.value.trim(),
      price: fields.price.valueAsNumber,
      hours: fields.hours.value.trim(),
    });
    status.textContent = 'The visitor preview was updated. Nothing was published to a live site.';
    jump.hidden = false;
  });
  document.getElementById('headless-reset').addEventListener('click', () => {
    reset();
    status.textContent = 'Sample content restored.';
    jump.hidden = true;
  });
  reset();
  editor.hidden = false;

  const projectName = document.getElementById('name');
  projectName.addEventListener('input', () => projectName.setCustomValidity(''));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    projectName.setCustomValidity(projectName.value.trim() ? '' : 'Please enter a project name.');
    if (!form.reportValidity()) return;
    const data = {
      name: projectName.value.trim(),
      frontend: document.getElementById('framework').value,
      notes: document.getElementById('notes').value,
      stage: 'planning',
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bam-project.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    document.getElementById('status').textContent = 'Project configuration prepared for download.';
  });
  form.hidden = false;
})();

(() => {
  const button = document.getElementById('headless-copy-prompt');
  const details = document.getElementById('headless-prompt');
  const prompt = document.getElementById('headless-prompt-text');
  const status = document.getElementById('headless-prompt-status');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(prompt.textContent.trim());
      status.textContent = 'Starter prompt copied.';
    } catch {
      details.open = true;
      status.textContent = 'Copy isn’t available here. Select the starter prompt to copy it.';
    }
  });
  button.hidden = false;
})();

(() => {
  const fileInput = document.getElementById('headless-file');
  const status = document.getElementById('headless-import-status');
  const form = document.getElementById('project');
  if (!fileInput || !status || !form) return;
  fileInput.disabled = false;
  const allowed = ['HTML / CSS / JavaScript', 'React', 'Next.js', 'Other'];
  let selection = 0;
  fileInput.addEventListener('change', async () => {
    const current = ++selection;
    const file = fileInput.files[0];
    if (!file) return;
    try {
      if (!/\.json$/i.test(file.name) || file.size > 65536) throw new Error('Choose a JSON file no larger than 64 KB.');
      let data;
      try { data = JSON.parse(await file.text()); } catch { throw new Error('The file must contain valid JSON.'); }
      if (current !== selection) return;
      if (!data || typeof data !== 'object' || Array.isArray(data) ||
          typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 80 ||
          !allowed.includes(data.frontend) || typeof data.notes !== 'string' || data.notes.length > 4000 ||
          (data.stage !== undefined && data.stage !== 'planning')) {
        throw new Error('Use a planning brief with a name (80 characters max), supported frontend and notes (4000 characters max).');
      }
      document.getElementById('name').value = data.name.trim();
      document.getElementById('name').setCustomValidity('');
      document.getElementById('framework').value = data.frontend;
      document.getElementById('notes').value = data.notes;
      status.textContent = 'Brief imported locally. Review the planning form below before downloading or sharing it.';
    } catch (error) {
      if (current === selection) status.textContent = error.message;
    } finally {
      if (current === selection) fileInput.value = '';
    }
  });
})();
