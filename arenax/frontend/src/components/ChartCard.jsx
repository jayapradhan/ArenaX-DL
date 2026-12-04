window.ArenaX = window.ArenaX || {};

window.ArenaX.ChartCard = function ChartCard({
  title,
  description,
  explanation,
  type = "bar",
  data,
  options = {},
  heightClass = "h-64",
  badge,
}) {
  const canvasRef = React.useRef(null);
  const chartRef = React.useRef(null);

  React.useEffect(() => {
    if (!canvasRef.current || !window.Chart || !data) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const ctx = canvasRef.current.getContext("2d");
    chartRef.current = new window.Chart(ctx, {
      type,
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              color: "#334155",
              font: { size: 11, family: "Inter, sans-serif" },
              boxWidth: 12,
            },
          },
        },
        ...options,
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [type, JSON.stringify(data), JSON.stringify(options)]);

  return (
    <div className="arenax-card p-5 bg-white flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-1">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
        </div>
        {badge && (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 shrink-0">
            {badge}
          </span>
        )}
      </div>

      <div className={`relative w-full ${heightClass} mt-3`}>
        <canvas ref={canvasRef}></canvas>
      </div>

      {explanation && (
        <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
          <span className="font-semibold text-blue-900">How to read this graph: </span>
          {explanation}
        </div>
      )}
    </div>
  );
};
