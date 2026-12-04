/**
 * ArenaX Frontend API Service Layer
 * Automatically connects to http://127.0.0.1:5000 locally, or to your deployed
 * Render / Railway backend URL via src/config.js or browser localStorage.
 */

window.ArenaX = window.ArenaX || {};

(function () {
  function resolveBaseUrl() {
    const saved = window.localStorage ? window.localStorage.getItem("arenax_api_url") : "";
    const configured = (window.ARENAX_API_URL || saved || "").trim().replace(/\/+$/, "");
    if (configured) {
      return configured.endsWith("/api") ? configured : `${configured}/api`;
    }
    const host = window.location.hostname;
    if (!host || host === "127.0.0.1" || host === "localhost") {
      return "http://127.0.0.1:5000/api";
    }
    // On Vercel (or any single-origin deployment), use same-origin /api
    return "/api";
  }

  async function request(path, options = {}) {
    const baseUrl = resolveBaseUrl();
    const url = `${baseUrl}${path}`;
    const config = {
      headers: { "Content-Type": "application/json" },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }
        return response;
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Server error (${response.status})`);
      }
      return data;
    } catch (err) {
      if (err.name === "TypeError" && err.message.includes("fetch")) {
        throw new Error(`Cannot connect to ArenaX Backend at ${baseUrl}.`);
      }
      throw err;
    }
  }

  window.ArenaX.api = {
    getBaseUrl: resolveBaseUrl,
    setBackendUrl: (url) => {
      const clean = (url || "").trim().replace(/\/+$/, "");
      if (window.localStorage) {
        if (clean) window.localStorage.setItem("arenax_api_url", clean);
        else window.localStorage.removeItem("arenax_api_url");
      }
    },
    health: () => request("/health"),
    getDashboard: () => request("/dashboard"),
    getAgents: () => request("/agents"),
    createAgent: (payload) =>
      request("/agents", { method: "POST", body: JSON.stringify(payload) }),
    deleteAgent: (id) => request(`/agents/${id}`, { method: "DELETE" }),

    getSimulationState: () => request("/simulation/state"),
    startSimulation: (payload) =>
      request("/simulation/start", { method: "POST", body: JSON.stringify(payload) }),
    pauseSimulation: () => request("/simulation/pause", { method: "POST" }),
    resumeSimulation: () => request("/simulation/resume", { method: "POST" }),
    resetSimulation: (payload = {}) =>
      request("/simulation/reset", { method: "POST", body: JSON.stringify(payload) }),
    setSimulationSpeed: (speed) =>
      request("/simulation/speed", { method: "POST", body: JSON.stringify({ speed }) }),
    stepSimulation: () => request("/simulation/step", { method: "POST" }),

    getBehaviour: () => request("/behaviour"),

    getMatches: (params = {}) => {
      const qs = new URLSearchParams();
      if (params.search) qs.set("search", params.search);
      if (params.difficulty && params.difficulty !== "All") qs.set("difficulty", params.difficulty);
      if (params.source && params.source !== "all") qs.set("source", params.source);
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      return request(`/matches${suffix}`);
    },
    getMatchDetail: (id) => request(`/matches/${id}`),
    deleteMatch: (id) => request(`/matches/${id}`, { method: "DELETE" }),
    getExportCsvUrl: () => `${resolveBaseUrl()}/matches/export`,

    getModelPerformance: (agentCode = "ALL") => {
      const suffix = agentCode && agentCode !== "ALL" ? `?agent_code=${encodeURIComponent(agentCode)}` : "";
      return request(`/model/performance${suffix}`);
    },
    trainModel: (payload) =>
      request("/model/train", { method: "POST", body: JSON.stringify(payload) }),
    predictAction: (payload) =>
      request("/model/predict", { method: "POST", body: JSON.stringify(payload) }),
  };
})();
