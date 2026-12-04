window.ArenaX = window.ArenaX || {};

window.ArenaX.MatchHistoryPage = function MatchHistoryPage({ showToast }) {
  const { api, Icons } = window.ArenaX;

  const [matches, setMatches] = React.useState([]);
  const [search, setSearch] = React.useState("");
  const [difficulty, setDifficulty] = React.useState("All");
  const [sourceFilter, setSourceFilter] = React.useState("all");
  const [loading, setLoading] = React.useState(true);
  const [detailModal, setDetailModal] = React.useState(null);

  const loadMatches = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getMatches({ search, difficulty, source: sourceFilter });
      setMatches(res.matches || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [search, difficulty, sourceFilter]);

  React.useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const handleViewDetails = async (id) => {
    try {
      const res = await api.getMatchDetail(id);
      setDetailModal(res);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id, code) => {
    try {
      await api.deleteMatch(id);
      if (detailModal && detailModal.match.id === id) {
        setDetailModal(null);
      }
      await loadMatches();
      showToast(`Match ${code} deleted from SQLite.`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleExportCsv = () => {
    window.open(api.getExportCsvUrl(), "_blank");
    showToast("Downloading match history CSV...", "success");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 bg-white">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Match History &amp; SQLite Archive
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse, search, inspect, delete, and export persistent competitive match records.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold self-start"
        >
          <Icons.Download className="w-4 h-4" />
          <span>Export Match Results (CSV)</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="arenax-card p-4 bg-white grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Search Matches
          </label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Match ID, Winner name, Agent ID..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Difficulty Filter
          </label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="All">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Record Type
          </label>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="all">All Records</option>
            <option value="real">Live Simulations Only</option>
            <option value="demo">Baseline Demo Only</option>
          </select>
        </div>
      </div>

      {/* Match Table */}
      <div className="arenax-card p-5 bg-white">
        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Loading match records from SQLite...
          </div>
        ) : matches.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No match records match your filters. Run a simulation to generate new match records!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-3">Match ID</th>
                  <th className="py-3 px-3">Date &amp; Time</th>
                  <th className="py-3 px-3">Agents</th>
                  <th className="py-3 px-3">Difficulty</th>
                  <th className="py-3 px-3">Winner</th>
                  <th className="py-3 px-3">Duration</th>
                  <th className="py-3 px-3">Avg Score / Pred Acc</th>
                  <th className="py-3 px-3">Source</th>
                  <th className="py-3 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {matches.map((m) => (
                  <tr key={m.id} className="hover:bg-blue-50/40">
                    <td className="py-3 pr-3 font-bold text-blue-950">{m.match_code}</td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{m.played_at}</td>
                    <td className="py-3 px-3 text-slate-800">{m.num_agents}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                        {m.difficulty}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-blue-900">
                      {m.winner_agent_code} ({m.winner_name})
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {m.duration_seconds}s ({m.total_ticks} ticks)
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {m.stats.avg_score} pts &bull; {m.stats.prediction_accuracy}%
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          m.is_demo
                            ? "bg-slate-50 text-slate-600 border-slate-200"
                            : "bg-blue-50 text-blue-800 border-blue-200"
                        }`}
                      >
                        {m.is_demo ? "Baseline Demo" : "Live Match"}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => handleViewDetails(m.id)}
                        className="px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-semibold"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(m.id, m.match_code)}
                        className="px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:border-red-300 hover:text-red-600 text-slate-600 text-xs font-semibold"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Match Details Modal */}
      {detailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Match Details: {detailModal.match.match_code}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Played {detailModal.match.played_at} &bull; Difficulty: {detailModal.match.difficulty} &bull;{" "}
                  Winner: {detailModal.match.winner_agent_code} ({detailModal.match.winner_name})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                <Icons.Close />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <span className="text-slate-500 block">Duration</span>
                <strong className="text-slate-900">{detailModal.match.duration_seconds}s</strong>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <span className="text-slate-500 block">Total Ticks</span>
                <strong className="text-slate-900">{detailModal.match.total_ticks}</strong>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <span className="text-slate-500 block">Avg Reward</span>
                <strong className="text-blue-900">{detailModal.match.stats.avg_reward}</strong>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <span className="text-slate-500 block">LSTM Pred Acc</span>
                <strong className="text-blue-900">{detailModal.match.stats.prediction_accuracy}%</strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Agent</th>
                    <th className="py-2 px-2">Score</th>
                    <th className="py-2 px-2">Reward</th>
                    <th className="py-2 px-2">Attacks (Hit/Try)</th>
                    <th className="py-2 px-2">Defends</th>
                    <th className="py-2 px-2">Orbs</th>
                    <th className="py-2 pl-2">LSTM Acc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detailModal.agent_breakdown || []).map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 pr-3 font-bold text-slate-900">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full mr-2"
                          style={{ backgroundColor: row.color }}
                        />
                        {row.agent_code} ({row.name})
                        {row.is_winner === 1 && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-blue-900 text-white text-[10px]">
                            WINNER
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 font-semibold">{row.score}</td>
                      <td className="py-2.5 px-2">{row.reward}</td>
                      <td className="py-2.5 px-2">
                        {row.attacks_landed} / {row.attacks_attempted}
                      </td>
                      <td className="py-2.5 px-2">{row.defends}</td>
                      <td className="py-2.5 px-2">{row.orbs_collected}</td>
                      <td className="py-2.5 pl-2 font-semibold text-blue-800">
                        {row.prediction_accuracy}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
