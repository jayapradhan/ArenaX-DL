window.ArenaX = window.ArenaX || {};

window.ArenaX.ModelPerformancePage = function ModelPerformancePage({ showToast }) {
  const { api, StatCard, ChartCard, Icons } = window.ArenaX;

  const [data, setData] = React.useState(null);
  const [selectedAgent, setSelectedAgent] = React.useState("ALL");
  const [loading, setLoading] = React.useState(true);

  const loadMetrics = React.useCallback(async (agentCode) => {
    setLoading(true);
    try {
      const res = await api.getModelPerformance(agentCode);
      setData(res);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadMetrics(selectedAgent);
  }, [selectedAgent, loadMetrics]);

  if (loading && !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center bg-white">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-900 rounded-full animate-spin mx-auto" />
        <p className="mt-3 text-sm text-slate-600">Loading model evaluation metrics...</p>
      </div>
    );
  }

  const summary = (data && data.summary) || {};
  const episodes = (data && data.episodes) || [];
  const agents = (data && data.agents) || [];
  const agentHistory = (data && data.agent_performance_history) || [];

  const lossChartData = {
    labels: episodes.map((e) => `Ep ${e.episode_number}`),
    datasets: [
      {
        label: "Training Loss",
        data: episodes.map((e) => e.training_loss),
        borderColor: "#1E3A8A",
        backgroundColor: "rgba(30, 58, 138, 0.08)",
        fill: true,
        tension: 0.3,
      },
      {
        label: "Validation Loss",
        data: episodes.map((e) => e.validation_loss),
        borderColor: "#60A5FA",
        borderDash: [5, 4],
        fill: false,
        tension: 0.3,
      },
    ],
  };

  const cumulativeChartData = {
    labels: episodes.map((e) => `Ep ${e.episode_number}`),
    datasets: [
      {
        label: "Cumulative Reward",
        data: episodes.map((e) => e.cumulative_reward),
        borderColor: "#2563EB",
        backgroundColor: "rgba(37, 99, 235, 0.1)",
        fill: true,
        tension: 0.25,
      },
    ],
  };

  const episodeRewardChartData = {
    labels: episodes.map((e) => `Ep ${e.episode_number}`),
    datasets: [
      {
        label: "Episode Reward",
        data: episodes.map((e) => e.total_reward),
        backgroundColor: "#1E3A8A",
        borderRadius: 4,
      },
      {
        label: "F1-Score (%)",
        data: episodes.map((e) => e.f1_score),
        backgroundColor: "#93C5FD",
        borderRadius: 4,
      },
    ],
  };

  const convergenceChartData = {
    labels: episodes.map((e) => `Ep ${e.episode_number}`),
    datasets: [
      {
        label: "Action Accuracy (%)",
        data: episodes.map((e) => e.accuracy),
        borderColor: "#1E3A8A",
        tension: 0.3,
      },
      {
        label: "Precision (%)",
        data: episodes.map((e) => e.precision_score),
        borderColor: "#2563EB",
        tension: 0.3,
      },
      {
        label: "Recall (%)",
        data: episodes.map((e) => e.recall_score),
        borderColor: "#60A5FA",
        tension: 0.3,
      },
    ],
  };

  const agentPerfChartData = {
    labels:
      selectedAgent === "ALL"
        ? agents.map((a) => `${a.agent_code} (${a.name})`)
        : agentHistory.map((h, idx) => h.match_code || `Match #${idx + 1}`),
    datasets:
      selectedAgent === "ALL"
        ? [
            {
              label: "Avg Reward",
              data: agents.map((a) => a.avg_reward),
              backgroundColor: "#1E3A8A",
              borderRadius: 5,
            },
            {
              label: "Win Rate (%)",
              data: agents.map((a) => a.win_rate),
              backgroundColor: "#60A5FA",
              borderRadius: 5,
            },
          ]
        : [
            {
              label: `${selectedAgent} Match Score`,
              data: agentHistory.map((h) => h.score),
              borderColor: "#1E3A8A",
              backgroundColor: "rgba(30, 58, 138, 0.1)",
              fill: true,
              tension: 0.25,
            },
            {
              label: `${selectedAgent} Reward`,
              data: agentHistory.map((h) => h.reward),
              borderColor: "#3B82F6",
              fill: false,
              tension: 0.25,
            },
          ],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 bg-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Model Performance &amp; Convergence Metrics
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Evaluation metrics computed with Scikit-learn &amp; PyTorch across training episodes and individual agents.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-700">Inspect Agent:</label>
          <select
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white text-slate-900"
          >
            <option value="ALL">All Agents Comparison</option>
            {agents.map((a) => (
              <option key={a.agent_code} value={a.agent_code}>
                {a.agent_code} &mdash; {a.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Classification & Latency KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Accuracy"
          value={`${summary.accuracy || 0}%`}
          subtitle="Correct action predictions"
          icon={<Icons.Brain className="w-4 h-4" />}
          tooltip="Percentage of validation steps where LSTM predicted the exact agent action."
        />
        <StatCard
          title="Precision"
          value={`${summary.precision || 0}%`}
          subtitle="Weighted precision"
          icon={<Icons.Chart className="w-4 h-4" />}
          tooltip="Ratio of true positive action predictions out of total predicted positives."
        />
        <StatCard
          title="Recall"
          value={`${summary.recall || 0}%`}
          subtitle="Weighted recall"
          icon={<Icons.Activity className="w-4 h-4" />}
          tooltip="Proportion of actual agent actions successfully identified by the model."
        />
        <StatCard
          title="F1-Score"
          value={`${summary.f1_score || 0}%`}
          subtitle="Harmonic mean"
          icon={<Icons.Trophy className="w-4 h-4" />}
          tooltip="Balanced harmonic mean of Precision and Recall."
        />
        <StatCard
          title="Inference Time"
          value={`${summary.inference_ms || 0.8} ms`}
          badge={`${summary.total_episodes || 0} eps`}
          subtitle="Per-step prediction"
          icon={<Icons.History className="w-4 h-4" />}
          tooltip="Average CPU time required for the neural network to predict an action."
        />
      </div>

      {/* Graphs Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Training & Validation Loss Graph"
          description="Monitors model optimization and generalization across episodes."
          explanation="Decreasing training and validation loss together indicates the network is learning real gameplay patterns without overfitting."
          type="line"
          data={lossChartData}
          badge={`Latest Loss: ${summary.training_loss || 0}`}
        />
        <ChartCard
          title="Cumulative Rewards"
          description="Total reinforcement learning reward accumulated over episodes."
          explanation="A steadily climbing cumulative reward slope demonstrates consistent positive policy performance."
          type="line"
          data={cumulativeChartData}
          badge="DQN Reward"
        />
      </div>

      {/* Graphs Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Episode Rewards & F1-Score"
          description="Per-episode mean reward alongside classification F1-Score."
          explanation="Shows how each training batch performs in both game score and sequential action prediction quality."
          type="bar"
          data={episodeRewardChartData}
        />
        <ChartCard
          title="Learning Convergence (Accuracy, Precision, Recall)"
          description="Tracks classification stability as epsilon exploration decays."
          explanation="When the three curves stabilize at high percentages, the model has converged on consistent behaviour predictions."
          type="line"
          data={convergenceChartData}
        />
      </div>

      {/* Individual Agent Selector Chart */}
      <ChartCard
        title={
          selectedAgent === "ALL"
            ? "Agent Performance Comparison"
            : `Individual Performance Trend: ${selectedAgent}`
        }
        description={
          selectedAgent === "ALL"
            ? "Select any specific agent from the top-right dropdown to inspect its match-by-match trajectory."
            : `Match-by-match score and reinforcement reward trajectory for agent ${selectedAgent}.`
        }
        explanation="Comparing individual match trajectories highlights whether an agent improves or adapts across varying match difficulties."
        type={selectedAgent === "ALL" ? "bar" : "line"}
        data={agentPerfChartData}
        heightClass="h-72"
      />
    </div>
  );
};
