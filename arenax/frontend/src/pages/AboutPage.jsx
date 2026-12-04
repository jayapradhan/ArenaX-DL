window.ArenaX = window.ArenaX || {};

window.ArenaX.AboutPage = function AboutPage({ onNavigate }) {
  const { Icons } = window.ArenaX;

  const techStack = [
    { layer: "Frontend UI", items: "React.js 18, HTML5 Canvas, CSS3, JavaScript, Tailwind CSS" },
    { layer: "Visualization", items: "Chart.js 4 (Interactive Bar, Line, and Doughnut Analytics)" },
    { layer: "Backend API", items: "Python 3.13, Flask REST API with JSON & CSV Export" },
    { layer: "Deep Learning & ML", items: "NumPy Neural Engine (DQN + LSTM), Adam, Softmax, Confusion Metrics" },
    { layer: "Database", items: "SQLite (Persistent 6-Table Relational Schema)" },
  ];

  const objectives = [
    "Collect and preprocess competitive gameplay data containing game states, agent actions, rewards, and interaction histories.",
    "Develop a deep learning-based framework combining Deep Q-Networks (DQN) and LSTM sequential prediction for competing agents.",
    "Analyse multi-agent interactions and classify behavioural patterns (Aggressive, Defensive, Strategic, Adaptive).",
    "Predict agent actions with calibrated confidence scores based on observed game states and previous opponent actions.",
    "Evaluate model performance using Accuracy, Precision, Recall, F1-Score, Training/Validation Loss, Reward, and Win Rate.",
  ];

  const futureEnhancements = [
    "Multi-Agent Reinforcement Learning algorithms such as MADDPG and QMIX for centralized training with decentralized execution.",
    "Transformer-based attention mechanisms for modeling longer competitive gameplay horizons.",
    "Cross-game generalization benchmarks to test learned behavioural policies across varied arena layouts.",
    "Explainable AI attribution highlighting which opponent actions and state features influenced each prediction.",
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 bg-white">
      {/* Header */}
      <div className="arenax-card-blue p-6 sm:p-8 bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-900 border border-blue-200 text-xs font-bold">
              B.Tech Final-Year Project Documentation
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              About ArenaX
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
              <strong>ArenaX: Deep Learning-Based Multi-Agent Behaviour Modeling in Competitive Game Environments</strong>{" "}
              is an academic research and interactive simulation platform developed for{" "}
              <strong>CSA4702 &ndash; Deep Learning</strong>, Department of Quantum Intelligence,
              SIMATS Engineering.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("simulation")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold shrink-0 self-start"
          >
            <Icons.Play className="w-4 h-4" />
            <span>Launch Arena Demo</span>
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-700">
          <div>
            <span className="text-slate-500 block">Presented By</span>
            <strong>Gautham.B (192421318) &amp; Ashwin Antony Raj (192471014)</strong>
          </div>
          <div>
            <span className="text-slate-500 block">Guided By</span>
            <strong>Dr. Vincent Gnanaraj T, Associate Professor</strong>
          </div>
          <div>
            <span className="text-slate-500 block">Institution</span>
            <strong>Department of Quantum Intelligence, SIMATS Engineering</strong>
          </div>
        </div>
      </div>

      {/* Overview & Problem Statement */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="arenax-card p-6 bg-white space-y-2">
          <h2 className="text-lg font-bold text-slate-900">Project Overview</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Competitive game environments involve multiple autonomous agents interacting, competing
            for shared resources, and adapting their strategies dynamically. ArenaX provides a live
            2D competitive arena paired with neural networks (DQN + LSTM) to simulate, train, predict,
            and explain multi-agent behaviour in a visual, beginner-friendly dashboard.
          </p>
        </div>

        <div className="arenax-card p-6 bg-white space-y-2">
          <h2 className="text-lg font-bold text-slate-900">Problem Statement</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            In multi-agent environments, one agent&apos;s actions continuously change the optimal
            strategy for every other agent. Conventional rule-based or single-agent models struggle
            to capture long-term sequential action patterns, changing opponent tactics, and
            multi-agent interaction dynamics.
          </p>
        </div>
      </div>

      {/* Existing vs Proposed System */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="arenax-card p-6 bg-white space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Existing System Limitations</h2>
          <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
            <li>Often focuses on isolated single-agent policies without opponent action context.</li>
            <li>Standard Q-learning lacks sequential memory of historical action trajectories.</li>
            <li>Produces raw Q-values without calibrated Softmax confidence probabilities.</li>
            <li>Typically lacks an interactive visual arena, persistent SQLite logs, and live analytics.</li>
          </ul>
        </div>

        <div className="arenax-card-blue p-6 bg-white space-y-3">
          <h2 className="text-lg font-bold text-blue-950">Proposed ArenaX System</h2>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            <li>Combines a Deep Q-Network (DQN) with action masking and Experience Replay.</li>
            <li>Integrates an LSTM Behaviour Predictor using agent + opponent action sequences.</li>
            <li>Displays calibrated confidence bands (High / Moderate / Low) alongside actual moves.</li>
            <li>Provides real-time 2D Canvas simulation, behaviour classification, and SQLite + CSV reporting.</li>
          </ul>
        </div>
      </div>

      {/* Objectives & Methodology */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="arenax-card p-6 bg-white space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Project Objectives</h2>
          <ol className="space-y-2 text-sm text-slate-600 list-decimal pl-5">
            {objectives.map((obj, idx) => (
              <li key={idx}>{obj}</li>
            ))}
          </ol>
        </div>

        <div className="arenax-card p-6 bg-white space-y-3">
          <h2 className="text-lg font-bold text-slate-900">System Methodology</h2>
          <div className="space-y-2.5 text-sm text-slate-600">
            <p>
              <strong className="text-blue-900">1. Data Collection:</strong> Capture live game states,
              agent positions, health, orb coordinates, and opponent actions from the 2D arena.
            </p>
            <p>
              <strong className="text-blue-900">2. Preprocessing:</strong> Normalize state features
              to [0, 1] / [-1, 1] and construct 5-step temporal sequences with one-hot action encodings.
            </p>
            <p>
              <strong className="text-blue-900">3. Deep Learning Engine:</strong> Train DQN with
              Experience Replay &amp; Target Network updates, and train LSTM using Cross-Entropy Loss.
            </p>
            <p>
              <strong className="text-blue-900">4. Evaluation &amp; Visualization:</strong> Measure
              Accuracy, Precision, Recall, F1-Score, Loss, and Behavioural Indices in real time.
            </p>
          </div>
        </div>
      </div>

      {/* Technologies Used */}
      <div className="arenax-card p-6 bg-white">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Technologies Used</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {techStack.map((t) => (
            <div key={t.layer} className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-800 mb-1">
                {t.layer}
              </div>
              <div className="text-xs text-slate-700 leading-relaxed">{t.items}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Expected Outcomes & Future Enhancements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="arenax-card p-6 bg-white space-y-2">
          <h2 className="text-lg font-bold text-slate-900">Expected Outcomes</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Demonstrates clear behavioural pattern discovery across competing AI agents, measurable
            convergence of DQN rewards and LSTM action prediction accuracy over training episodes,
            and complete end-to-end reproducibility through persistent SQLite match logs and CSV
            exports.
          </p>
        </div>

        <div className="arenax-card p-6 bg-white space-y-2">
          <h2 className="text-lg font-bold text-slate-900">Future Enhancements</h2>
          <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-5">
            {futureEnhancements.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
