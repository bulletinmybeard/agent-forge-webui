import { homeRelative } from "../lib/sessionGroups";

/** Read-only: the folder is fixed when af creates the session. */
export default function WorkdirChip({ workdir, host }) {
  return (
    <div
      className="flex items-center gap-1.5 px-2.5 py-2 text-xs text-gray-400
                 bg-gray-900 border border-gray-700 rounded-lg whitespace-nowrap max-w-[240px]"
      title={`CLI session folder: ${workdir}${host ? ` on ${host}` : ""}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="flex-shrink-0 opacity-70"
        aria-hidden="true"
      >
        <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
      </svg>
      <span className="truncate font-mono">{homeRelative(workdir)}</span>
    </div>
  );
}
