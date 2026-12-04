window.ArenaX = window.ArenaX || {};

window.ArenaX.Navbar = function Navbar({ activePage, onNavigate, backendOnline }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { Icons } = window.ArenaX;

  const navItems = [
    { id: "home", label: "Home", icon: <Icons.Home /> },
    { id: "dashboard", label: "Dashboard", icon: <Icons.Dashboard /> },
    { id: "simulation", label: "Simulation", icon: <Icons.Gamepad /> },
    { id: "deep-learning", label: "Deep Learning", icon: <Icons.Brain /> },
    { id: "behaviour", label: "Behaviour", icon: <Icons.Activity /> },
    { id: "matches", label: "Match History", icon: <Icons.History /> },
    { id: "performance", label: "Model Metrics", icon: <Icons.Chart /> },
    { id: "about", label: "About Project", icon: <Icons.Info /> },
  ];

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <button
            type="button"
            onClick={() => handleSelect("home")}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <Icons.Logo className="w-9 h-9" />
            <div>
              <div className="text-lg font-extrabold tracking-tight text-blue-950 leading-none">
                Arena<span className="text-blue-600">X</span>
              </div>
              <div className="text-[10px] font-medium text-slate-500 tracking-wide">
                Multi-Agent AI Research
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-blue-900 text-white"
                      : "text-slate-600 hover:bg-blue-50 hover:text-blue-900"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Status Pill + Mobile Toggle */}
          <div className="flex items-center gap-3">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                backendOnline
                  ? "bg-blue-50 text-blue-800 border-blue-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  backendOnline ? "bg-blue-600" : "bg-red-500"
                }`}
              />
              {backendOnline ? "API Connected" : "API Offline"}
            </span>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-blue-50 border border-slate-200"
            >
              {mobileOpen ? <Icons.Close /> : <Icons.Menu />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileOpen && (
          <div className="lg:hidden pb-4 pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 bg-white">
            {navItems.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold ${
                    isActive
                      ? "bg-blue-900 text-white"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-blue-50"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
};
