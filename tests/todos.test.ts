import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createTodo,
  deleteTodo,
  filterTodos,
  listTodos,
  nextLocalId,
  normalizeTitle,
  todoStats,
  TODOS_API_URL,
  updateTodo,
  type Todo,
} from "../lib/todos";

const todos: Todo[] = [
  { id: 1, todo: "Buy milk", completed: false, userId: 1 },
  { id: 2, todo: "Walk the dog", completed: true, userId: 2 },
  { id: 7, todo: "Buy bread", completed: true, userId: 1 },
];

function mockFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("TODOS_API_URL", () => {
  // The URL is read once when the module loads, so each case imports it fresh.
  async function loadUrl(value: string | undefined) {
    vi.stubEnv("NEXT_PUBLIC_TODOS_API_URL", value);
    vi.resetModules();
    return (await import("../lib/todos")).TODOS_API_URL;
  }

  it("comes from NEXT_PUBLIC_TODOS_API_URL, without a trailing slash", async () => {
    await expect(loadUrl(" https://api.example.test/todos/ ")).resolves.toBe(
      "https://api.example.test/todos",
    );
  });

  it("falls back to DummyJSON when the variable is unset or blank", async () => {
    await expect(loadUrl(undefined)).resolves.toBe(
      "https://dummyjson.com/todos",
    );
    await expect(loadUrl("   ")).resolves.toBe("https://dummyjson.com/todos");
  });
});

describe("DummyJSON client", () => {
  it("lists todos with a limit", async () => {
    const fetchMock = mockFetch({ todos, total: 254, skip: 0, limit: 3 });
    await expect(listTodos(3)).resolves.toMatchObject({ todos, total: 254 });
    expect(fetchMock).toHaveBeenCalledWith(
      `${TODOS_API_URL}?limit=3`,
      expect.anything(),
    );
  });

  it("creates a todo with POST /add", async () => {
    const created = { id: 255, todo: "New", completed: false, userId: 1 };
    const fetchMock = mockFetch(created);
    await expect(
      createTodo({ todo: "New", completed: false, userId: 1 }),
    ).resolves.toEqual(created);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${TODOS_API_URL}/add`);
    expect(init).toMatchObject({ method: "POST" });
    expect(JSON.parse(init.body)).toEqual({
      todo: "New",
      completed: false,
      userId: 1,
    });
  });

  it("updates a todo with PUT /:id", async () => {
    const fetchMock = mockFetch({ ...todos[0], completed: true });
    await updateTodo(1, { completed: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${TODOS_API_URL}/1`);
    expect(init).toMatchObject({
      method: "PUT",
      body: JSON.stringify({ completed: true }),
    });
  });

  it("deletes a todo with DELETE /:id", async () => {
    const fetchMock = mockFetch({ ...todos[0], isDeleted: true });
    await expect(deleteTodo(1)).resolves.toMatchObject({ isDeleted: true });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
  });

  it("throws when DummyJSON answers with an error status", async () => {
    mockFetch({ message: "Todo with id '999' not found" }, 404);
    await expect(updateTodo(999, { completed: true })).rejects.toThrow(
      /failed with 404/,
    );
  });
});

describe("todo helpers", () => {
  it("normalizes titles", () => {
    expect(normalizeTitle("  Buy   some\tmilk \n")).toBe("Buy some milk");
    expect(normalizeTitle("   ")).toBe("");
  });

  it("picks an id no todo has, and at least the API id", () => {
    expect(nextLocalId(todos)).toBe(8);
    expect(nextLocalId(todos, 255)).toBe(255);
    expect(nextLocalId([], 0)).toBe(1);
  });

  it("filters by status and search text", () => {
    expect(filterTodos(todos, "all").map((t) => t.id)).toEqual([1, 2, 7]);
    expect(filterTodos(todos, "active").map((t) => t.id)).toEqual([1]);
    expect(filterTodos(todos, "completed").map((t) => t.id)).toEqual([2, 7]);
    expect(filterTodos(todos, "all", "  BUY ").map((t) => t.id)).toEqual([
      1, 7,
    ]);
    expect(filterTodos(todos, "completed", "buy").map((t) => t.id)).toEqual([
      7,
    ]);
  });

  it("counts todos by status", () => {
    expect(todoStats(todos)).toEqual({ all: 3, active: 1, completed: 2 });
    expect(todoStats([])).toEqual({ all: 0, active: 0, completed: 0 });
  });
});
