import { useEffect, useRef, useState } from "react";
import { Search, UserCheck, X } from "lucide-react";
import { Button } from "./components/ui/button";
import { Failure } from "./failure";
import { message } from "./api";
import type { Student } from "./model";

import type { StudentMatch as Match } from "./contract";

type Props = {
  friends: Student["friends"];
  find: (query: string, signal: AbortSignal) => Promise<Match[]>;
  expired: () => void;
};

export function Friends({ friends, find, expired }: Props) {
  const field = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState("");
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    query: string;
    items: Match[];
    error?: string;
  }>();
  const query = input.trim().replace(/\s+/g, " ");
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const items = await find(query, controller.signal);
        if (!controller.signal.aborted) setResult({ query, items });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof Failure && error.status === 401) {
          expired();
          return;
        }
        setResult({ query, items: [], error: message(error) });
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, retry, find, expired]);

  const pending = Boolean(query && query !== result?.query);
  const error = query && result?.query === query && result.error;
  const list = query
    ? result?.query === query
      ? result.items
      : []
    : friends.map((f) => ({ name: f.name, isFriend: true }));
  function update(value: string) {
    if (value.trim().replace(/\s+/g, " ") !== query) setResult(undefined);
    setInput(value);
  }

  return (
    <section className="card students">
      <div className="search">
        <Search aria-hidden="true" />
        <input
          ref={field}
          type="search"
          aria-label="Поиск учеников по имени или фамилии"
          placeholder="Поиск по имени или фамилии"
          value={input}
          onChange={(e) => update(e.target.value)}
          maxLength={80}
          autoComplete="off"
          onKeyDown={(e) => {
            if (e.key === "Escape") update("");
          }}
        />
        {input && (
          <button
            type="button"
            aria-label="Очистить поиск"
            onClick={() => {
              field.current?.focus();
              update("");
            }}
          >
            <X />
          </button>
        )}
      </div>
      <div className="studentsStatus" role="status" aria-live="polite">
        {pending
          ? "Ищем учеников…"
          : error
            ? ""
            : query
              ? list.length
                ? "Найдено в TUMO · " + list.length
                : "Никого не нашли. Проверьте имя или фамилию."
              : list.length
                ? "Мои друзья · " + list.length
                : "Пока нет друзей. Найдите ученика по имени или фамилии."}
      </div>
      {error && (
        <div className="flex gap-3 items-center flex-wrap">
          <p role="alert">{error}</p>
          <Button
            variant="outline"
            onClick={() => {
              setResult(undefined);
              setRetry(retry + 1);
            }}
          >
            Повторить
          </Button>
        </div>
      )}
      {list.length > 0 && (
        <div className="friendList" role="list">
          {list.map((f) => (
            <div key={f.name} role="listitem">
              <span
                aria-hidden="true"
                className={"avatar c" + (f.name.charCodeAt(0) % 4)}
              >
                {f.name[0]}
              </span>
              <div>
                <b>{f.name}</b>
                {query && f.isFriend && (
                  <small className="friendMark">
                    <UserCheck aria-hidden="true" />В друзьях
                  </small>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
