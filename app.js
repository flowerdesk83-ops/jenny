(() => {
  const STORAGE_KEY = "gy_todos_v1";

  /** @typedef {{id:string,title:string,notes?:string,date:string,completed:boolean,createdAt:number}} Todo */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const state = {
    /** @type {Todo[]} */
    todos: [],
    view: "list",
    calendar: new Date()
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) state.todos = parsed;
    } catch {}
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.todos));
  }

  function uid() {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function normalizeDate(value) {
    if (!value) return new Date().toISOString().slice(0, 10);
    return new Date(value + "T00:00:00").toISOString().slice(0, 10);
  }

  // CRUD operations
  function addTodo({ title, notes, date }) {
    const todo = {
      id: uid(),
      title: title.trim(),
      notes: notes?.trim() || "",
      date: normalizeDate(date),
      completed: false,
      createdAt: Date.now()
    };
    state.todos.unshift(todo);
    save();
    render();
  }

  function updateTodo(id, changes) {
    const idx = state.todos.findIndex(t => t.id === id);
    if (idx === -1) return;
    state.todos[idx] = { ...state.todos[idx], ...changes };
    save();
    render();
  }

  function deleteTodo(id) {
    state.todos = state.todos.filter(t => t.id !== id);
    save();
    render();
  }

  // Rendering
  function render() {
    renderTabs();
    renderList();
    renderCalendar();
  }

  function renderTabs() {
    $$(".tab-button").forEach(btn => {
      const isActive = btn.dataset.view === state.view;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
    $$(".view").forEach(view => view.classList.toggle("is-active", view.id.startsWith(state.view)));
  }

  function renderList() {
    const ul = $("#todo-list");
    if (!ul) return;
    const hideCompleted = $("#filter-completed").checked;

    const todos = state.todos
      .filter(t => (hideCompleted ? !t.completed : true))
      .sort((a, b) => a.date.localeCompare(b.date) || b.createdAt - a.createdAt);

    ul.innerHTML = "";
    if (todos.length === 0) {
      ul.innerHTML = `<li class="todo-item"><div class="todo-left"><span class="todo-notes">아직 할 일이 없어요. 추가해보세요!</span></div></li>`;
      return;
    }

    for (const t of todos) {
      const li = document.createElement("li");
      li.className = "todo-item";
      li.innerHTML = `
        <div class="todo-left">
          <input type="checkbox" ${t.completed ? "checked" : ""} aria-label="완료" data-action="toggle" data-id="${t.id}">
          <div class="todo-content">
            <div class="todo-title">${escapeHtml(t.title)}</div>
            <div class="todo-notes">${t.notes ? escapeHtml(t.notes) : ""}</div>
            <div class="todo-meta"><span class="chip">${t.date}</span></div>
          </div>
        </div>
        <div class="todo-actions">
          <button class="icon-btn edit" data-action="edit" data-id="${t.id}">수정</button>
          <button class="icon-btn delete" data-action="delete" data-id="${t.id}">삭제</button>
        </div>`;
      if (t.completed) li.style.opacity = "0.6";
      ul.appendChild(li);
    }
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, m => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[m]);
  }

  function renderCalendar() {
    const grid = $("#calendar-grid");
    const label = $("#calendar-label");
    if (!grid || !label) return;

    const year = state.calendar.getFullYear();
    const month = state.calendar.getMonth(); // 0-11
    label.textContent = `${year}년 ${month + 1}월`;

    grid.innerHTML = "";
    const weekdays = ["일","월","화","수","목","금","토"];
    for (const w of weekdays) {
      const el = document.createElement("div");
      el.className = "weekday";
      el.textContent = w;
      grid.appendChild(el);
    }

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const offset = firstDay.getDay();
    const totalCells = 42; // 6 weeks grid

    for (let i = 0; i < totalCells; i++) {
      const cell = document.createElement("div");
      cell.className = "day-cell";

      const dayNum = i - offset + 1;
      const inMonth = dayNum >= 1 && dayNum <= lastDay.getDate();
      if (!inMonth) {
        cell.style.visibility = "hidden";
        grid.appendChild(cell);
        continue;
      }

      const dateStr = normalizeDate(`${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`);
      const todayStr = new Date().toISOString().slice(0, 10);

      const header = document.createElement("div");
      header.className = "day-header";
      const num = document.createElement("div");
      num.className = "day-number";
      num.textContent = String(dayNum);
      header.appendChild(num);
      cell.appendChild(header);

      const list = document.createElement("div");
      list.className = "day-list";
      const items = state.todos
        .filter(t => t.date === dateStr)
        .sort((a, b) => Number(a.completed) - Number(b.completed) || a.createdAt - b.createdAt)
        .slice(0, 4);

      if (items.length === 0) {
        const empty = document.createElement("div");
        empty.className = "day-empty";
        empty.textContent = "할 일 없음";
        list.appendChild(empty);
      } else {
        for (const t of items) {
          const pill = document.createElement("div");
          pill.className = "day-pill";
          pill.textContent = t.title;
          list.appendChild(pill);
        }
      }

      if (dateStr === todayStr) cell.classList.add("today");

      cell.appendChild(list);
      grid.appendChild(cell);
    }
  }

  // Events
  function bindEvents() {
    $$(".tab-button").forEach(btn => btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      render();
    }));

    $("#todo-form").addEventListener("submit", e => {
      e.preventDefault();
      const title = $("#todo-title").value.trim();
      const date = $("#todo-date").value || new Date().toISOString().slice(0, 10);
      const notes = $("#todo-notes").value.trim();
      if (!title) return;
      addTodo({ title, notes, date });
      e.target.reset();
      $("#todo-title").focus();
    });

    $("#reset-btn").addEventListener("click", () => {
      $("#todo-title").focus();
    });

    $("#todo-list").addEventListener("click", e => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      const action = btn.getAttribute("data-action");
      if (action === "delete") {
        deleteTodo(id);
      } else if (action === "edit") {
        openEditPrompt(id);
      }
    });

    $("#todo-list").addEventListener("change", e => {
      const input = e.target;
      if (input && input.matches('input[type="checkbox"][data-action="toggle"]')) {
        const id = input.getAttribute("data-id");
        updateTodo(id, { completed: input.checked });
      }
    });

    $("#filter-completed").addEventListener("change", renderList);

    $("#prev-month").addEventListener("click", () => {
      state.calendar.setMonth(state.calendar.getMonth() - 1);
      renderCalendar();
    });
    $("#next-month").addEventListener("click", () => {
      state.calendar.setMonth(state.calendar.getMonth() + 1);
      renderCalendar();
    });
  }

  function openEditPrompt(id) {
    const t = state.todos.find(x => x.id === id);
    if (!t) return;
    const title = prompt("제목 수정", t.title);
    if (title === null) return;
    const date = prompt("날짜 (YYYY-MM-DD)", t.date);
    if (date === null) return;
    const notes = prompt("메모", t.notes || "");
    if (notes === null) return;
    updateTodo(id, { title: title.trim() || t.title, date: normalizeDate(date), notes: notes.trim() });
  }

  // Init
  function init() {
    load();
    const today = new Date().toISOString().slice(0, 10);
    $("#todo-date").value = today;
    bindEvents();
    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})();


