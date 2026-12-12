import { useEffect, useRef, useState } from "react";

export default function EffortSelector({
  levels,
  selected,
  onChange,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  if (!levels?.levels?.length) return null;

  const names = levels.levels.map((level) => level.name);
  const fallback = levels.default || names[0];
  const current = selected && names.includes(selected) ? selected : fallback;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-2.5 py-2 text-xs text-gray-400 bg-gray-800
                   border border-gray-700 rounded-lg hover:border-gray-600 hover:text-gray-300
                   transition-colors disabled:opacity-40 disabled:cursor-not-allowed
                   whitespace-nowrap max-w-[140px]"
        title="Effort level for this chat. It stays until you change it."
      >
        <span className="truncate">{current}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          className="absolute bottom-full mb-2 left-0 w-44 z-50
                     bg-gray-900 border border-gray-700 rounded-xl shadow-2xl
                     p-2 max-h-72 overflow-y-auto"
        >
          <div className="flex flex-col gap-1">
            {names.map((name) => {
              const isActive = name === current;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    onChange(name);
                    setOpen(false);
                  }}
                  className={`flex items-center px-2.5 py-1.5 rounded-lg text-left
                              transition-colors border w-full text-xs font-medium
                              ${
                                isActive
                                  ? "bg-gray-800 border-gray-600 text-indigo-400"
                                  : "bg-gray-800/40 border-transparent text-gray-200 hover:bg-gray-800 hover:border-gray-700"
                              }`}
                >
                  <span className="truncate">{name}</span>
                  {name === fallback && (
                    <span className="ml-auto text-[10px] text-gray-500">default</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
