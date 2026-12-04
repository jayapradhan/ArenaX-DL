"""
ArenaX Backend REST API Server (Flask + SQLite + PyTorch).
Provides endpoints for Dashboard Analytics, Agent Management,
2D Multi-Agent Simulation Control, Behaviour Analysis,
Match History + CSV Export, and Deep Learning Training & Inference.
"""

import os
import io
import csv
import json
import re
import numpy as np
from flask import Flask, request, jsonify, Response

from database import (
    init_db,
    db_session,
    get_all_agents,
    create_agent,
    delete_agent,
)
from ml_models import ACTIONS, SEQ_LEN, LSTM_FEATURE_DIM, ml_manager, one_hot_action
from simulation_engine import live_simulation, run_training_session
from seed_data import seed_if_empty

app = Flask(__name__)

VALID_STRATEGIES = {"Aggressive", "Defensive", "Strategic", "Adaptive"}
VALID_DIFFICULTIES = {"Easy", "Medium", "Hard"}
HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response


@app.route("/api/<path:subpath>", methods=["OPTIONS"])
def handle_options(subpath):
    return ("", 204)


@app.errorhandler(404)
def not_found(err):
    return jsonify({"error": "Requested endpoint or resource was not found."}), 404


@app.errorhandler(500)
def server_error(err):
    return jsonify({"error": "Internal server error occurred."}), 500


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "service": "ArenaX Backend",
        "ml_trained": ml_manager.is_trained,
        "replay_buffer_size": len(ml_manager.replay_buffer),
        "simulation_status": live_simulation.status,
    })


@app.route("/api/dashboard", methods=["GET"])
def get_dashboard():
    agents = get_all_agents()
    with db_session() as conn:
        matches = conn.execute("SELECT * FROM matches ORDER BY id DESC").fetchall()
        episodes = conn.execute("SELECT * FROM training_episodes ORDER BY episode_number ASC").fetchall()
        behaviour_rows = conn.execute("SELECT * FROM behaviour_analysis").fetchall()

    total_agents = len(agents)
    active_agents = sum(1 for a in agents if a["status"] == "active")
    completed_matches = len(matches)
    real_matches = sum(1 for m in matches if m["is_demo"] == 0)
    demo_matches = sum(1 for m in matches if m["is_demo"] == 1)

    avg_score = round(sum(a["avg_reward"] for a in agents) / max(total_agents, 1), 2)
    avg_win_rate = round(sum(a["win_rate"] for a in agents) / max(total_agents, 1), 2)

    # Behaviour pattern counts
    behaviour_counts = {"Aggressive": 0, "Defensive": 0, "Strategic": 0, "Adaptive": 0}
    for b in behaviour_rows:
        cat = b["strategy_label"]
        if cat in behaviour_counts:
            behaviour_counts[cat] += 1

    # Agent performance comparison
    agent_comparison = [
        {
            "agent_code": a["agent_code"],
            "name": a["name"],
            "color": a["color"],
            "avg_reward": round(a["avg_reward"], 2),
            "win_rate": round(a["win_rate"], 2),
            "total_score": round(a["total_score"], 2),
            "wins": a["wins"],
            "losses": a["losses"],
            "total_matches": a["total_matches"],
            "behaviour_category": a["behaviour_category"],
        }
        for a in agents
    ]

    learning_progress = [
        {
            "episode": e["episode_number"],
            "reward": round(e["total_reward"], 2),
            "cumulative_reward": round(e["cumulative_reward"], 2),
            "accuracy": round(e["accuracy"], 2),
            "training_loss": round(e["training_loss"], 4),
            "validation_loss": round(e["validation_loss"], 4),
            "source": e["source"],
        }
        for e in episodes
    ]

    trained_eps = sum(1 for e in episodes if e["source"] == "trained")
    demo_eps = sum(1 for e in episodes if e["source"] != "trained")

    return jsonify({
        "kpis": {
            "total_agents": total_agents,
            "active_agents": active_agents,
            "completed_matches": completed_matches,
            "real_matches": real_matches,
            "demo_matches": demo_matches,
            "avg_performance_score": avg_score,
            "avg_win_rate": avg_win_rate,
            "trained_episodes": trained_eps,
            "demo_episodes": demo_eps,
            "model_accuracy": ml_manager.last_metrics.get("accuracy", 0.0),
        },
        "agent_comparison": agent_comparison,
        "behaviour_distribution": behaviour_counts,
        "learning_progress": learning_progress,
        "recent_matches": [
            {
                "id": m["id"],
                "match_code": m["match_code"],
                "played_at": m["played_at"],
                "difficulty": m["difficulty"],
                "num_agents": m["num_agents"],
                "winner_agent_code": m["winner_agent_code"],
                "winner_name": m["winner_name"],
                "is_demo": bool(m["is_demo"]),
            }
            for m in matches[:6]
        ],
    })


@app.route("/api/agents", methods=["GET"])
def list_agents():
    return jsonify({"agents": get_all_agents()})


@app.route("/api/agents", methods=["POST"])
def add_agent():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    color = str(data.get("color", "#2563EB")).strip()
    strategy = str(data.get("strategy_profile", "Adaptive")).strip()

    if len(name) < 2 or len(name) > 32:
        return jsonify({"error": "Agent name must be between 2 and 32 characters."}), 400
    if not HEX_COLOR_RE.match(color):
        return jsonify({"error": "Color must be a valid 6-digit hex code (e.g. #1E3A8A)."}), 400
    if strategy not in VALID_STRATEGIES:
        return jsonify({"error": f"Strategy must be one of {sorted(VALID_STRATEGIES)}."}), 400

    agent = create_agent(name, color, strategy)
    return jsonify({"message": f"Agent {agent['agent_code']} created successfully.", "agent": agent}), 201


@app.route("/api/agents/<int:agent_id>", methods=["DELETE"])
def remove_agent(agent_id):
    agents = get_all_agents()
    if len(agents) <= 2:
        return jsonify({"error": "At least 2 agents must remain for multi-agent simulation."}), 400

    deleted = delete_agent(agent_id)
    if not deleted:
        return jsonify({"error": "Agent not found."}), 404
    return jsonify({"message": "Agent deleted successfully."})


@app.route("/api/simulation/state", methods=["GET"])
def simulation_state():
    return jsonify(live_simulation.get_state())


@app.route("/api/simulation/start", methods=["POST"])
def simulation_start():
    data = request.get_json(silent=True) or {}
    difficulty = str(data.get("difficulty", "Medium"))
    if difficulty not in VALID_DIFFICULTIES:
        return jsonify({"error": "Difficulty must be Easy, Medium, or Hard."}), 400

    try:
        speed = float(data.get("speed", 1.0))
        max_ticks = int(data.get("max_ticks", 120))
    except (TypeError, ValueError):
        return jsonify({"error": "Speed and max_ticks must be numeric values."}), 400

    if not (0.25 <= speed <= 5.0):
        return jsonify({"error": "Speed must be between 0.25 and 5.0."}), 400
    if not (20 <= max_ticks <= 400):
        return jsonify({"error": "Max ticks must be between 20 and 400."}), 400

    all_agents = get_all_agents()
    agent_ids = data.get("agent_ids")
    if isinstance(agent_ids, list) and len(agent_ids) >= 2:
        selected = [a for a in all_agents if a["id"] in agent_ids or a["agent_code"] in agent_ids]
    else:
        num_agents = int(data.get("num_agents", min(4, len(all_agents))))
        num_agents = max(2, min(8, num_agents))
        selected = all_agents[:num_agents]

    if len(selected) < 2:
        return jsonify({"error": "At least 2 agents are required to start a simulation."}), 400

    live_simulation.start(selected, difficulty=difficulty, speed=speed, max_ticks=max_ticks)
    return jsonify({"message": "Simulation started.", "state": live_simulation.get_state()})


@app.route("/api/simulation/pause", methods=["POST"])
def simulation_pause():
    ok = live_simulation.pause()
    if not ok:
        return jsonify({"error": "Simulation is not currently running."}), 400
    return jsonify({"message": "Simulation paused.", "state": live_simulation.get_state()})


@app.route("/api/simulation/resume", methods=["POST"])
def simulation_resume():
    ok = live_simulation.resume()
    if not ok:
        return jsonify({"error": "Simulation is not paused."}), 400
    return jsonify({"message": "Simulation resumed.", "state": live_simulation.get_state()})


@app.route("/api/simulation/reset", methods=["POST"])
def simulation_reset():
    data = request.get_json(silent=True) or {}
    difficulty = str(data.get("difficulty", live_simulation.difficulty))
    if difficulty not in VALID_DIFFICULTIES:
        difficulty = "Medium"
    speed = float(data.get("speed", live_simulation.speed))
    all_agents = get_all_agents()
    num_agents = int(data.get("num_agents", min(4, len(all_agents))))
    agent_ids = data.get("agent_ids")
    if isinstance(agent_ids, list) and len(agent_ids) >= 2:
        selected = [a for a in all_agents if a["id"] in agent_ids or a["agent_code"] in agent_ids]
    else:
        selected = all_agents[:max(2, min(8, num_agents))]

    live_simulation.reset(selected, difficulty=difficulty, speed=speed, max_ticks=int(data.get("max_ticks", 120)))
    return jsonify({"message": "Simulation reset.", "state": live_simulation.get_state()})


@app.route("/api/simulation/speed", methods=["POST"])
def simulation_speed():
    data = request.get_json(silent=True) or {}
    try:
        speed = float(data.get("speed", 1.0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid speed value."}), 400
    live_simulation.set_speed(speed)
    return jsonify({"message": "Speed updated.", "speed": live_simulation.speed})


@app.route("/api/simulation/step", methods=["POST"])
def simulation_step():
    if live_simulation.status == "completed":
        return jsonify({"message": "Simulation already completed.", "state": live_simulation.get_state()})
    state = live_simulation.step_once(collect_training=True, epsilon=0.05)
    return jsonify({"message": "Stepped 1 tick.", "state": state})


@app.route("/api/behaviour", methods=["GET"])
def get_behaviour_analysis():
    agents = get_all_agents()
    with db_session() as conn:
        rows = conn.execute("""
            SELECT b.*, a.name, a.color, a.total_matches, a.wins, a.losses, a.total_score
            FROM behaviour_analysis b
            JOIN agents a ON b.agent_id = a.id
            ORDER BY b.win_percentage DESC, b.avg_reward_score DESC
        """).fetchall()

    items = [dict(r) for r in rows]
    summary = {"Aggressive": 0, "Defensive": 0, "Strategic": 0, "Adaptive": 0}
    for it in items:
        if it["strategy_label"] in summary:
            summary[it["strategy_label"]] += 1

    return jsonify({
        "behaviours": items,
        "category_counts": summary,
        "total_agents": len(agents),
    })


@app.route("/api/matches", methods=["GET"])
def list_matches():
    search = request.args.get("search", "").strip().lower()
    difficulty = request.args.get("difficulty", "").strip()
    source = request.args.get("source", "").strip()  # all | real | demo

    with db_session() as conn:
        rows = conn.execute("SELECT * FROM matches ORDER BY id DESC").fetchall()

    results = []
    for r in rows:
        if difficulty and difficulty != "All" and r["difficulty"] != difficulty:
            continue
        if source == "real" and r["is_demo"] == 1:
            continue
        if source == "demo" and r["is_demo"] == 0:
            continue

        scores = json.loads(r["final_scores_json"])
        stats = json.loads(r["stats_json"])
        if search:
            haystack = f"{r['match_code']} {r['winner_agent_code']} {r['winner_name']} {r['difficulty']} {' '.join(scores.keys())}".lower()
            if search not in haystack:
                continue

        results.append({
            "id": r["id"],
            "match_code": r["match_code"],
            "played_at": r["played_at"],
            "num_agents": r["num_agents"],
            "difficulty": r["difficulty"],
            "winner_agent_code": r["winner_agent_code"],
            "winner_name": r["winner_name"],
            "duration_seconds": r["duration_seconds"],
            "total_ticks": r["total_ticks"],
            "final_scores": scores,
            "stats": stats,
            "is_demo": bool(r["is_demo"]),
        })

    return jsonify({"matches": results, "total": len(results)})


@app.route("/api/matches/<int:match_id>", methods=["GET"])
def get_match_detail(match_id):
    with db_session() as conn:
        row = conn.execute("SELECT * FROM matches WHERE id = ?", (match_id,)).fetchone()
        if not row:
            return jsonify({"error": "Match record not found."}), 404
        perf = conn.execute("""
            SELECT ap.*, a.name, a.color
            FROM agent_performance ap
            JOIN agents a ON ap.agent_id = a.id
            WHERE ap.match_id = ?
            ORDER BY ap.score DESC
        """, (match_id,)).fetchall()

    return jsonify({
        "match": {
            "id": row["id"],
            "match_code": row["match_code"],
            "played_at": row["played_at"],
            "num_agents": row["num_agents"],
            "difficulty": row["difficulty"],
            "winner_agent_code": row["winner_agent_code"],
            "winner_name": row["winner_name"],
            "duration_seconds": row["duration_seconds"],
            "total_ticks": row["total_ticks"],
            "final_scores": json.loads(row["final_scores_json"]),
            "stats": json.loads(row["stats_json"]),
            "is_demo": bool(row["is_demo"]),
        },
        "agent_breakdown": [dict(p) for p in perf],
    })


@app.route("/api/matches/<int:match_id>", methods=["DELETE"])
def remove_match(match_id):
    with db_session() as conn:
        row = conn.execute("SELECT id FROM matches WHERE id = ?", (match_id,)).fetchone()
        if not row:
            return jsonify({"error": "Match record not found."}), 404
        conn.execute("DELETE FROM matches WHERE id = ?", (match_id,))
    return jsonify({"message": "Match record deleted successfully."})


@app.route("/api/matches/export", methods=["GET"])
def export_matches_csv():
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM matches ORDER BY id DESC").fetchall()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Match ID",
        "Date & Time",
        "Difficulty",
        "Number of Agents",
        "Winner Code",
        "Winner Name",
        "Duration (s)",
        "Total Ticks",
        "Avg Score",
        "Avg Reward",
        "Prediction Accuracy (%)",
        "Final Scores",
        "Record Type",
    ])
    for r in rows:
        stats = json.loads(r["stats_json"])
        scores = json.loads(r["final_scores_json"])
        scores_str = "; ".join(f"{k}: {v}" for k, v in scores.items())
        writer.writerow([
            r["match_code"],
            r["played_at"],
            r["difficulty"],
            r["num_agents"],
            r["winner_agent_code"],
            r["winner_name"],
            r["duration_seconds"],
            r["total_ticks"],
            stats.get("avg_score", 0),
            stats.get("avg_reward", 0),
            stats.get("prediction_accuracy", 0),
            scores_str,
            "Baseline Demo" if r["is_demo"] else "Live Simulation",
        ])

    csv_data = output.getvalue()
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=arenax_match_history.csv"},
    )


@app.route("/api/model/performance", methods=["GET"])
def get_model_performance():
    agent_code = request.args.get("agent_code", "").strip()
    with db_session() as conn:
        episodes = conn.execute("SELECT * FROM training_episodes ORDER BY episode_number ASC").fetchall()
        agents = get_all_agents()
        if agent_code and agent_code != "ALL":
            perf_rows = conn.execute("""
                SELECT ap.*, m.match_code, m.played_at, m.difficulty
                FROM agent_performance ap
                LEFT JOIN matches m ON ap.match_id = m.id
                WHERE ap.agent_code = ?
                ORDER BY ap.id ASC
            """, (agent_code,)).fetchall()
        else:
            perf_rows = conn.execute("""
                SELECT ap.*, m.match_code, m.played_at, m.difficulty
                FROM agent_performance ap
                LEFT JOIN matches m ON ap.match_id = m.id
                ORDER BY ap.id ASC
            """).fetchall()

    ep_list = [dict(e) for e in episodes]
    latest = ep_list[-1] if ep_list else {}
    trained_count = sum(1 for e in ep_list if e["source"] == "trained")
    demo_count = sum(1 for e in ep_list if e["source"] != "trained")

    return jsonify({
        "summary": {
            "accuracy": latest.get("accuracy", 0.0),
            "precision": latest.get("precision_score", 0.0),
            "recall": latest.get("recall_score", 0.0),
            "f1_score": latest.get("f1_score", 0.0),
            "training_loss": latest.get("training_loss", 0.0),
            "validation_loss": latest.get("validation_loss", 0.0),
            "inference_ms": latest.get("inference_ms", 0.8),
            "total_episodes": len(ep_list),
            "trained_episodes": trained_count,
            "demo_episodes": demo_count,
            "replay_buffer_size": len(ml_manager.replay_buffer),
            "sequence_memory_size": len(ml_manager.sequence_memory),
            "latest_source": latest.get("source", "baseline_demo"),
        },
        "episodes": ep_list,
        "agents": agents,
        "agent_performance_history": [dict(p) for p in perf_rows],
    })


@app.route("/api/model/train", methods=["POST"])
def train_model():
    data = request.get_json(silent=True) or {}
    try:
        episodes = int(data.get("episodes", 12))
        learning_rate = float(data.get("learning_rate", 0.002))
        gamma = float(data.get("gamma", 0.95))
        batch_size = int(data.get("batch_size", 32))
        hidden_dim = int(data.get("hidden_dim", 64))
    except (TypeError, ValueError):
        return jsonify({"error": "Training hyperparameters must be valid numbers."}), 400

    if not (3 <= episodes <= 80):
        return jsonify({"error": "Episodes must be between 3 and 80 for interactive CPU training."}), 400
    if hidden_dim not in (32, 64, 128):
        return jsonify({"error": "Hidden layer size must be 32, 64, or 128."}), 400

    result = run_training_session(
        episodes=episodes,
        learning_rate=learning_rate,
        gamma=gamma,
        batch_size=batch_size,
        hidden_dim=hidden_dim,
        source="trained",
    )
    return jsonify({
        "message": f"Successfully trained DQN + LSTM models for {episodes} episodes.",
        "result": result,
    })


@app.route("/api/model/predict", methods=["POST"])
def predict_action():
    """Run live DQN Q-value + LSTM Softmax behaviour prediction for a given state."""
    data = request.get_json(silent=True) or {}
    try:
        health = max(0.0, min(1.0, float(data.get("health", 75.0)) / 100.0))
        dist_orb = max(0.0, min(1.0, float(data.get("dist_orb", 0.35))))
        dist_opp = max(0.0, min(1.0, float(data.get("dist_opp", 0.14))))
        opp_health = max(0.0, min(1.0, float(data.get("opp_health", 50.0)) / 100.0))
        dx_orb = max(-1.0, min(1.0, float(data.get("dx_orb", 0.15))))
        dy_orb = max(-1.0, min(1.0, float(data.get("dy_orb", -0.1))))
        dx_opp = max(-1.0, min(1.0, float(data.get("dx_opp", 0.08))))
        dy_opp = max(-1.0, min(1.0, float(data.get("dy_opp", 0.05))))
        prev_action_idx = int(data.get("prev_action_idx", 3))
        opp_action_idx = int(data.get("opp_action_idx", 4))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric input for state features."}), 400

    strategy = str(data.get("strategy_profile", "Adaptive"))
    if strategy not in VALID_STRATEGIES:
        strategy = "Adaptive"

    threat = 1.0 if dist_opp < 0.18 else 0.3
    if health < 0.35:
        threat = min(1.0, threat + 0.35)

    state_vec = np.array([
        0.5, 0.5, health, dx_orb, dy_orb, dist_orb,
        dx_opp, dy_opp, dist_opp, opp_health, threat
    ], dtype=np.float32)

    valid_mask = [True, True, True, True, dist_opp <= 0.22, True]
    dqn_action_idx, q_values = ml_manager.select_dqn_action(
        state_vec, valid_mask, strategy_profile=strategy, difficulty="Hard", epsilon=0.0
    )

    step_feat = np.concatenate([
        state_vec,
        one_hot_action(prev_action_idx),
        one_hot_action(opp_action_idx),
    ]).astype(np.float32)
    seq = np.tile(step_feat, (SEQ_LEN, 1))
    lstm_out = ml_manager.predict_lstm_action(seq)

    return jsonify({
        "state_vector": [round(float(v), 3) for v in state_vec],
        "dqn": {
            "recommended_action": ACTIONS[dqn_action_idx],
            "q_values": {ACTIONS[i]: q_values[i] for i in range(len(ACTIONS))},
        },
        "lstm": lstm_out,
    })


# Initialize SQLite & baseline seed on module load (required for Gunicorn/cloud WSGI)
init_db()
seed_if_empty()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    host = "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1"
    print(f"ArenaX Backend starting on http://{host}:{port}")
    app.run(host=host, port=port, debug=False, threaded=True)
