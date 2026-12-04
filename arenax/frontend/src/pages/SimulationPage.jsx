window.ArenaX = window.ArenaX || {};

window.ArenaX.SimulationPage = function SimulationPage({ showToast }) {
  const { api, Icons, TooltipInfo } = window.ArenaX;

  const [simState, setSimState] = React.useState(null);
  const [agentsPool, setAgentsPool] = React.useState([]);
  const [numAgents, setNumAgents] = React.useState(4);
  const [difficulty, setDifficulty] = React.useState("Medium");
  const [speed, setSpeed] = React.useState(1.0);
  const [maxTicks, setMaxTicks] = React.useState(120);
  const [loading, setLoading] = React.useState(true);
  const [busyAction, setBusyAction] = React.useState(false);

  // Add Agent Form
  const [newName, setNewName] = React.useState("");
  const [newColor, setNewColor] = React.useState("#1D4ED8");
  const [newStrategy, setNewStrategy] = React.useState("Adaptive");
  const [formError, setFormError] = React.useState("");

  const canvasRef = React.useRef(null);

  const loadPoolAndState = React.useCallback(async () => {
    try {
      const [agRes, stRes] = await Promise.all([api.getAgents(), api.getSimulationState()]);
      setAgentsPool(agRes.agents || []);
      setSimState(stRes);
      if (stRes.difficulty) setDifficulty(stRes.difficulty);
      if (stRes.speed) setSpeed(stRes.speed);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadPoolAndState();
  }, [loadPoolAndState]);

  // Poll live simulation state (or drive step-by-step on Vercel Serverless)
  const steppingRef = React.useRef(false);
  React.useEffect(() => {
    const isRunning = simState && simState.status === "running";
    const isServerless = simState && simState.serverless;
    const intervalMs = isRunning
      ? (isServerless ? Math.max(80, Math.round(220 / Math.max(speed, 0.25))) : 130)
      : 800;

    const timer = setInterval(async () => {
      if (steppingRef.current) return;
      steppingRef.current = true;
      try {
        if (isRunning && isServerless) {
          const res = await api.stepSimulation();
          setSimState(res.state);
        } else {
          const st = await api.getSimulationState();
          setSimState(st);
        }
      } catch (_err) {
        // Ignore transient poll errors
      } finally {
        steppingRef.current = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [simState && simState.status, simState && simState.serverless, speed]);

  // Render 2D Competitive Arena on HTML5 Canvas
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !simState) return;
    const ctx = canvas.getContext("2d");
    const W = simState.arena ? simState.arena.width : 600;
    const H = simState.arena ? simState.arena.height : 400;

    // Crisp pure white background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    // Subtle tactical grid
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Danger Hazards (Medium / Hard)
    (simState.hazards || []).forEach((h) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(239, 68, 68, 0.12)";
      ctx.fill();
      ctx.strokeStyle = "#EF4444";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.fillStyle = "#B91C1C";
      ctx.font = "bold 9px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("HAZARD", h.x, h.y + 3);
      ctx.restore();
    });

    // Obstacle Walls
    (simState.walls || []).forEach((w) => {
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#1E3A8A";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    });

    // Energy Orbs
    (simState.orbs || []).forEach((orb) => {
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = "#DBEAFE";
      ctx.fill();
      ctx.strokeStyle = "#2563EB";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(orb.x, orb.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#1D4ED8";
      ctx.fill();
    });

    // Agents + Trails
    (simState.agents || []).forEach((ag) => {
      // Motion trail
      if (ag.trail && ag.trail.length > 1) {
        for (let i = 1; i < ag.trail.length; i++) {
          const prev = ag.trail[i - 1];
          const curr = ag.trail[i];
          const alpha = (i / ag.trail.length) * 0.45;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = ag.color;
          ctx.lineWidth = 12 * (i / ag.trail.length);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(prev[0], prev[1]);
          ctx.lineTo(curr[0], curr[1]);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (!ag.alive) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = "#64748B";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ag.x - 10, ag.y - 10);
        ctx.lineTo(ag.x + 10, ag.y + 10);
        ctx.moveTo(ag.x + 10, ag.y - 10);
        ctx.lineTo(ag.x - 10, ag.y + 10);
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Attack pulse ring
      if (ag.attack_flash) {
        ctx.beginPath();
        ctx.arc(ag.x, ag.y, 32, 0, Math.PI * 2);
        ctx.strokeStyle = "#EF4444";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Shield ring
      if (ag.shield_active) {
        ctx.beginPath();
        ctx.arc(ag.x, ag.y, 22, 0, Math.PI * 2);
        ctx.strokeStyle = "#3B82F6";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Agent body
      ctx.beginPath();
      ctx.arc(ag.x, ag.y, 15, 0, Math.PI * 2);
      ctx.fillStyle = ag.color;
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Inner core
      ctx.beginPath();
      ctx.arc(ag.x, ag.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();

      // Health bar above agent
      const barW = 32;
      const barH = 4;
      const bx = ag.x - barW / 2;
      const by = ag.y - 24;
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = ag.health > 50 ? "#2563EB" : ag.health > 25 ? "#D97706" : "#DC2626";
      ctx.fillRect(bx, by, barW * (ag.health / 100), barH);

      // Unique ID label
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ag.agent_code, ag.x, by - 4);
    });
  }, [simState]);

  const handleStart = async () => {
    setBusyAction(true);
    try {
      const res = await api.startSimulation({
        num_agents: Number(numAgents),
        difficulty,
        speed: Number(speed),
        max_ticks: Number(maxTicks),
      });
      setSimState(res.state);
      showToast("Multi-agent simulation started.", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setBusyAction(false);
    }
  };

  const handlePause = async () => {
    try {
      const res = await api.pauseSimulation();
      setSimState(res.state);
      showToast("Simulation paused.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleResume = async () => {
    try {
      const res = await api.resumeSimulation();
      setSimState(res.state);
      showToast("Simulation resumed.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleReset = async () => {
    try {
      const res = await api.resetSimulation({
        num_agents: Number(numAgents),
        difficulty,
        speed: Number(speed),
        max_ticks: Number(maxTicks),
      });
      setSimState(res.state);
      showToast("Arena reset to starting positions.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleSpeedChange = async (newSpd) => {
    const val = Number(newSpd);
    setSpeed(val);
    try {
      await api.setSimulationSpeed(val);
    } catch (_err) {}
  };

  const handleStep = async () => {
    try {
      const res = await api.stepSimulation();
      setSimState(res.state);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleAddAgent = async (e) => {
    e.preventDefault();
    setFormError("");
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      setFormError("Please enter an agent name (at least 2 characters).");
      return;
    }
    try {
      const res = await api.createAgent({
        name: trimmed,
        color: newColor,
        strategy_profile: newStrategy,
      });
      setNewName("");
      await loadPoolAndState();
      showToast(res.message, "success");
    } catch (err) {
      setFormError(err.message);
      showToast(err.message, "error");
    }
  };

  const handleDeleteAgent = async (id, code) => {
    try {
      await api.deleteAgent(id);
      await loadPoolAndState();
      showToast(`Agent ${code} removed.`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center bg-white">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-900 rounded-full animate-spin mx-auto" />
        <p className="mt-3 text-sm text-slate-600">Initializing 2D Competitive Arena...</p>
      </div>
    );
  }

  const status = simState ? simState.status : "idle";
  const arenaAgents = simState ? simState.agents || [] : [];
  const sortedScoreboard = [...arenaAgents].sort((a, b) => b.score - a.score);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 bg-white">
      {/* Page Title & Instructions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Multi-Agent Competitive Game Simulation
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Watch autonomous DQN agents compete in a 2D arena while the LSTM predicts each action live.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
              status === "running"
                ? "bg-blue-900 text-white border-blue-900"
                : status === "completed"
                ? "bg-blue-50 text-blue-900 border-blue-300"
                : "bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            Status: {status}
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700">
            Tick {simState ? simState.tick : 0} / {simState ? simState.max_ticks : maxTicks}
          </span>
        </div>
      </div>

      {/* Beginner Instructions Strip */}
      <div className="arenax-card-blue p-4 bg-white flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs text-slate-700">
        <div>
          <span className="font-bold text-blue-900">How to run a simulation: </span>
          1) Choose number of agents, difficulty &amp; speed below. 2) Click{" "}
          <strong>Start Simulation</strong> to watch AI agents navigate walls, collect blue energy
          orbs (+15 pts), attack opponents, and raise shields. 3) Completed matches are saved
          automatically to SQLite!
        </div>
        <div className="flex items-center gap-3 shrink-0 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-blue-600 inline-block" /> Energy Orb
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 bg-slate-900 inline-block" /> Obstacle
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-full border-2 border-red-500 inline-block" /> Attack
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-full border-2 border-dashed border-blue-500 inline-block" /> Shield
          </span>
        </div>
      </div>

      {/* Winner Banner */}
      {status === "completed" && simState && simState.winner && (
        <div className="arenax-card p-4 border-blue-400 bg-blue-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-900 text-white flex items-center justify-center">
              <Icons.Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-blue-800">
                Match Completed &amp; Saved to Database
              </div>
              <div className="text-base font-extrabold text-slate-900">
                Winner: {simState.winner.agent_code} ({simState.winner.name}) &mdash;{" "}
                {simState.winner.score} pts (Reward: {simState.winner.reward})
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleStart}
            className="px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold"
          >
            Play Another Match
          </button>
        </div>
      )}

      {/* Control Bar */}
      <div className="arenax-card p-4 bg-white grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Number of Agents
            <TooltipInfo text="Select how many AI agents compete simultaneously (2 to 8)." />
          </label>
          <select
            value={numAgents}
            onChange={(e) => setNumAgents(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
          >
            {[2, 3, 4, 5, 6, 7, 8]
              .filter((n) => n <= Math.max(2, agentsPool.length))
              .map((n) => (
                <option key={n} value={n}>
                  {n} Agents
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Game Difficulty
            <TooltipInfo text="Easy adds extra orbs; Hard lowers exploration noise and adds hazard tiles." />
          </label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Simulation Speed ({speed}x)
          </label>
          <select
            value={speed}
            onChange={(e) => handleSpeedChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
          >
            <option value={0.5}>0.5x (Slow Motion)</option>
            <option value={1.0}>1.0x (Normal)</option>
            <option value={2.0}>2.0x (Fast)</option>
            <option value={4.0}>4.0x (Turbo)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Match Length (Ticks)
          </label>
          <select
            value={maxTicks}
            onChange={(e) => setMaxTicks(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
          >
            <option value={60}>60 Ticks (Quick)</option>
            <option value={120}>120 Ticks (Standard)</option>
            <option value={200}>200 Ticks (Extended)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busyAction}
            onClick={handleStart}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Icons.Play className="w-3.5 h-3.5" />
            <span>Start</span>
          </button>

          {status === "running" ? (
            <button
              type="button"
              onClick={handlePause}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-blue-300 hover:bg-blue-50 text-blue-900 text-xs font-semibold"
            >
              <Icons.Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={status !== "paused"}
              onClick={handleResume}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-blue-300 hover:bg-blue-50 text-blue-900 text-xs font-semibold disabled:opacity-40"
            >
              <Icons.Play className="w-3.5 h-3.5" />
              <span>Resume</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
          >
            <Icons.Reset className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          {status !== "running" && status !== "completed" && (
            <button
              type="button"
              onClick={handleStep}
              title="Advance 1 tick manually"
              className="inline-flex items-center justify-center px-2.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold hover:bg-blue-100"
            >
              +1 Tick
            </button>
          )}
        </div>
      </div>

      {/* Main Arena + Live Scoreboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 2D HTML5 Canvas */}
        <div className="lg:col-span-8 space-y-4">
          <div className="arenax-canvas-wrap p-2 bg-white">
            <canvas
              ref={canvasRef}
              width={600}
              height={400}
              className="w-full h-auto block bg-white rounded"
            />
          </div>

          {/* Live Combat & Event Feed */}
          <div className="arenax-card p-4 bg-white">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Live Arena Event Log
            </h3>
            <div className="space-y-1 max-h-32 overflow-y-auto text-xs text-slate-700">
              {simState && simState.events && simState.events.length > 0 ? (
                [...simState.events].reverse().map((ev, idx) => (
                  <div key={idx} className="py-1 border-b border-slate-100 last:border-0">
                    {ev}
                  </div>
                ))
              ) : (
                <div className="text-slate-400">Waiting for simulation events...</div>
              )}
            </div>
          </div>
        </div>

        {/* Live Positions, Scores & Predictions */}
        <div className="lg:col-span-4 space-y-4">
          <div className="arenax-card p-4 bg-white">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Live Agent Standings &amp; Positions
            </h3>
            <div className="space-y-3">
              {sortedScoreboard.map((ag) => (
                <div
                  key={ag.agent_code}
                  className="p-3 rounded-lg border border-slate-200 bg-white space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: ag.color }}
                      />
                      <span className="font-bold text-xs text-slate-900">
                        {ag.agent_code} &bull; {ag.name}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-blue-900">
                      {ag.score} pts
                    </span>
                  </div>

                  {/* Health Bar */}
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${Math.max(0, ag.health)}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span>
                      Pos: ({ag.x}, {ag.y})
                    </span>
                    <span>HP: {ag.health}%</span>
                    <span>Rew: {ag.reward}</span>
                  </div>

                  <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-100">
                    <span>
                      Action: <strong className="text-slate-900">{ag.last_action}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-semibold">
                      LSTM: {ag.predicted_action} ({ag.prediction_confidence}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Agent Roster Management (Add / Remove Agents) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 arenax-card p-5 bg-white">
          <h3 className="text-base font-bold text-slate-900 mb-1">Add New AI Agent</h3>
          <p className="text-xs text-slate-500 mb-4">
            Register a new autonomous agent in SQLite to include it in simulations.
          </p>

          <form onSubmit={handleAddAgent} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Agent Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. TitanRanger"
                maxLength={32}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Strategy Profile
                </label>
                <select
                  value={newStrategy}
                  onChange={(e) => setNewStrategy(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="Adaptive">Adaptive</option>
                  <option value="Aggressive">Aggressive</option>
                  <option value="Defensive">Defensive</option>
                  <option value="Strategic">Strategic</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Arena Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="h-9 w-12 rounded border border-slate-300 bg-white cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-600">{newColor}</span>
                </div>
              </div>
            </div>

            {formError && <p className="text-xs font-semibold text-red-600">{formError}</p>}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold"
            >
              <Icons.Plus className="w-4 h-4" />
              <span>Add Agent to Arena Pool</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 arenax-card p-5 bg-white">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Registered Agent Roster ({agentsPool.length})
              </h3>
              <p className="text-xs text-slate-500">
                Manage agents stored in SQLite (minimum 2 agents required).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
            {agentsPool.map((ag) => (
              <div
                key={ag.id}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-4 h-4 rounded-full shrink-0"
                    style={{ backgroundColor: ag.color }}
                  />
                  <div className="truncate">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {ag.agent_code} &bull; {ag.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {ag.strategy_profile} &bull; {ag.wins}W/{ag.losses}L
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAgent(ag.id, ag.agent_code)}
                  title={`Remove ${ag.agent_code}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Icons.Trash className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
