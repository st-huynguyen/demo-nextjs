import {
  countBy,
  filter,
  includes,
  max,
  map,
  toLower,
  trim,
  trimEnd,
} from "lodash";

// DummyJSON fakes its writes: POST, PUT and DELETE answer as if they worked, but
// nothing is stored. A todo created through the API answers with the same id every
// time (total + 1) and is 404 on a later PUT or DELETE, so the app keeps created
// todos in the browser only and flags them `local`.
export const DEFAULT_TODOS_API_URL = "https://dummyjson.com/todos";

// Set NEXT_PUBLIC_TODOS_API_URL in .env.local (see .env.example). The browser calls
// the API too, so it needs the NEXT_PUBLIC_ prefix: `next build` inlines the value
// into the client bundle, and changing it later needs a new build. Read it as
// `process.env.NEXT_PUBLIC_…` in full, or Next.js does not inline it.
export const TODOS_API_URL = trimEnd(
  trim(process.env.NEXT_PUBLIC_TODOS_API_URL) || DEFAULT_TODOS_API_URL,
  "/",
);

export type Todo = {
  id: number;
  todo: string;
  completed: boolean;
  userId: number;
  /** Created in this browser session: it does not exist on DummyJSON. */
  local?: boolean;
};

export type TodoListResponse = {
  todos: Todo[];
  total: number;
  skip: number;
  limit: number;
};

export type NewTodo = Pick<Todo, "todo" | "completed" | "userId">;
export type TodoPatch = Partial<Pick<Todo, "todo" | "completed">>;
export type TodoFilter = "all" | "active" | "completed";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = init?.method ?? "GET";
  const res = await fetch(`${TODOS_API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    throw new Error(
      `${method} ${TODOS_API_URL}${path} failed with ${res.status}`,
    );
  }
  return (await res.json()) as T;
}

export function listTodos(limit = 10): Promise<TodoListResponse> {
  return request<TodoListResponse>(`?limit=${limit}`);
}

export function createTodo(input: NewTodo): Promise<Todo> {
  return request<Todo>("/add", { method: "POST", body: JSON.stringify(input) });
}

export function updateTodo(id: number, patch: TodoPatch): Promise<Todo> {
  return request<Todo>(`/${id}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  });
}

export function deleteTodo(id: number): Promise<Todo & { isDeleted: boolean }> {
  return request(`/${id}`, { method: "DELETE" });
}

/** Trims the title and folds runs of whitespace into one space. */
export function normalizeTitle(title: string): string {
  return trim(title).replace(/\s+/g, " ");
}

/** An id that no todo in the list has, and at least the id DummyJSON answered with. */
export function nextLocalId(todos: Todo[], apiId = 0): number {
  return Math.max(apiId, (max(map(todos, "id")) ?? 0) + 1);
}

export function filterTodos(
  todos: Todo[],
  status: TodoFilter,
  query = "",
): Todo[] {
  const needle = toLower(normalizeTitle(query));
  return filter(todos, (t) => {
    if (status === "active" && t.completed) return false;
    if (status === "completed" && !t.completed) return false;
    return needle === "" || includes(toLower(t.todo), needle);
  });
}

export function todoStats(todos: Todo[]): Record<TodoFilter, number> {
  const counts = countBy(todos, (t) => (t.completed ? "completed" : "active"));
  return {
    all: todos.length,
    active: counts.active ?? 0,
    completed: counts.completed ?? 0,
  };
}
