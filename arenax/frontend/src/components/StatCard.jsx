window.ArenaX = window.ArenaX || {};

window.ArenaX.StatCard = function StatCard({ title, value, subtitle, icon, tooltip, badge }) {
  const { TooltipInfo } = window.ArenaX;

  return (
    <div className="arenax-card p-5 flex flex-col justify-between bg-white">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center text-xs font-semibold uppercase tracking-wider text-slate-500">
          <span>{title}</span>
          {tooltip && <TooltipInfo text={tooltip} />}
        </div>
        <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-900 border border-blue-100 flex items-center justify-center shrink-0">
          {icon}
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-bold text-slate-900">{value}</span>
        {badge && (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            {badge}
          </span>
        )}
      </div>

      {subtitle && <p className="mt-1.5 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
};
