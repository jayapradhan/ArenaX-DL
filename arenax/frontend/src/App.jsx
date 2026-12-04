window.ArenaX = window.ArenaX || {};

function ArenaXApp() {
  const {
    api,
    Navbar,
    Footer,
    Toast,
    HomePage,
    DashboardPage,
    SimulationPage,
    DeepLearningPage,
    BehaviourPage,
    MatchHistoryPage,
    ModelPerformancePage,
    AboutPage,
  } = window.ArenaX;

  const [activePage, setActivePage] = React.useState("home");
  const [backendOnline, setBackendOnline] = React.useState(true);
  const [backendInput, setBackendInput] = React.useState(
    () => (window.localStorage && window.localStorage.getItem("arenax_api_url")) || ""
  );
  const [toast, setToast] = React.useState(null);

  const showToast = React.useCallback((message, type = "success") => {
    setToast({ message, type, id: Date.now() });
  }, []);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const checkHealth = React.useCallback(async () => {
    try {
      await api.health();
      setBackendOnline(true);
      return true;
    } catch (_err) {
      setBackendOnline(false);
      return false;
    }
  }, [api]);

  React.useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 12000);
    return () => clearInterval(interval);
  }, [checkHealth]);

  const handleConnectBackend = async (e) => {
    e.preventDefault();
    api.setBackendUrl(backendInput);
    const ok = await checkHealth();
    if (ok) {
      showToast("Connected to ArenaX backend!", "success");
    } else {
      showToast(`Could not reach ${api.getBaseUrl()}`, "error");
    }
  };

  const handleNavigate = (pageId) => {
    setActivePage(pageId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderPage = () => {
    switch (activePage) {
      case "home":
        return <HomePage onNavigate={handleNavigate} />;
      case "dashboard":
        return <DashboardPage onNavigate={handleNavigate} showToast={showToast} />;
      case "simulation":
        return <SimulationPage showToast={showToast} />;
      case "deep-learning":
        return <DeepLearningPage showToast={showToast} />;
      case "behaviour":
        return <BehaviourPage showToast={showToast} />;
      case "matches":
        return <MatchHistoryPage showToast={showToast} />;
      case "performance":
        return <ModelPerformancePage showToast={showToast} />;
      case "about":
        return <AboutPage onNavigate={handleNavigate} />;
      default:
        return <HomePage onNavigate={handleNavigate} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        backendOnline={backendOnline}
      />

      {!backendOnline && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-center text-xs font-semibold text-red-900">
          <form onSubmit={handleConnectBackend} className="max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-2">
            <span>
              Backend not reachable at <code className="px-1.5 py-0.5 rounded bg-white border border-red-200">{api.getBaseUrl()}</code>.
              Locally run <code className="px-1.5 py-0.5 rounded bg-white border border-red-200">python backend/app.py</code>, or paste your deployed Render/Railway URL:
            </span>
            <input
              type="url"
              value={backendInput}
              onChange={(e) => setBackendInput(e.target.value)}
              placeholder="https://arenax-backend.onrender.com"
              className="px-2.5 py-1 rounded border border-red-300 bg-white text-slate-900 font-normal w-64"
            />
            <button
              type="submit"
              className="px-3 py-1 rounded bg-blue-900 text-white hover:bg-blue-800 font-semibold"
            >
              Connect
            </button>
          </form>
        </div>
      )}

      <main className="flex-1 bg-white">{renderPage()}</main>

      <Footer onNavigate={handleNavigate} />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

const rootEl = document.getElementById("root");
ReactDOM.createRoot(rootEl).render(<ArenaXApp />);
