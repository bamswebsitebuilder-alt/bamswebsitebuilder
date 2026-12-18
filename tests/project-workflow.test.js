import test from 'node:test';
import assert from 'node:assert/strict';
import { createTasks, adoptTasks, summarizeTasks, onboardingProject, projectAlerts, completeProjectTaskPatch } from '../js/project-workflow.js';

test('a project moves through required stages and waits for the actual live link', () => {
  const tasks = createTasks();
  assert.equal(summarizeTasks(tasks).status, 'Not Started');
  tasks.filter(task => task.stage === 'Planning').forEach(task => task.done = true);
  assert.equal(summarizeTasks(tasks).stage, 'Design');
  assert.match(summarizeTasks(tasks).automaticUpdate, /Next: Prepare the website design/);
  tasks.filter(task => task.stage === 'Design').forEach(task => task.done = true);
  assert.equal(summarizeTasks(tasks).stage, 'Development');
  tasks.forEach(task => task.done = true);
  assert.equal(summarizeTasks(tasks).status, 'In Progress');
  assert.equal(summarizeTasks(tasks, '', 'https://example.com').status, 'Completed');
  tasks[1].done = false;
  assert.equal(summarizeTasks(tasks, '', 'https://example.com').stage, 'Planning');
  assert.notEqual(summarizeTasks(tasks, '', 'https://example.com').status, 'Completed');
});

test('paused projects retain their status as work is completed', () => {
  const tasks = createTasks(); tasks[0].done = true;
  for (const status of ['On Hold', 'Waiting on Client']) assert.equal(summarizeTasks(tasks, status).status, status);
});

test('adopting a legacy project preserves client task lists and does not mutate the source', () => {
  const project = { stage: 'Review', completedTasks: ['Build'], upcomingTasks: ['Approve'] };
  const tasks = adoptTasks(project);
  assert.deepEqual(summarizeTasks(tasks).completedTasks, ['Build']);
  assert.deepEqual(summarizeTasks(tasks).upcomingTasks, ['Approve']);
  assert.equal(summarizeTasks(tasks).progress, 50);
  assert.equal(summarizeTasks(tasks).stage, 'Review');
  const original = { workflowTasks: tasks };
  adoptTasks(original)[0].done = false;
  assert.equal(original.workflowTasks[0].done, true);
});

test('onboarding has no invented dates or prices and independent checklists', () => {
  const first = onboardingProject(); const second = onboardingProject();
  first.workflowTasks[0].done = true;
  assert.equal(second.workflowTasks[0].done, false);
  assert.equal(second.progress, 0);
  assert.equal(second.status, 'Not Started');
  assert.equal(second.startDate, undefined);
  assert.equal(second.amount, undefined);
});

test('alerts use the end of the due date and exclude completed projects', () => {
  const due = new Date(2026, 9, 10, 12);
  const project = { estimatedCompletion: { toDate: () => due }, status: 'In Progress' };
  assert.equal(projectAlerts(project, new Date(2026, 9, 10, 20))[0], 'Due within 3 days.');
  assert.match(projectAlerts(project, new Date(2026, 9, 11, 0))[0], /Overdue/);
  assert.deepEqual(projectAlerts({ ...project, status: 'Completed' }, new Date(2026, 9, 11)), []);
  assert.deepEqual(projectAlerts({ estimatedCompletion: null }), []);
  assert.match(projectAlerts({ status: 'Waiting on Client' })[0], /Waiting/);
});

test('empty checklists cannot silently complete projects', () => {
  assert.throws(() => summarizeTasks([]), /at least one task/);
});

test('checkbox saves only one existing task and derived workflow fields', () => {
  const p = {...onboardingProject(), liveUrl:'https://example.com', title:'Keep me', price:500,
    startDate:'KEEP', estimatedCompletion:'KEEP'};
  const target = p.workflowTasks[0];
  const patch = completeProjectTaskPatch(p, {...target, done:true});
  assert.equal(p.workflowTasks[0].done,false);
  assert.equal(patch.workflowTasks.filter(task => task.done).length,1);
  assert.equal(patch.status,'In Progress');
  assert.ok(patch.completedTasks.includes(target.title));
  for(const key of ['title','startDate','estimatedCompletion','price','liveUrl','automationEnabled'])assert.ok(!Object.hasOwn(patch,key));
  assert.deepEqual(completeProjectTaskPatch({...p,...patch},{...target,done:true}),{});
  assert.equal(completeProjectTaskPatch(p,{...target,title:'local draft',done:true}),null);
  assert.equal(completeProjectTaskPatch(p,{...target,id:'not-saved',done:true}),null);
  assert.equal(completeProjectTaskPatch({...p,automationEnabled:false},{...target,done:true}),null);
});

test('last checked task needs a saved live link to complete the project, and can be reopened', () => {
  const project = onboardingProject();
  project.workflowTasks.forEach((t,i)=>{t.done=i>0;});
  const last = {...project.workflowTasks[0],done:true};
  assert.equal(completeProjectTaskPatch(project,last).status,'In Progress');
  const live = {...project,liveUrl:'https://example.com'};
  const done = completeProjectTaskPatch(live,last);
  assert.equal(done.status,'Completed');
  assert.equal(done.stage,'Maintenance');
  assert.equal(completeProjectTaskPatch({...live,...done},{...last,done:false}).status,'In Progress');
  assert.equal(completeProjectTaskPatch({...live,status:'On Hold'},last).status,'On Hold');
});
