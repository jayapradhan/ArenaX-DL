window.ArenaX = window.ArenaX || {};

window.ArenaX.Footer = function Footer({ onNavigate }) {
  const { Icons } = window.ArenaX;

  return (
    <footer className="bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          <div>
            <div className="flex items-center gap-2">
              <Icons.Logo className="w-7 h-7" />
              <span className="text-base font-extrabold text-blue-950">
                Arena<span className="text-blue-600">X</span>
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed max-w-sm">
              Deep Learning-Based Multi-Agent Behaviour Modeling in Competitive Game Environments.
              Built with React, Flask, PyTorch (DQN &amp; LSTM), Scikit-learn, Chart.js, and SQLite.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2">
              Platform Modules
            </h4>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <button type="button" onClick={() => onNavigate("simulation")} className="text-left text-slate-600 hover:text-blue-700">
                Live 2D Arena
              </button>
              <button type="button" onClick={() => onNavigate("dashboard")} className="text-left text-slate-600 hover:text-blue-700">
                Analytics Dashboard
              </button>
              <button type="button" onClick={() => onNavigate("deep-learning")} className="text-left text-slate-600 hover:text-blue-700">
                DQN &amp; LSTM Models
              </button>
              <button type="button" onClick={() => onNavigate("behaviour")} className="text-left text-slate-600 hover:text-blue-700">
                Behaviour Analysis
              </button>
              <button type="button" onClick={() => onNavigate("matches")} className="text-left text-slate-600 hover:text-blue-700">
                Match History &amp; CSV
              </button>
              <button type="button" onClick={() => onNavigate("performance")} className="text-left text-slate-600 hover:text-blue-700">
                Model Performance
              </button>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2">
              Academic Project Info
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              B.Tech Final-Year Demonstration &bull; CSA4702 Deep Learning<br />
              Department of Quantum Intelligence, SIMATS Engineering<br />
              Presented by Gautham.B &amp; Ashwin Antony Raj &bull; Guided by Dr. Vincent Gnanaraj T
            </p>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500 gap-2">
          <span>&copy; 2026 ArenaX Research Platform. All Rights Reserved.</span>
          <span>Pure White &amp; Navy Research UI &bull; Real-Time PyTorch Inference</span>
        </div>
      </div>
    </footer>
  );
};
