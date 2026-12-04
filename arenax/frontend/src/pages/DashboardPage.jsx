window.ArenaX = window.ArenaX || {};

window.ArenaX.DashboardPage = function DashboardPage({ onNavigate, showToast }) {
  const { api, Icons, StatCard, ChartCard } = window.ArenaX;
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err.message);
      if (showToast) showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center bg-white">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-900 rounded-full animate-spin mx-auto" />
        <p className="mt-3 text-sm text-slate-600">Loading real-time dashboard analytics...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 bg-white">
        <div className="arenax-card p-6 border-red-200 text-center">
          <p className="text-sm font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="mt-4 px-4 py-2 rounded-lg bg-blue-900 text-white text-xs font-semibold"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const kpis = data.kpis;
  const agents = data.agent_comparison || [];
  const behaviour = data.behaviour_distribution || {};
  const episodes = data.learning_progress || [];

  const perfChartData = {
    labels: agents.map((a) => `${a.agent_code} (${a.name})`),
    datasets: [
      {
        label: "Average Reward Score",
        data: agents.map((a) => a.avg_reward),
        backgroundColor: "#1E3A8A",
        borderRadius: 6,
      },
      {
        label: "Win Rate (%)",
        data: agents.map((a) => a.win_rate),
        backgroundColor: "#60A5FA",
        borderRadius: 6,
      },
    ],
  };

  const winLossChartData = {
    labels: agents.map((a) => a.agent_code),
    datasets: [
      {
        label: "Wins",
        data: agents.map((a) => a.wins),
        backgroundColor: "#2563EB",
        borderRadius: 4,
      },
      {
        label: "Losses",
        data: agents.map((a) => a.losses),
        backgroundColor: "#CBD5E1",
        borderRadius: 4,
      },
    ],
  };

  const behaviourChartData = {
    labels: Object.keys(behaviour),
    datasets: [
      {
        data: Object.values(behaviour),
        backgroundColor: ["#1E3A8A", "#2563EB", "#60A5FA", "#93C5FD"],
        borderColor: "#FFFFFF",
        borderWidth: 2,
      },
    ],
  };

  const learningChartData = {
    labels: episodes.map((e) => `Ep ${e.episode}`),
    datasets: [
      {
        label: "Action Prediction Accuracy (%)",
        data: episodes.map((e) => e.accuracy),
        borderColor: "#1E3A8A",
        backgroundColor: "rgba(30, 58, 138, 0.08)",
        fill: true,
        tension: 0.3,
      },
    ],
  };

  const rewardChartData = {
    labels: episodes.map((e) => `Ep ${e.episode}`),
    datasets: [
      {
        label: "Episode Mean Reward",
        data: episodes.map((e) => e.reward),
        borderColor: "#2563EB",
        backgroundColor: "rgba(37, 99, 235, 0.1)",
        fill: true,
        tension: 0.25,
      },
      {
        label: "Training Loss (x50 scaled)",
        data: episodes.map((e) => Number((e.training_loss * 50).toFixed(2))),
        borderColor: "#64748B",
        borderDash: [5, 4],
        fill: false,
        tension: 0.25,
      },
    ],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 bg-white">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Real-Time Analytics Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live overview of registered agents, competitive match telemetry, and deep learning training progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium px-3 py-1.5 rounded-lg bg-blue-50 text-blue-900 border border-blue-200">
            Data Source: {kpis.real_matches} Live Matches &bull; {kpis.demo_matches} Baseline Demo Matches
          </span>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-blue-50 text-xs font-semibold text-slate-800"
          >
            <Icons.Reset className="w-3.5 h-3.5" />
            <span>Refresh Data</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("simulation")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold"
          >
            <Icons.Play className="w-3.5 h-3.5" />
            <span>Run New Match</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Agents"
          value={kpis.total_agents}
          subtitle="Registered in SQLite"
          icon={<Icons.Users className="w-4 h-4" />}
          tooltip="Total number of autonomous AI agents stored in the database."
        />
        <StatCard
          title="Active Agents"
          value={kpis.active_agents}
          subtitle="Ready for Arena matches"
          icon={<Icons.Activity className="w-4 h-4" />}
          tooltip="Agents enabled and available to compete in the 2D simulation."
        />
        <StatCard
          title="Completed Matches"
          value={kpis.completed_matches}
          subtitle={`${kpis.real_matches} live, ${kpis.demo_matches} demo`}
          icon={<Icons.Trophy className="w-4 h-4" />}
          tooltip="Total competitive simulations finished and saved persistently."
        />
        <StatCard
          title="Avg Performance"
          value={kpis.avg_performance_score}
          subtitle="Mean reward score"
          icon={<Icons.Chart className="w-4 h-4" />}
          tooltip="Average reinforcement reward earned per match across all agents."
        />
        <StatCard
          title="Avg Win Rate"
          value={`${kpis.avg_win_rate}%`}
          badge={`Model ${kpis.model_accuracy}%`}
          subtitle="LSTM action accuracy"
          icon={<Icons.Brain className="w-4 h-4" />}
          tooltip="Average match win percentage alongside latest LSTM action prediction accuracy."
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Agent Performance Comparison"
          description="Compares average reward earned and match win rate across every agent."
          explanation="Taller dark-navy bars indicate agents earning higher reinforcement rewards, while light-blue bars show how often each agent wins."
          type="bar"
          data={perfChartData}
          badge="SQLite Telemetry"
        />
        <ChartCard
          title="Win / Loss Distribution"
          description="Breakdown of total victories versus defeats per AI agent."
          explanation="Stacked or grouped counts reveal which strategies dominate competitive matches over multiple rounds."
          type="bar"
          data={winLossChartData}
          badge="Match Outcomes"
        />
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard
          title="Behaviour Patterns"
          description="Distribution of learned agent playstyles."
          explanation="Agents are classified dynamically into Aggressive, Defensive, Strategic, or Adaptive based on attack, shield, and orb telemetry."
          type="doughnut"
          data={behaviourChartData}
          badge="4 Categories"
        />
        <ChartCard
          title="Learning Progress Over Episodes"
          description="LSTM action prediction accuracy across training episodes."
          explanation="An upward trend shows the neural network is getting better at predicting how agents react in competitive game states."
          type="line"
          data={learningChartData}
          badge={`${kpis.trained_episodes} Trained / ${kpis.demo_episodes} Demo`}
        />
        <ChartCard
          title="Reward & Loss Analysis"
          description="Episode reward trend compared against scaled training loss."
          explanation="As training loss decreases, agents typically collect higher rewards by making smarter combat and resource decisions."
          type="line"
          data={rewardChartData}
          badge="DQN + LSTM"
        />
      </div>

      {/* Agent Behaviour Statistics Summary Table */}
      <div className="arenax-card p-6 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Agent Behaviour Statistics</h2>
            <p className="text-xs text-slate-500">
              Persistent performance summary synchronized from SQLite.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("behaviour")}
            className="text-xs font-semibold text-blue-700 hover:text-blue-900"
          >
            Open Full Behaviour Analysis &rarr;
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-4">Agent</th>
                <th className="py-3 px-3">Behaviour Category</th>
                <th className="py-3 px-3">Matches</th>
                <th className="py-3 px-3">Wins / Losses</th>
                <th className="py-3 px-3">Win Rate</th>
                <th className="py-3 pl-3">Avg Reward</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {agents.map((ag) => (
                <tr key={ag.agent_code} className="hover:bg-blue-50/40">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: ag.color }}
                      />
                      <span className="font-bold text-slate-900">{ag.agent_code}</span>
                      <span className="text-slate-600">{ag.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-900 border border-blue-200">
                      {ag.behaviour_category}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-700">{ag.total_matches}</td>
                  <td className="py-3 px-3 text-slate-700">
                    {ag.wins}W / {ag.losses}L
                  </td>
                  <td className="py-3 px-3 font-semibold text-blue-900">{ag.win_rate}%</td>
                  <td className="py-3 pl-3 font-semibold text-slate-900">{ag.avg_reward}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
