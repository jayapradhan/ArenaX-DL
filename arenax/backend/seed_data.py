"""
Initial database seeding for ArenaX.
Runs only when the database is empty, creating 6 initial AI agents,
a quick baseline PyTorch training bootstrap, and 4 initial demo matches
so all analytics charts and dashboards are immediately populated and clearly tagged.
"""

from database import db_session, create_agent, record_completed_match, get_all_agents
from simulation_engine import ArenaSimulation, run_training_session, live_simulation


DEFAULT_AGENTS = [
    {"name": "AlphaStriker", "color": "#1E3A8A", "strategy_profile": "Aggressive"},
    {"name": "BastionGuard", "color": "#059669", "strategy_profile": "Defensive"},
    {"name": "NovaTactician", "color": "#DC2626", "strategy_profile": "Strategic"},
    {"name": "EchoAdapter", "color": "#2563EB", "strategy_profile": "Adaptive"},
    {"name": "VortexHunter", "color": "#D97706", "strategy_profile": "Aggressive"},
    {"name": "PulseSentinel", "color": "#0891B2", "strategy_profile": "Strategic"},
]


def seed_if_empty():
    with db_session() as conn:
        count = conn.execute("SELECT COUNT(*) AS c FROM agents").fetchone()["c"]
        ep_count = conn.execute("SELECT COUNT(*) AS c FROM training_episodes").fetchone()["c"]

    if count == 0:
        for ag in DEFAULT_AGENTS:
            create_agent(ag["name"], ag["color"], ag["strategy_profile"])

    if ep_count == 0:
        # Run a quick 6-episode real PyTorch DQN+LSTM bootstrap labeled baseline_demo
        run_training_session(
            episodes=6,
            learning_rate=0.0025,
            gamma=0.95,
            batch_size=24,
            hidden_dim=64,
            source="baseline_demo",
        )

    with db_session() as conn:
        match_count = conn.execute("SELECT COUNT(*) AS c FROM matches").fetchone()["c"]

    agents = get_all_agents()
    if match_count == 0 and len(agents) >= 4:
        # Run 3 fast real simulation matches as initial demo history
        difficulties = ["Easy", "Medium", "Hard"]
        for idx, diff in enumerate(difficulties):
            subset = agents[:4] if idx % 2 == 0 else agents[2:6]
            sim = ArenaSimulation(persist_matches=False)
            sim.initialize(subset, difficulty=diff, speed=1.0, max_ticks=35)
            for _ in range(35):
                st = sim.step_once(collect_training=True, epsilon=0.08)
                if st["status"] == "completed":
                    break
            results = []
            for a in sim.agents:
                pred_acc = (a["prediction_hits"] / a["prediction_total"] * 100.0) if a["prediction_total"] > 0 else 76.0
                results.append({
                    "agent_code": a["agent_code"],
                    "name": a["name"],
                    "color": a["color"],
                    "score": round(a["score"], 2),
                    "health": round(a["health"], 2),
                    "reward": round(a["reward"], 2),
                    "attacks_landed": a["attacks_landed"],
                    "attacks_attempted": a["attacks_attempted"],
                    "defends": a["defends"],
                    "orbs_collected": a["orbs_collected"],
                    "survival_ticks": a["survival_ticks"],
                    "prediction_accuracy": round(pred_acc, 2),
                })
            winner = max(results, key=lambda x: (x["score"], x["health"], x["reward"]))
            record_completed_match(
                {
                    "session_code": f"DEMO-{idx + 1}",
                    "difficulty": diff,
                    "speed": 1.0,
                    "tick_count": sim.tick_count,
                    "max_ticks": 35,
                    "duration_seconds": round(1.8 + idx * 0.4, 2),
                    "winner_agent_code": winner["agent_code"],
                },
                results,
                is_demo=True,
            )

    # Initialize the live arena canvas with the first 4 agents
    agents = get_all_agents()
    if len(agents) >= 2 and not live_simulation.agents:
        live_simulation.initialize(agents[:min(4, len(agents))], difficulty="Medium", speed=1.0, max_ticks=120)
