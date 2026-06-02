/* ============================================================
   Tasks — Professional To-Do App
   Vanilla JS (ES6+), modular IIFE, localStorage persistence
   ============================================================ */
(() => {
  'use strict';

  // ---------- Constants ----------
  const STORAGE_KEYS = { TASKS: 'tasks.v1', THEME: 'tasks.theme', FILTER: 'tasks.filter' };
  const FILTERS = { ALL: 'all', ACTIVE: 'active', COMPLETED: 'completed' };

  // ---------- State ----------
  /** @type {{id:string, text:string, completed:boolean, createdAt:number}[]} */
  let tasks = [];
  let currentFilter = FILTERS.ALL;
  let dragSrcId = null;

  // ---------- DOM ----------
  const $ = (sel) => document.querySelector(sel);
  const form = $('#taskForm');
  const input = $('#taskInput');
  const listEl = $('#taskList');
  const emptyEl = $('#emptyState');
  const remainingEl = $('#remainingCount');
  const filterBtns = document.querySelectorAll('.filter');
  const clearBtn = $('#clearCompleted');
  const themeBtn = $('#themeToggle');

  // ---------- Storage ----------
  const storage = {
    load() {
      try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.TASKS)) || []; }
      catch { return []; }
    },
    save() { localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks)); },
    getTheme() { return localStorage.getItem(STORAGE_KEYS.THEME) || 'light'; },
    setTheme(t) { localStorage.setItem(STORAGE_KEYS.THEME, t); },
    getFilter() { return localStorage.getItem(STORAGE_KEYS.FILTER) || FILTERS.ALL; },
    setFilter(f) { localStorage.setItem(STORAGE_KEYS.FILTER, f); },
  };

  // ---------- Helpers ----------
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const escape = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const visibleTasks = () => {
    if (currentFilter === FILTERS.ACTIVE) return tasks.filter((t) => !t.completed);
    if (currentFilter === FILTERS.COMPLETED) return tasks.filter((t) => t.completed);
    return tasks;
  };

  // ---------- Rendering ----------
  const taskTemplate = (task) => `
    <li class="task ${task.completed ? 'completed' : ''}" data-id="${task.id}" draggable="true">
      <div class="checkbox" role="checkbox" aria-checked="${task.completed}" tabindex="0" data-action="toggle">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"/></svg>
      </div>
      <div class="task-text" data-action="edit-target">${escape(task.text)}</div>
      <div class="task-actions">
        <button class="task-btn" data-action="edit" aria-label="Edit task" title="Edit">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
        </button>
        <button class="task-btn danger" data-action="delete" aria-label="Delete task" title="Delete">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
        </button>
      </div>
    </li>`;

  const render = () => {
    const items = visibleTasks();
    listEl.innerHTML = items.map(taskTemplate).join('');
    emptyEl.classList.toggle('visible', tasks.length === 0);
    const remaining = tasks.filter((t) => !t.completed).length;
    remainingEl.textContent = remaining;
    filterBtns.forEach((b) => b.classList.toggle('active', b.dataset.filter === currentFilter));
  };

  // ---------- Mutations ----------
  const addTask = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    tasks.unshift({ id: uid(), text: trimmed, completed: false, createdAt: Date.now() });
    storage.save();
    render();
  };

  const toggleTask = (id) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    t.completed = !t.completed;
    storage.save();
    render();
  };

  const deleteTask = (id) => {
    const el = listEl.querySelector(`[data-id="${id}"]`);
    if (el) el.classList.add('removing');
    setTimeout(() => {
      tasks = tasks.filter((t) => t.id !== id);
      storage.save();
      render();
    }, 180);
  };

  const updateText = (id, text) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    const trimmed = text.trim();
    if (!trimmed) { deleteTask(id); return; }
    t.text = trimmed;
    storage.save();
    render();
  };

  const clearCompleted = () => {
    if (!tasks.some((t) => t.completed)) return;
    tasks = tasks.filter((t) => !t.completed);
    storage.save();
    render();
  };

  // ---------- Editing in place ----------
  const beginEdit = (id) => {
    const el = listEl.querySelector(`[data-id="${id}"] .task-text`);
    if (!el) return;
    el.setAttribute('contenteditable', 'true');
    el.focus();
    // place caret at end
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges(); sel.addRange(range);

    const finish = (commit) => {
      el.removeAttribute('contenteditable');
      el.removeEventListener('blur', onBlur);
      el.removeEventListener('keydown', onKey);
      if (commit) updateText(id, el.textContent || '');
      else render();
    };
    const onBlur = () => finish(true);
    const onKey = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    };
    el.addEventListener('blur', onBlur);
    el.addEventListener('keydown', onKey);
  };

  // ---------- Event delegation ----------
  listEl.addEventListener('click', (e) => {
    const item = e.target.closest('.task');
    if (!item) return;
    const id = item.dataset.id;
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'toggle') toggleTask(id);
    else if (action === 'delete') deleteTask(id);
    else if (action === 'edit') beginEdit(id);
  });

  listEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const target = e.target.closest('[data-action="toggle"]');
    if (target) { e.preventDefault(); toggleTask(target.closest('.task').dataset.id); }
  });

  listEl.addEventListener('dblclick', (e) => {
    const text = e.target.closest('.task-text');
    if (text) beginEdit(text.closest('.task').dataset.id);
  });

  // ---------- Drag & Drop ----------
  listEl.addEventListener('dragstart', (e) => {
    const item = e.target.closest('.task');
    if (!item) return;
    dragSrcId = item.dataset.id;
    item.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  });
  listEl.addEventListener('dragend', (e) => {
    e.target.closest('.task')?.classList.remove('dragging');
    listEl.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    dragSrcId = null;
  });
  listEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    const over = e.target.closest('.task');
    if (!over || over.dataset.id === dragSrcId) return;
    listEl.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    over.classList.add('drag-over');
  });
  listEl.addEventListener('drop', (e) => {
    e.preventDefault();
    const over = e.target.closest('.task');
    if (!over || !dragSrcId || over.dataset.id === dragSrcId) return;
    const fromIdx = tasks.findIndex((t) => t.id === dragSrcId);
    const toIdx = tasks.findIndex((t) => t.id === over.dataset.id);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = tasks.splice(fromIdx, 1);
    tasks.splice(toIdx, 0, moved);
    storage.save();
    render();
  });

  // ---------- Form / filters / theme ----------
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    addTask(input.value);
    input.value = '';
    input.focus();
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter;
      storage.setFilter(currentFilter);
      render();
    });
  });

  clearBtn.addEventListener('click', clearCompleted);

  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    storage.setTheme(theme);
  };
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  // ---------- Init ----------
  const init = () => {
    applyTheme(storage.getTheme());
    currentFilter = storage.getFilter();
    tasks = storage.load();
    render();
    input.focus();
  };

  init();
})();