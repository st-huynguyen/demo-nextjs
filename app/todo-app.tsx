"use client";

import { debounce, without } from "lodash";
import { useEffect, useMemo, useState } from "react";

import {
  createTodo,
  deleteTodo,
  filterTodos,
  nextLocalId,
  normalizeTitle,
  todoStats,
  updateTodo,
  type Todo,
  type TodoFilter,
  type TodoPatch,
} from "@/lib/todos";

const FILTERS: { value: TodoFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
];

// DummyJSON todos all belong to some user; new ones are created as user 1.
const NEW_TODO_USER_ID = 1;

export function TodoApp({ initialTodos }: { initialTodos: Todo[] }) {
  const [todos, setTodos] = useState(initialTodos);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyIds, setBusyIds] = useState<number[]>([]);
  const [status, setStatus] = useState<TodoFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Filter the list once typing pauses, not on every key press.
  const applyQuery = useMemo(() => debounce(setQuery, 250), []);
  useEffect(() => () => applyQuery.cancel(), [applyQuery]);

  const visible = useMemo(
    () => filterTodos(todos, status, query),
    [todos, status, query],
  );
  const stats = useMemo(() => todoStats(todos), [todos]);

  async function withBusy(id: number, action: () => Promise<void>) {
    setBusyIds((ids) => [...ids, id]);
    try {
      await action();
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusyIds((ids) => without(ids, id));
    }
  }

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = normalizeTitle(draft);
    if (!title) return;
    setAdding(true);
    try {
      const created = await createTodo({
        todo: title,
        completed: false,
        userId: NEW_TODO_USER_ID,
      });
      setTodos((list) => [
        { ...created, id: nextLocalId(list, created.id), local: true },
        ...list,
      ]);
      setDraft("");
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add the todo");
    } finally {
      setAdding(false);
    }
  }

  function handleUpdate(todo: Todo, patch: TodoPatch) {
    return withBusy(todo.id, async () => {
      // Todos created here don't exist on DummyJSON (a PUT would be 404).
      if (!todo.local) await updateTodo(todo.id, patch);
      setTodos((list) =>
        list.map((t) => (t.id === todo.id ? { ...t, ...patch } : t)),
      );
    });
  }

  function handleDelete(todo: Todo) {
    return withBusy(todo.id, async () => {
      if (!todo.local) await deleteTodo(todo.id);
      setTodos((list) => list.filter((t) => t.id !== todo.id));
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleAdd} className="flex gap-2">
        <label htmlFor="new-todo" className="sr-only">
          New todo
        </label>
        <input
          id="new-todo"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="What needs to be done?"
          maxLength={200}
          className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={adding || !normalizeTitle(draft)}
          className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-40"
        >
          {adding ? "Adding…" : "Add"}
        </button>
      </form>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filter todos" className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={status === f.value}
              onClick={() => setStatus(f.value)}
              className="rounded-full px-3 py-1 text-sm text-zinc-600 aria-pressed:bg-zinc-200 aria-pressed:text-zinc-950 dark:text-zinc-400 dark:aria-pressed:bg-zinc-800 dark:aria-pressed:text-zinc-50"
            >
              {f.label} <span className="tabular-nums">({stats[f.value]})</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Search todos"
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value);
            applyQuery(e.target.value);
          }}
          placeholder="Search…"
          className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-zinc-500 sm:w-56 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">
          No todos to show.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {visible.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              busy={busyIds.includes(todo.id)}
              onUpdate={(patch) => handleUpdate(todo, patch)}
              onDelete={() => handleDelete(todo)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function TodoRow({
  todo,
  busy,
  onUpdate,
  onDelete,
}: {
  todo: Todo;
  busy: boolean;
  onUpdate: (patch: TodoPatch) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(todo.todo);

  async function save() {
    const title = normalizeTitle(text);
    if (title && title !== todo.todo) await onUpdate({ todo: title });
    setEditing(false);
  }

  function cancel() {
    setText(todo.todo);
    setEditing(false);
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2.5" aria-busy={busy}>
      <input
        type="checkbox"
        checked={todo.completed}
        disabled={busy}
        onChange={() => onUpdate({ completed: !todo.completed })}
        aria-label={`Mark "${todo.todo}" as ${todo.completed ? "active" : "completed"}`}
        className="size-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
      />

      {editing ? (
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && cancel()}
            aria-label="Edit todo"
            maxLength={200}
            autoFocus
            className="flex-1 rounded border border-zinc-300 bg-white px-2 py-1 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button type="submit" disabled={busy} className="text-sm font-medium">
            Save
          </button>
          <button
            type="button"
            onClick={cancel}
            className="text-sm text-zinc-500"
          >
            Cancel
          </button>
        </form>
      ) : (
        <>
          <span
            className={`flex-1 text-sm ${todo.completed ? "text-zinc-400 line-through" : ""}`}
          >
            {todo.todo}
            {todo.local && (
              <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                local
              </span>
            )}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setText(todo.todo);
              setEditing(true);
            }}
            className="text-sm text-zinc-500 hover:text-zinc-950 disabled:opacity-40 dark:hover:text-zinc-50"
          >
            Edit
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onDelete()}
            className="text-sm text-red-600 hover:text-red-800 disabled:opacity-40 dark:text-red-400"
          >
            Delete
          </button>
        </>
      )}
    </li>
  );
}
