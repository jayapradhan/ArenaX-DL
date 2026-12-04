window.ArenaX = window.ArenaX || {};

window.ArenaX.TooltipInfo = function TooltipInfo({ text }) {
  const [open, setOpen] = React.useState(false);

  return (
    <span className="relative inline-flex items-center ml-1.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label="More information"
        className="w-4 h-4 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold flex items-center justify-center hover:bg-blue-100 focus:outline-none"
      >
        ?
      </button>
      {open && (
        <div className="absolute z-40 bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 p-2.5 rounded-lg bg-white border border-blue-200 shadow-lg text-xs text-slate-700 leading-relaxed font-normal text-left">
          {text}
        </div>
      )}
    </span>
  );
};
