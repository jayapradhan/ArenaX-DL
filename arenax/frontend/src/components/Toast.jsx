window.ArenaX = window.ArenaX || {};

window.ArenaX.Toast = function Toast({ toast, onClose }) {
  if (!toast) return null;
  const isError = toast.type === "error";
  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-md">
      <div
        className={`flex items-start gap-3 px-4 py-3 rounded-xl border shadow-lg bg-white ${
          isError ? "border-red-300 text-red-900" : "border-blue-300 text-blue-950"
        }`}
      >
        <span
          className={`mt-0.5 w-2.5 h-2.5 rounded-full shrink-0 ${
            isError ? "bg-red-600" : "bg-blue-600"
          }`}
        />
        <div className="text-sm font-medium flex-1">{toast.message}</div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 text-xs font-semibold ml-2"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};
