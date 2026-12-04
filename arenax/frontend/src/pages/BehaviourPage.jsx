window.ArenaX = window.ArenaX || {};

window.ArenaX.BehaviourPage = function BehaviourPage({ showToast }) {
  const { api, ChartCard, Icons } = window.ArenaX;
  const [behaviours, setBehaviours] = React.useState([]);
  const [counts, setCounts] = React.useState({});
  const [selectedCategory, setSelectedCategory] = React.useState("All");
  const [loading, setLoading] = React.useState(true);

  const loadBehaviour = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getBehaviour();
      setBehaviours(res.behaviours || []);
      setCounts(res.category_counts || {});
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadBehaviour();
  }, [loadBehaviour]);

  const categories = ["All", "Aggressive", "Defensive", "Strategic", "Adaptive"];
  const filtered =
    selectedCategory === "All"
      ? behaviours
      : behaviours.filter((b) => b.strategy_label === selectedCategory);

  const indexChartData = {
    labels: filtered.map((b) => `${b.agent_code} (${b.name})`),
    datasets: [
      {
        label: "Aggression Index",
        data: filtered.map((b) => b.aggression_index),
        backgroundColor: "#1E3A8A",
        borderRadius: 4,
      },
      {
        label: "Defense Index",
        data: filtered.map((b) => b.defense_index),
        backgroundColor: "#2563EB",
        borderRadius: 4,
      },
      {
        label: "Strategic Index",
        data: filtered.map((b) => b.strategic_index),
        backgroundColor: "#60A5FA",
        borderRadius: 4,
      },
      {
        label: "Adaptability Index",
        data: filtered.map((b) => b.adaptability_index),
        backgroundColor: "#93C5FD",
        borderRadius: 4,
      },
    ],
  };

  const categoryCards = [
    {
      name: "Aggressive",
      desc: "Prioritizes closing distance and attacking nearby opponents to score elimination bonuses.",
      count: counts.Aggressive || 0,
    },
    {
      name: "Defensive",
      desc: "Focuses on shielding, evading close-range threats, and preserving health across ticks.",
      count: counts.Defensive || 0,
    },
    {
      name: "Strategic",
      desc: "Targets high-value Energy Orbs and engages enemies selectively when holding a health advantage.",
      count: counts.Strategic || 0,
    },
    {
      name: "Adaptive",
      desc: "Dynamically balances offense, shielding, and resource collection depending on threat levels.",
      count: counts.Adaptive || 0,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 bg-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Agent Behaviour Analysis
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Classification of agent strategies, movement patterns, and decision styles computed from actual simulation telemetry.
          </p>
        </div>

        <button
          type="button"
          onClick={loadBehaviour}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-blue-50 text-xs font-semibold text-slate-800 self-start"
        >
          <Icons.Reset className="w-3.5 h-3.5" />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {/* 4 Behaviour Categories */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {categoryCards.map((cat) => (
          <button
            key={cat.name}
            type="button"
            onClick={() => setSelectedCategory(cat.name === selectedCategory ? "All" : cat.name)}
            className={`text-left p-5 rounded-xl border transition-colors bg-white ${
              selectedCategory === cat.name
                ? "border-blue-900 ring-2 ring-blue-100"
                : "border-slate-200 hover:border-blue-300"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-blue-950">{cat.name}</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200">
                {cat.count} Agents
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{cat.desc}</p>
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-600 mr-2">Filter by Category:</span>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              selectedCategory === cat
                ? "bg-blue-900 text-white border-blue-900"
                : "bg-white text-slate-700 border-slate-300 hover:bg-blue-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading agent behaviour metrics...
        </div>
      ) : (
        <>
          <ChartCard
            title="Behavioural Dimension Profile by Agent"
            description="Quantifies Aggression, Defense, Strategic Resource Control, and Adaptability (0–100 scale)."
            explanation="Each index is derived from real match actions: attacks attempted, shields raised, orbs collected, and win consistency."
            type="bar"
            data={indexChartData}
            heightClass="h-72"
            badge={`${filtered.length} Agents Shown`}
          />

          {/* Detailed Agent Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((ag) => (
              <div key={ag.agent_code} className="arenax-card p-6 bg-white space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-5 h-5 rounded-full border border-slate-200 shrink-0"
                      style={{ backgroundColor: ag.color }}
                    />
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {ag.agent_code} &mdash; {ag.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {ag.total_matches} matches ({ag.wins} wins / {ag.losses} losses)
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-900 text-white">
                    {ag.strategy_label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/70 p-3 rounded-lg border border-slate-100">
                  <div>
                    <span className="text-slate-500 block">Movement Pattern</span>
                    <strong className="text-slate-900">{ag.movement_pattern}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Decision Behaviour</span>
                    <strong className="text-slate-900">{ag.decision_style}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Win Percentage</span>
                    <strong className="text-blue-900">{ag.win_percentage}%</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Performance Level</span>
                    <strong className="text-blue-900">{ag.performance_level}</strong>
                  </div>
                </div>

                <div className="space-y-2">
                  {[
                    { label: "Aggression", val: ag.aggression_index },
                    { label: "Defense", val: ag.defense_index },
                    { label: "Strategic Control", val: ag.strategic_index },
                    { label: "Adaptability", val: ag.adaptability_index },
                  ].map((m) => (
                    <div key={m.label} className="text-xs">
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-600 font-medium">{m.label}</span>
                        <span className="font-bold text-slate-900">{m.val} / 100</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-700 rounded-full"
                          style={{ width: `${Math.min(100, m.val)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100 flex justify-between text-xs text-slate-600">
                  <span>Average Reward Score: <strong className="text-slate-900">{ag.avg_reward_score}</strong></span>
                  <span>Updated: {ag.updated_at}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
