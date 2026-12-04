window.ArenaX = window.ArenaX || {};

window.ArenaX.HomePage = function HomePage({ onNavigate }) {
  const { Icons } = window.ArenaX;

  const features = [
    {
      title: "Live 2D Competitive Arena",
      desc: "Watch multiple AI agents compete simultaneously on an HTML5 Canvas arena with obstacles, energy orbs, attacks, and defensive shielding.",
      icon: <Icons.Gamepad className="w-5 h-5" />,
      target: "simulation",
    },
    {
      title: "DQN + LSTM Deep Learning",
      desc: "Combines a PyTorch Deep Q-Network (DQN) for decision-making with an LSTM network that predicts next actions and confidence scores.",
      icon: <Icons.Brain className="w-5 h-5" />,
      target: "deep-learning",
    },
    {
      title: "Behaviour Classification",
      desc: "Automatically classifies agents into Aggressive, Defensive, Strategic, or Adaptive profiles using real match telemetry.",
      icon: <Icons.Activity className="w-5 h-5" />,
      target: "behaviour",
    },
    {
      title: "Real-Time Analytics & CSV",
      desc: "Inspect interactive performance charts, persistent SQLite match history, model convergence metrics, and one-click CSV exports.",
      icon: <Icons.Chart className="w-5 h-5" />,
      target: "dashboard",
    },
  ];

  const steps = [
    {
      num: "01",
      title: "Observe Game State",
      text: "Each agent reads its position, health, nearest energy orb, opponent distance, and threat level as an 11-feature state vector.",
    },
    {
      num: "02",
      title: "Predict & Select Action",
      text: "The DQN evaluates Q-values for 6 actions with obstacle masking, while the LSTM predicts opponent & agent behaviour confidence.",
    },
    {
      num: "03",
      title: "Compute Rewards & Train",
      text: "Agents earn rewards for capturing orbs, landing strikes, or blocking attacks. Transitions train the neural networks via Experience Replay.",
    },
    {
      num: "04",
      title: "Analyze & Persist",
      text: "Match scores, behaviour indices, and model metrics are stored in SQLite and visualized in real-time charts.",
    },
  ];

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="border-b border-slate-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold">
                <Icons.Logo className="w-4 h-4" />
                <span>B.Tech Final-Year AI &amp; Deep Learning Research Platform</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Arena<span className="text-blue-600">X</span>: Deep Learning-Based{" "}
                <span className="text-blue-900">Multi-Agent Behaviour Modeling</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                An interactive competitive game simulation and analytics platform that trains,
                predicts, and analyzes how autonomous AI agents strategize, adapt, and compete
                against one another in real time.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate("simulation")}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-semibold text-sm shadow-sm transition-colors"
                >
                  <Icons.Play className="w-4 h-4" />
                  <span>Start Simulation</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("dashboard")}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-blue-50 text-blue-900 border border-blue-300 font-semibold text-sm transition-colors"
                >
                  <Icons.Dashboard className="w-4 h-4" />
                  <span>View Dashboard</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 max-w-lg">
                <div>
                  <div className="text-xl font-extrabold text-blue-900">DQN + LSTM</div>
                  <div className="text-xs text-slate-500">PyTorch Hybrid Core</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-blue-900">6 Actions</div>
                  <div className="text-xs text-slate-500">Masked Tactical Control</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-blue-900">SQLite</div>
                  <div className="text-xs text-slate-500">Persistent Telemetry</div>
                </div>
              </div>
            </div>

            {/* Competitive Gaming Simulation Illustration */}
            <div className="lg:col-span-5">
              <div className="arenax-card-blue p-5 bg-white">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-900">
                    Competitive Arena Preview
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    2D Grid + Continuous AI
                  </span>
                </div>

                <svg viewBox="0 0 400 270" className="w-full h-auto rounded-lg border border-slate-200 bg-white">
                  {/* Grid lines */}
                  <g stroke="#E2E8F0" strokeWidth="1">
                    {[40, 80, 120, 160, 200, 240, 280, 320, 360].map((x) => (
                      <line key={`vx-${x}`} x1={x} y1="0" x2={x} y2="270" />
                    ))}
                    {[45, 90, 135, 180, 225].map((y) => (
                      <line key={`hy-${y}`} x1="0" y1={y} x2="400" y2={y} />
                    ))}
                  </g>

                  {/* Tactical Obstacle Blocks */}
                  <rect x="80" y="90" width="80" height="32" rx="4" fill="#0F172A" />
                  <rect x="240" y="90" width="80" height="32" rx="4" fill="#0F172A" />
                  <rect x="180" y="160" width="40" height="70" rx="4" fill="#0F172A" />

                  {/* Energy Orbs */}
                  <circle cx="200" cy="60" r="9" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2" />
                  <circle cx="200" cy="60" r="4" fill="#2563EB" />
                  <circle cx="330" cy="195" r="9" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2" />
                  <circle cx="330" cy="195" r="4" fill="#2563EB" />

                  {/* Motion Trails */}
                  <path d="M70 50 L110 50 L150 50" stroke="#93C5FD" strokeWidth="10" strokeLinecap="round" opacity="0.55" />
                  <path d="M85 225 L85 180 L130 180" stroke="#6EE7B7" strokeWidth="10" strokeLinecap="round" opacity="0.55" />
                  <path d="M320 230 L320 185 L320 145" stroke="#FCA5A5" strokeWidth="10" strokeLinecap="round" opacity="0.55" />

                  {/* Agent A001 (Navy) */}
                  <circle cx="150" cy="50" r="15" fill="#1E3A8A" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="150" cy="50" r="5" fill="#FFFFFF" />
                  <text x="150" y="28" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1E3A8A">A001 (92% Attack)</text>

                  {/* Agent A002 (Emerald) */}
                  <circle cx="130" cy="180" r="15" fill="#059669" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="130" cy="180" r="20" fill="none" stroke="#3B82F6" strokeWidth="2" strokeDasharray="4 3" />
                  <circle cx="130" cy="180" r="5" fill="#FFFFFF" />
                  <text x="115" y="213" textAnchor="middle" fontSize="10" fontWeight="700" fill="#059669">A002 (Shield)</text>

                  {/* Agent A003 (Crimson) */}
                  <circle cx="320" cy="145" r="15" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="320" cy="145" r="5" fill="#FFFFFF" />
                  <text x="320" y="124" textAnchor="middle" fontSize="10" fontWeight="700" fill="#DC2626">A003 (Pursuit)</text>
                </svg>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                  <span>Real-time DQN policy + LSTM confidence overlay</span>
                  <button
                    type="button"
                    onClick={() => onNavigate("simulation")}
                    className="font-semibold text-blue-700 hover:text-blue-900"
                  >
                    Open Live Arena &rarr;
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Beginner-Friendly Educational Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="arenax-card p-6 bg-white">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-900 border border-blue-100 flex items-center justify-center mb-4">
              <Icons.Users className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-2">
              What is Multi-Agent Behaviour Modeling?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              In competitive games, multiple intelligent players (agents) make decisions at the
              same time. Each agent&apos;s best move depends on what opponents are doing. Behaviour
              modeling studies their actions, rewards, and movement patterns to understand and
              predict their strategies.
            </p>
          </div>

          <div className="arenax-card p-6 bg-white">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-900 border border-blue-100 flex items-center justify-center mb-4">
              <Icons.Brain className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-2">
              What is Deep Learning?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Deep Learning uses multi-layered neural networks to automatically learn patterns from
              data instead of relying on fixed manual rules. ArenaX uses a{" "}
              <strong className="text-slate-900">Deep Q-Network (DQN)</strong> to learn winning
              actions and an <strong className="text-slate-900">LSTM network</strong> to predict
              action sequences.
            </p>
          </div>

          <div className="arenax-card p-6 bg-white">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-900 border border-blue-100 flex items-center justify-center mb-4">
              <Icons.Trophy className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-2">
              Why is This Project Useful?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Traditional rule-based bots quickly become predictable. Modeling dynamic multi-agent
              behaviour enables smarter game AI, automated strategy discovery, robotics
              coordination, cybersecurity defense simulations, and transparent AI benchmarking.
            </p>
          </div>
        </div>
      </section>

      {/* Main Features */}
      <section className="border-t border-slate-100 bg-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl font-extrabold text-slate-900">Main Platform Features</h2>
            <p className="mt-2 text-sm text-slate-600">
              Every module is connected to the Python Flask backend, PyTorch neural networks, and
              SQLite database.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f) => (
              <div key={f.title} className="arenax-card p-5 bg-white flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-blue-900 text-white flex items-center justify-center mb-4">
                    {f.icon}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">{f.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{f.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(f.target)}
                  className="mt-4 text-xs font-semibold text-blue-700 hover:text-blue-900 text-left"
                >
                  Explore Module &rarr;
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How the System Works */}
      <section className="border-t border-slate-100 bg-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl font-extrabold text-slate-900">How the System Works</h2>
            <p className="mt-2 text-sm text-slate-600">
              A beginner-friendly walkthrough of the ArenaX feedback loop from game state to
              learned behaviour.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((s) => (
              <div key={s.num} className="arenax-card-blue p-5 bg-white">
                <div className="text-xs font-extrabold text-blue-600 tracking-widest mb-2">
                  STEP {s.num}
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">{s.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
