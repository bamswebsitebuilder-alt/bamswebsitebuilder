import { STAGES, adoptTasks, summarizeTasks } from './project-workflow.js?v=2';

export function createWorkflowEditor(form, { saveTask = null, hasClient = () => true } = {}) {
  if (!form) return null;
  const es = document.documentElement.lang.startsWith('es');
  const text = (en, spanish) => es ? spanish : en;
  const panel = document.createElement('fieldset');
  panel.className = 'workflow-editor';
  const legend = document.createElement('legend');
  legend.textContent = text('Project automation', 'Automatización del proyecto');
  const label = document.createElement('label');
  const enabled = document.createElement('input');
  enabled.type = 'checkbox'; enabled.id = 'project-automation';
  label.append(enabled, document.createTextNode(text(' Calculate progress and stages from tasks', ' Calcular progreso y etapas según las tareas')));
  const hint = document.createElement('p');
  hint.textContent = text('Check off a saved task to save it automatically. Use Save Project for new tasks and other edits. All tasks and a live website link are required to finish.', 'Marca una tarea guardada para actualizarla automáticamente. Usa Guardar proyecto para tareas nuevas y otros cambios. Se requieren todas las tareas y un enlace al sitio publicado para finalizar.');
  const list = document.createElement('div');
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'admin-small-button';
  add.textContent = text('Add task', 'Agregar tarea');
  const summary = document.createElement('p'); summary.setAttribute('aria-live', 'polite');
  const saveStatus = document.createElement('p'); saveStatus.setAttribute('role', 'status');
  panel.append(legend, label, hint, list, add, summary, saveStatus);
  panel.classList.add('admin-field-full');
  document.getElementById('project-stage').closest('.admin-field').before(panel);
  let tasks = [];
  let pending = false;
  let version = 0;

  function syncCheckboxes() {
    enabled.disabled = pending;
    add.disabled = pending;
    list.querySelectorAll('input, select, button').forEach(control => {
      control.disabled = pending || control.dataset.taskComplete === 'true' || (control.type === 'checkbox' && !hasClient());
    });
  }
  const controls = ['project-progress', 'project-stage', 'project-completed', 'project-upcoming'].map(id => document.getElementById(id));

  function sync() {
    list.hidden = add.hidden = !enabled.checked;
    controls.forEach(control => { if (control) control.disabled = enabled.checked; });
    ['project-completed', 'project-upcoming'].forEach(id => { document.getElementById(id).closest('.admin-field').hidden = enabled.checked; });
    if (!enabled.checked) { summary.textContent = ''; return; }
    try {
      const result = summarizeTasks(tasks, document.getElementById('project-status').value, document.getElementById('project-live-url').value.trim());
      document.getElementById('project-progress').value = result.progress;
      document.getElementById('project-progress-value').textContent = `${result.progress}%`;
      document.getElementById('project-stage').value = result.stage;
      document.getElementById('project-status').value = result.status;
      document.getElementById('project-completed').value = result.completedTasks.join('\n');
      document.getElementById('project-upcoming').value = result.upcomingTasks.join('\n');
      summary.textContent = `${result.progress}% • ${result.stage} • ${result.status}`;
    } catch (error) { summary.textContent = text(error.message, 'Agrega al menos una tarea para activar la automatización.'); }
  }

  function render() {
    list.replaceChildren();
    tasks.forEach(task => {
      const row = document.createElement('div'); row.className = 'workflow-task';
      const done = document.createElement('input'); done.type = 'checkbox'; done.checked = task.done;
      done.setAttribute('aria-label', text(`Completed: ${task.title}`, `Completada: ${task.title}`));
      const title = document.createElement('input'); title.type = 'text'; title.value = task.title;
      title.setAttribute('aria-label', text('Task name', 'Nombre de tarea'));
      const stage = document.createElement('select'); stage.setAttribute('aria-label', text('Task stage', 'Etapa de tarea'));
      STAGES.forEach(value => { const option = document.createElement('option'); option.value = option.textContent = value; stage.append(option); });
      // Completion is a display state, not a workflow stage saved in Firestore.
      const completeOption = document.createElement('option');
      completeOption.value = '__complete__';
      completeOption.textContent = text('Complete', 'Completada');
      completeOption.hidden = completeOption.disabled = true;
      stage.append(completeOption);
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'admin-small-button';
      remove.textContent = text('Remove', 'Eliminar'); remove.setAttribute('aria-label', text(`Remove: ${task.title}`, `Eliminar: ${task.title}`));
      const taskDetails = document.createElement('div');
      const taskState = document.createElement('small');
      const describe = () => {
        taskState.textContent = task.done ? text('Complete', 'Completada') : text('To do', 'Pendiente');
        stage.dataset.taskComplete = String(task.done);
        stage.value = task.done ? completeOption.value : task.stage;
        stage.disabled = pending || task.done;
      };
      describe();
      taskDetails.append(title, taskState);
      done.addEventListener('change', async () => {
        const currentVersion = version;
        const before = task.done;
        if (pending || !hasClient()) { done.checked = before; return; }
        const next = done.checked;
        task.done = next;
        describe(); sync();
        if (!saveTask) return;
        pending = true;
        syncCheckboxes();
        saveStatus.textContent = text('Saving task…', 'Guardando tarea…');
        try {
          const saved = await saveTask({ id: task.id, title: task.title, stage: task.stage, done: next });
          if (currentVersion !== version) return;
          saveStatus.textContent = saved
            ? (next ? text('Task marked complete and saved.', 'Tarea completada y guardada.') : text('Task reopened and saved.', 'Tarea reabierta y guardada.'))
            : text('This checklist has unsaved edits. Use Save Project to save them.', 'Hay cambios sin guardar. Usa Guardar proyecto para guardarlos.');
        } catch {
          if (currentVersion !== version) return;
          task.done = before; done.checked = before; describe(); sync();
          saveStatus.textContent = text('Task was not saved. Try again.', 'No se guardó la tarea. Inténtalo de nuevo.');
        } finally {
          if (currentVersion === version) { pending = false; syncCheckboxes(); }
        }
      });
      title.addEventListener('input', () => { task.title = title.value; done.setAttribute('aria-label', text(`Completed: ${task.title}`, `Completada: ${task.title}`)); sync(); });
      stage.addEventListener('change', () => { if (STAGES.includes(stage.value)) { task.stage = stage.value; sync(); } });
      remove.addEventListener('click', () => { tasks = tasks.filter(value => value !== task); render(); });
      row.append(done, taskDetails, stage, remove); list.append(row);
    });
    sync(); syncCheckboxes();
  }
  enabled.addEventListener('change', () => {
    const completedTasks = document.getElementById('project-completed').value.split('\n').map(value => value.trim()).filter(Boolean);
    const upcomingTasks = document.getElementById('project-upcoming').value.split('\n').map(value => value.trim()).filter(Boolean);
    const unchanged = JSON.stringify(completedTasks) === JSON.stringify(tasks.filter(task => task.done).map(task => task.title.trim())) &&
      JSON.stringify(upcomingTasks) === JSON.stringify(tasks.filter(task => !task.done).map(task => task.title.trim()));
    if (enabled.checked && (!tasks.length || !unchanged)) {
      tasks = adoptTasks({ stage: document.getElementById('project-stage').value,
        completedTasks, upcomingTasks });
    }
    render();
  });
  add.addEventListener('click', () => { tasks.push({ id: crypto.randomUUID(), title: '', stage: 'Planning', done: false }); render(); list.lastElementChild.querySelector('input[type=text]').focus(); });
  ['project-status', 'project-live-url'].forEach(id => document.getElementById(id)?.addEventListener('input', sync));
  return {
    load(project = {}) {
      version += 1; pending = false; saveStatus.textContent = '';
      tasks = project.automationEnabled ? adoptTasks(project) : [];
      enabled.checked = project.automationEnabled === true; render();
    },
    isSaving: () => pending,
    data(status, liveUrl) {
      if (!enabled.checked) return { automationEnabled: false };
      if (tasks.some(task => !task.title.trim())) throw new Error(text('Give every task a name or remove the empty task.', 'Nombra cada tarea o elimina la tarea vacía.'));
      const workflowTasks = tasks.map(task => ({ ...task, title: task.title.trim() }));
      return { automationEnabled: true, workflowTasks, ...summarizeTasks(workflowTasks, status, liveUrl) };
    }
  };
}
