window.ArenaX = window.ArenaX || {};

window.ArenaX.DeepLearningPage = function DeepLearningPage({ showToast }) {
  const { api, Icons, ChartCard, TooltipInfo } = window.ArenaX;

  const [perfData, setPerfData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [training, setTraining] = React.useState(false);

  // Training Config
  const [episodes, setEpisodes] = React.useState(12);
  const [learningRate, setLearningRate] = React.useState(0.002);
  const [gamma, setGamma] = React.useState(0.95);
  const [batchSize, setBatchSize] = React.useState(32);
  const [hiddenDim, setHiddenDim] = React.useState(64);
  const [lastTrainResult, setLastTrainResult] = React.useState(null);

  // Live Predictor State
  const [predInputs, setPredInputs] = React.useState({
    health: 75,
    dist_orb: 0.35,
    dist_opp: 0.14,
    opp_health: 55,
    strategy_profile: "Adaptive",
  });
  const [predResult, setPredResult] = React.useState(null);
  const [predicting, setPredicting] = React.useState(false);

  const loadModelState = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getModelPerformance("ALL");
      setPerfData(res);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadModelState();
  }, [loadModelState]);

  const handleTrain = async (e) => {
    e.preventDefault();
    setTraining(true);
    try {
      const res = await api.trainModel({
        episodes: Number(episodes),
        learning_rate: Number(learningRate),
        gamma: Number(gamma),
        batch_size: Number(batchSize),
        hidden_dim: Number(hiddenDim),
      });
      setLastTrainResult(res.result);
      await loadModelState();
      showToast(res.message, "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setTraining(false);
    }
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setPredicting(true);
    try {
      const res = await api.predictAction(predInputs);
      setPredResult(res);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setPredicting(false);
    }
  };

  const sevenSteps = [
    {
      num: "1",
      title: "Input Data",
      desc: "Raw gameplay telemetry collected each tick: agent coordinates, health, energy orb locations, opponent actions, and previous moves.",
    },
    {
      num: "2",
      title: "State Representation",
      desc: "Normalized into an 11-dimensional numeric vector (positions, health ratio, relative orb/enemy vectors, and threat score) plus a 5-step sequence for LSTM.",
    },
    {
      num: "3",
      title: "Neural Network",
      desc: "PyTorch DQN (11 → 64 → 64 → 6) estimates Q-values for each action, while PyTorch LSTM (23 → 64 → 32 → 6) models sequential behaviour probabilities.",
    },
    {
      num: "4",
      title: "Action Selection",
      desc: "Invalid moves into obstacles or out-of-range attacks are masked. Agents use epsilon-greedy exploration during training and argmax Q(s,a) during evaluation.",
    },
    {
      num: "5",
      title: "Reward System",
      desc: "+10 for collecting an energy orb, +8 for landing an attack, +18 for elimination, +4.5 for blocking an incoming attack, and -15 on defeat.",
    },
    {
      num: "6",
      title: "Model Training",
      desc: "Experiences (s, a, r, s', done) are stored in an 8,000-slot Experience Replay buffer and sampled in mini-batches with Adam optimization and Target Network syncing.",
    },
    {
      num: "7",
      title: "Performance Output",
      desc: "Evaluated with Scikit-learn Accuracy, Precision, Recall, F1-Score, Training/Validation Loss, and real-time Softmax confidence percentages.",
    },
  ];

  const summary = perfData ? perfData.summary : {};
  const episodesList = perfData ? perfData.episodes || [] : [];

  const trainingChartData = {
    labels: episodesList.map((ep) => `Ep ${ep.episode_number}`),
    datasets: [
      {
        label: "Episode Reward",
        data: episodesList.map((ep) => ep.total_reward),
        borderColor: "#1E3A8A",
        backgroundColor: "rgba(30, 58, 138, 0.08)",
        fill: true,
        tension: 0.3,
      },
      {
        label: "Prediction Accuracy (%)",
        data: episodesList.map((ep) => ep.accuracy),
        borderColor: "#3B82F6",
        fill: false,
        tension: 0.3,
      },
    ],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 bg-white">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Deep Learning Engine (DQN + LSTM)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Train the PyTorch Multi-Agent Deep Q-Network &amp; LSTM Behaviour Predictor on CPU and test live inference.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-900">
            Replay Buffer: {summary.replay_buffer_size || 0} transitions
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
            Trained: {summary.trained_episodes || 0} eps &bull; Demo Baseline: {summary.demo_episodes || 0} eps
          </span>
        </div>
      </div>

      {/* Transparency Banner: Real Trained vs Baseline Demo */}
      <div className="arenax-card-blue p-4 bg-white text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <strong className="text-blue-900">Model Provenance Transparency: </strong>
          Initial startup runs a 6-episode bootstrap labeled{" "}
          <span className="font-semibold text-slate-900">baseline_demo</span>. Clicking{" "}
          <strong>Start PyTorch Training</strong> below executes real multi-agent self-play and
          gradient updates labeled <span className="font-semibold text-blue-800">trained</span>.
        </div>
        <span className="px-2.5 py-1 rounded-full bg-blue-900 text-white font-semibold shrink-0">
          Latest Source: {summary.latest_source || "baseline_demo"}
        </span>
      </div>

      {/* Interactive Training Console + Live Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 arenax-card p-6 bg-white">
          <h2 className="text-lg font-bold text-slate-900 mb-1">
            Train Multi-Agent Model (PyTorch)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Configure a lightweight CPU-friendly training configuration and run live backpropagation.
          </p>

          <form onSubmit={handleTrain} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Training Episodes
                  <TooltipInfo text="Number of competitive self-play episodes to train (3 to 80)." />
                </label>
                <input
                  type="number"
                  min="3"
                  max="80"
                  value={episodes}
                  onChange={(e) => setEpisodes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hidden Neurons
                </label>
                <select
                  value={hiddenDim}
                  onChange={(e) => setHiddenDim(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value={32}>32 Neurons (Fast)</option>
                  <option value={64}>64 Neurons (Default)</option>
                  <option value={128}>128 Neurons (Deep)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Learning Rate
                </label>
                <input
                  type="number"
                  step="0.0005"
                  min="0.0001"
                  max="0.05"
                  value={learningRate}
                  onChange={(e) => setLearningRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Discount (&gamma;)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.5"
                  max="0.99"
                  value={gamma}
                  onChange={(e) => setGamma(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Batch Size
                </label>
                <select
                  value={batchSize}
                  onChange={(e) => setBatchSize(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value={16}>16</option>
                  <option value={32}>32</option>
                  <option value={64}>64</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={training}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold disabled:opacity-60"
            >
              {training ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>Training DQN &amp; LSTM ({episodes} episodes)...</span>
                </>
              ) : (
                <>
                  <Icons.Brain className="w-4 h-4" />
                  <span>Start PyTorch Training</span>
                </>
              )}
            </button>
          </form>

          {lastTrainResult && (
            <div className="mt-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs space-y-1">
              <div className="font-bold text-blue-950">
                Latest Real Training Run ({lastTrainResult.episodes_trained} episodes)
              </div>
              <div className="grid grid-cols-2 gap-1 text-slate-700">
                <span>Accuracy: <strong>{lastTrainResult.latest_metrics.accuracy}%</strong></span>
                <span>F1-Score: <strong>{lastTrainResult.latest_metrics.f1_score}%</strong></span>
                <span>Train Loss: <strong>{lastTrainResult.latest_metrics.training_loss}</strong></span>
                <span>Val Loss: <strong>{lastTrainResult.latest_metrics.validation_loss}</strong></span>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {loading && !perfData ? (
            <div className="arenax-card p-10 text-center text-sm text-slate-500">
              Loading training history...
            </div>
          ) : (
            <ChartCard
              title="Training Progress & Episode Rewards"
              description="Combined view of real self-play rewards and LSTM action prediction accuracy."
              explanation="Rising reward and accuracy curves confirm the DQN policy and LSTM predictor are learning competitive strategies over episodes."
              type="line"
              data={trainingChartData}
              heightClass="h-72"
              badge={`Latest Acc: ${summary.accuracy || 0}%`}
            />
          )}
        </div>
      </div>

      {/* Live Inference & Confidence Inspector */}
      <div className="arenax-card p-6 bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Interactive State-to-Action Inference Tester
            </h2>
            <p className="text-xs text-slate-500">
              Test how the trained DQN chooses Q-values and how the LSTM predicts action probabilities &amp; confidence.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handlePredict} className="lg:col-span-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Agent Health ({predInputs.health}%)
                </label>
                <input
                  type="range"
                  min="5"
                  max="100"
                  value={predInputs.health}
                  onChange={(e) => setPredInputs({ ...predInputs, health: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Opponent Health ({predInputs.opp_health}%)
                </label>
                <input
                  type="range"
                  min="5"
                  max="100"
                  value={predInputs.opp_health}
                  onChange={(e) => setPredInputs({ ...predInputs, opp_health: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dist to Nearest Orb ({predInputs.dist_orb})
                </label>
                <input
                  type="range"
                  min="0.05"
                  max="0.95"
                  step="0.05"
                  value={predInputs.dist_orb}
                  onChange={(e) => setPredInputs({ ...predInputs, dist_orb: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dist to Enemy ({predInputs.dist_opp})
                </label>
                <input
                  type="range"
                  min="0.05"
                  max="0.95"
                  step="0.05"
                  value={predInputs.dist_opp}
                  onChange={(e) => setPredInputs({ ...predInputs, dist_opp: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Agent Strategy Profile
              </label>
              <select
                value={predInputs.strategy_profile}
                onChange={(e) => setPredInputs({ ...predInputs, strategy_profile: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="Adaptive">Adaptive</option>
                <option value="Aggressive">Aggressive</option>
                <option value="Defensive">Defensive</option>
                <option value="Strategic">Strategic</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={predicting}
              className="w-full px-4 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold"
            >
              {predicting ? "Running PyTorch Inference..." : "Run DQN + LSTM Prediction"}
            </button>
          </form>

          <div className="lg:col-span-7">
            {predResult ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-2">
                  <div className="text-xs font-bold uppercase text-blue-900">
                    DQN Policy Decision
                  </div>
                  <div className="text-lg font-extrabold text-slate-900">
                    {predResult.dqn.recommended_action}
                  </div>
                  <div className="space-y-1 pt-2 border-t border-blue-100">
                    {Object.entries(predResult.dqn.q_values).map(([act, qv]) => (
                      <div key={act} className="flex justify-between text-xs">
                        <span className="text-slate-600">{act}</span>
                        <span className="font-mono font-semibold text-slate-900">{qv}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-500">
                      LSTM Behaviour Prediction
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                      {predResult.lstm.confidence_band} Confidence
                    </span>
                  </div>
                  <div className="text-lg font-extrabold text-blue-900">
                    {predResult.lstm.predicted_action} ({predResult.lstm.confidence}%)
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    {Object.entries(predResult.lstm.probabilities).map(([act, pct]) => (
                      <div key={act} className="text-xs">
                        <div className="flex justify-between mb-0.5">
                          <span className="text-slate-600">{act}</span>
                          <span className="font-semibold text-slate-900">{pct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                Adjust the sliders on the left and click <strong>Run DQN + LSTM Prediction</strong> to
                inspect live Q-values and Softmax action probabilities.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 7-Step Simple Explanation */}
      <div className="space-y-4">
        <h2 className="text-xl font-extrabold text-slate-900">
          How the Deep Learning Pipeline Works (7-Step Guide)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {sevenSteps.map((step) => (
            <div key={step.num} className="arenax-card p-5 bg-white">
              <span className="inline-flex w-7 h-7 rounded-lg bg-blue-900 text-white text-xs font-bold items-center justify-center mb-3">
                {step.num}
              </span>
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">{step.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
