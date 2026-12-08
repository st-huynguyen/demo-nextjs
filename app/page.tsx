import { Suspense } from "react";

import { listTodos } from "@/lib/todos";

import { TodoApp } from "./todo-app";

const INITIAL_TODO_COUNT = 10;

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12 font-sans sm:py-20">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">Todos</h1>
        <p className="text-sm text-zinc-500">
          Backed by the{" "}
          <a
            href="https://dummyjson.com/docs/todos"
            className="underline underline-offset-2"
            target="_blank"
            rel="noopener noreferrer"
          >
            DummyJSON todos API
          </a>
          , which does not store changes: they last until the page is reloaded.
        </p>
      </header>

      <Suspense fallback={<TodoListSkeleton />}>
        <Todos />
      </Suspense>
    </main>
  );
}

// Fetched at request time (not cached), so the build does not depend on DummyJSON.
async function Todos() {
  const todos = await listTodos(INITIAL_TODO_COUNT).then(
    (res) => res.todos,
    () => null,
  );

  if (!todos) {
    return (
      <p
        role="alert"
        className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
      >
        Could not load todos from DummyJSON. Reload the page to try again.
      </p>
    );
  }

  return <TodoApp initialTodos={todos} />;
}

function TodoListSkeleton() {
  return (
    <div
      className="flex animate-pulse flex-col gap-3"
      aria-label="Loading todos"
    >
      <div className="h-10 rounded-lg bg-zinc-100 dark:bg-zinc-900" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-11 rounded-lg bg-zinc-100 dark:bg-zinc-900" />
      ))}
    </div>
  );
}
