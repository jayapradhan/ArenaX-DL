"""
SQLite Database Layer for ArenaX.
Manages persistent storage for Agents, Matches, Simulation Sessions,
Training Episodes, Agent Performance, and Behaviour Analysis.
"""

import os
import json
import sqlite3
import tempfile
from datetime import datetime
from contextlib import contextmanager

IS_VERCEL = bool(os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"))
if IS_VERCEL:
    DB_DIR = os.path.join(tempfile.gettempdir(), "arenax_data")
else:
    DB_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
DB_PATH = os.path.join(DB_DIR, "arenax.db")


def get_connection():
    """Return a configured SQLite connection with row dictionary access."""
    os.makedirs(DB_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session():
    """Context manager for safe SQLite transactions."""
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    """Create all required ArenaX tables if they do not exist."""
    with db_session() as conn:
        cursor = conn.cursor()

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS agents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                agent_code TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                color TEXT NOT NULL,
                strategy_profile TEXT NOT NULL DEFAULT 'Adaptive',
                status TEXT NOT NULL DEFAULT 'active',
                total_matches INTEGER NOT NULL DEFAULT 0,
                wins INTEGER NOT NULL DEFAULT 0,
                losses INTEGER NOT NULL DEFAULT 0,
                draws INTEGER NOT NULL DEFAULT 0,
                total_score REAL NOT NULL DEFAULT 0.0,
                avg_reward REAL NOT NULL DEFAULT 0.0,
                win_rate REAL NOT NULL DEFAULT 0.0,
                behaviour_category TEXT NOT NULL DEFAULT 'Adaptive',
                created_at TEXT NOT NULL
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS simulation_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_code TEXT UNIQUE NOT NULL,
                status TEXT NOT NULL DEFAULT 'idle',
                difficulty TEXT NOT NULL DEFAULT 'Medium',
                speed REAL NOT NULL DEFAULT 1.0,
                num_agents INTEGER NOT NULL DEFAULT 4,
                tick_count INTEGER NOT NULL DEFAULT 0,
                max_ticks INTEGER NOT NULL DEFAULT 120,
                started_at TEXT NOT NULL,
                ended_at TEXT,
                winner_agent_code TEXT
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS matches (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                match_code TEXT UNIQUE NOT NULL,
                session_id INTEGER,
                played_at TEXT NOT NULL,
                num_agents INTEGER NOT NULL,
                difficulty TEXT NOT NULL,
                winner_agent_code TEXT,
                winner_name TEXT,
                duration_seconds REAL NOT NULL DEFAULT 0.0,
                total_ticks INTEGER NOT NULL DEFAULT 0,
                final_scores_json TEXT NOT NULL,
                stats_json TEXT NOT NULL,
                is_demo INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (session_id) REFERENCES simulation_sessions(id) ON DELETE SET NULL
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS training_episodes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                episode_number INTEGER NOT NULL,
                model_type TEXT NOT NULL,
                total_reward REAL NOT NULL,
                cumulative_reward REAL NOT NULL,
                training_loss REAL NOT NULL,
                validation_loss REAL NOT NULL,
                accuracy REAL NOT NULL,
                precision_score REAL NOT NULL,
                recall_score REAL NOT NULL,
                f1_score REAL NOT NULL,
                epsilon REAL NOT NULL,
                inference_ms REAL NOT NULL DEFAULT 1.2,
                source TEXT NOT NULL DEFAULT 'trained',
                created_at TEXT NOT NULL
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS agent_performance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                agent_id INTEGER NOT NULL,
                agent_code TEXT NOT NULL,
                match_id INTEGER,
                score REAL NOT NULL DEFAULT 0.0,
                reward REAL NOT NULL DEFAULT 0.0,
                attacks_landed INTEGER NOT NULL DEFAULT 0,
                attacks_attempted INTEGER NOT NULL DEFAULT 0,
                defends INTEGER NOT NULL DEFAULT 0,
                orbs_collected INTEGER NOT NULL DEFAULT 0,
                survival_ticks INTEGER NOT NULL DEFAULT 0,
                prediction_accuracy REAL NOT NULL DEFAULT 0.0,
                is_winner INTEGER NOT NULL DEFAULT 0,
                recorded_at TEXT NOT NULL,
                FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE,
                FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS behaviour_analysis (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                agent_id INTEGER UNIQUE NOT NULL,
                agent_code TEXT UNIQUE NOT NULL,
                strategy_label TEXT NOT NULL,
                movement_pattern TEXT NOT NULL,
                decision_style TEXT NOT NULL,
                aggression_index REAL NOT NULL DEFAULT 0.0,
                defense_index REAL NOT NULL DEFAULT 0.0,
                strategic_index REAL NOT NULL DEFAULT 0.0,
                adaptability_index REAL NOT NULL DEFAULT 0.0,
                win_percentage REAL NOT NULL DEFAULT 0.0,
                avg_reward_score REAL NOT NULL DEFAULT 0.0,
                performance_level TEXT NOT NULL DEFAULT 'Intermediate',
                updated_at TEXT NOT NULL,
                FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS live_sim_snapshot (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                state_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)


def save_live_sim_snapshot(state_dict):
    with db_session() as conn:
        conn.execute("""
            INSERT INTO live_sim_snapshot (id, state_json, updated_at)
            VALUES (1, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                state_json = excluded.state_json,
                updated_at = excluded.updated_at
        """, (json.dumps(state_dict), now_iso()))


def load_live_sim_snapshot():
    with db_session() as conn:
        row = conn.execute("SELECT state_json FROM live_sim_snapshot WHERE id = 1").fetchone()
        if not row:
            return None
        return json.loads(row["state_json"])


def now_iso():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def get_next_agent_code(conn):
    row = conn.execute("SELECT agent_code FROM agents ORDER BY id DESC LIMIT 1").fetchone()
    if not row:
        return "A001"
    try:
        num = int(row["agent_code"].lstrip("A"))
        return f"A{num + 1:03d}"
    except Exception:
        count = conn.execute("SELECT COUNT(*) as c FROM agents").fetchone()["c"]
        return f"A{count + 1:03d}"


def get_all_agents():
    with db_session() as conn:
        rows = conn.execute("""
            SELECT a.*, b.strategy_label, b.movement_pattern, b.decision_style,
                   b.aggression_index, b.defense_index, b.strategic_index,
                   b.adaptability_index, b.performance_level
            FROM agents a
            LEFT JOIN behaviour_analysis b ON a.id = b.agent_id
            ORDER BY a.id ASC
        """).fetchall()
        return [dict(r) for r in rows]


def create_agent(name, color, strategy_profile="Adaptive"):
    ts = now_iso()
    with db_session() as conn:
        agent_code = get_next_agent_code(conn)
        cursor = conn.execute("""
            INSERT INTO agents (
                agent_code, name, color, strategy_profile, status,
                behaviour_category, created_at
            ) VALUES (?, ?, ?, ?, 'active', ?, ?)
        """, (agent_code, name.strip(), color, strategy_profile, strategy_profile, ts))
        agent_id = cursor.lastrowid

        pattern_map = {
            "Aggressive": ("Direct Pursuit & Flank", "High-tempo offensive targeting", 78.0, 28.0, 52.0, 48.0),
            "Defensive": ("Perimeter Guard & Evasion", "Damage mitigation and survival focus", 25.0, 82.0, 62.0, 54.0),
            "Strategic": ("Resource Control & Zoning", "Objective-driven reward optimization", 55.0, 58.0, 84.0, 65.0),
            "Adaptive": ("Dynamic Policy Switching", "Context-sensitive Q-value balancing", 60.0, 60.0, 72.0, 85.0),
        }
        p = pattern_map.get(strategy_profile, pattern_map["Adaptive"])
        conn.execute("""
            INSERT INTO behaviour_analysis (
                agent_id, agent_code, strategy_label, movement_pattern, decision_style,
                aggression_index, defense_index, strategic_index, adaptability_index,
                win_percentage, avg_reward_score, performance_level, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0.0, 0.0, 'Baseline', ?)
        """, (agent_id, agent_code, strategy_profile, p[0], p[1], p[2], p[3], p[4], p[5], ts))

        row = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
        return dict(row)


def delete_agent(agent_id):
    with db_session() as conn:
        existing = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
        if not existing:
            return False
        conn.execute("DELETE FROM agents WHERE id = ?", (agent_id,))
        return True


def record_completed_match(session_data, agent_results, is_demo=False):
    """
    Persist a finished match, update agent cumulative statistics,
    and recompute behaviour classification from real match telemetry.
    """
    ts = now_iso()
    with db_session() as conn:
        # Insert session record
        session_code = session_data.get("session_code") or f"SIM-{int(datetime.now().timestamp())}"
        cur_sess = conn.execute("""
            INSERT INTO simulation_sessions (
                session_code, status, difficulty, speed, num_agents,
                tick_count, max_ticks, started_at, ended_at, winner_agent_code
            ) VALUES (?, 'completed', ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            session_code,
            session_data["difficulty"],
            session_data["speed"],
            len(agent_results),
            session_data["tick_count"],
            session_data["max_ticks"],
            session_data.get("started_at", ts),
            ts,
            session_data.get("winner_agent_code")
        ))
        session_id = cur_sess.lastrowid

        count_row = conn.execute("SELECT COALESCE(MAX(id), 0) as c FROM matches").fetchone()
        match_code = f"M{count_row['c'] + 1:04d}"

        winner = max(agent_results, key=lambda x: (x["score"], x["health"], x["reward"]))
        scores_map = {r["agent_code"]: round(r["score"], 2) for r in agent_results}
        avg_pred_acc = sum(r.get("prediction_accuracy", 75.0) for r in agent_results) / max(len(agent_results), 1)
        stats_payload = {
            "avg_score": round(sum(r["score"] for r in agent_results) / max(len(agent_results), 1), 2),
            "avg_reward": round(sum(r["reward"] for r in agent_results) / max(len(agent_results), 1), 2),
            "total_attacks": sum(r["attacks_attempted"] for r in agent_results),
            "total_orbs": sum(r["orbs_collected"] for r in agent_results),
            "prediction_accuracy": round(avg_pred_acc, 2),
            "agents": agent_results,
        }

        cur_match = conn.execute("""
            INSERT INTO matches (
                match_code, session_id, played_at, num_agents, difficulty,
                winner_agent_code, winner_name, duration_seconds, total_ticks,
                final_scores_json, stats_json, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            match_code,
            session_id,
            ts,
            len(agent_results),
            session_data["difficulty"],
            winner["agent_code"],
            winner["name"],
            round(session_data.get("duration_seconds", 0.0), 2),
            session_data["tick_count"],
            json.dumps(scores_map),
            json.dumps(stats_payload),
            1 if is_demo else 0
        ))
        match_id = cur_match.lastrowid

        for r in agent_results:
            agent_row = conn.execute("SELECT * FROM agents WHERE agent_code = ?", (r["agent_code"],)).fetchone()
            if not agent_row:
                continue
            agent_id = agent_row["id"]
            is_winner = 1 if r["agent_code"] == winner["agent_code"] else 0

            conn.execute("""
                INSERT INTO agent_performance (
                    agent_id, agent_code, match_id, score, reward,
                    attacks_landed, attacks_attempted, defends, orbs_collected,
                    survival_ticks, prediction_accuracy, is_winner, recorded_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                agent_id,
                r["agent_code"],
                match_id,
                round(r["score"], 2),
                round(r["reward"], 2),
                r["attacks_landed"],
                r["attacks_attempted"],
                r["defends"],
                r["orbs_collected"],
                r["survival_ticks"],
                round(r.get("prediction_accuracy", 78.0), 2),
                is_winner,
                ts
            ))

            # Update aggregate agent stats
            total_matches = agent_row["total_matches"] + 1
            wins = agent_row["wins"] + is_winner
            losses = agent_row["losses"] + (0 if is_winner else 1)
            total_score = agent_row["total_score"] + r["score"]

            perf_rows = conn.execute("""
                SELECT reward, attacks_attempted, attacks_landed, defends, orbs_collected, survival_ticks
                FROM agent_performance WHERE agent_id = ?
            """, (agent_id,)).fetchall()

            avg_reward = sum(p["reward"] for p in perf_rows) / len(perf_rows)
            win_rate = round((wins / total_matches) * 100.0, 2)

            # Classify behaviour from real telemetry across matches
            num_m = max(len(perf_rows), 1)
            total_att = sum(p["attacks_attempted"] for p in perf_rows)
            total_landed = sum(p["attacks_landed"] for p in perf_rows)
            total_def = sum(p["defends"] for p in perf_rows)
            total_orb = sum(p["orbs_collected"] for p in perf_rows)

            aggression = min(100.0, round((total_att / num_m) * 18.0 + (total_landed / num_m) * 14.0, 1))
            defense = min(100.0, round((total_def / num_m) * 5.5, 1))
            strategic = min(100.0, round((total_orb / num_m) * 26.0 + (win_rate * 0.35), 1))
            balance = 100.0 - (abs(aggression - defense) * 0.45)
            adaptability = min(100.0, round(max(35.0, balance * 0.65 + win_rate * 0.3), 1))

            # Determine category dynamically from observed telemetry
            if aggression >= defense + 10 and aggression >= strategic and aggression >= 40:
                category = "Aggressive"
                move_pat = "High-velocity Opponent Pursuit"
                dec_style = "Offensive Q-value Maximization"
            elif defense >= aggression + 10 and defense >= strategic and defense >= 40:
                category = "Defensive"
                move_pat = "Evasive Perimeter & Shielding"
                dec_style = "Risk-Averse Survival Policy"
            elif strategic >= aggression and strategic >= defense and total_orb >= num_m:
                category = "Strategic"
                move_pat = "Objective & Energy Zone Control"
                dec_style = "Long-Horizon Reward Planning"
            else:
                category = "Adaptive"
                move_pat = "Dynamic Multi-Mode Navigation"
                dec_style = "Context-Aware Policy Switching"

            if win_rate >= 45 or avg_reward >= 65:
                perf_level = "Elite"
            elif win_rate >= 25 or avg_reward >= 35:
                perf_level = "Advanced"
            elif total_matches >= 2:
                perf_level = "Intermediate"
            else:
                perf_level = "Developing"

            conn.execute("""
                UPDATE agents
                SET total_matches = ?, wins = ?, losses = ?,
                    total_score = ?, avg_reward = ?, win_rate = ?,
                    behaviour_category = ?
                WHERE id = ?
            """, (
                total_matches, wins, losses,
                round(total_score, 2), round(avg_reward, 2), win_rate,
                category, agent_id
            ))

            conn.execute("""
                INSERT INTO behaviour_analysis (
                    agent_id, agent_code, strategy_label, movement_pattern, decision_style,
                    aggression_index, defense_index, strategic_index, adaptability_index,
                    win_percentage, avg_reward_score, performance_level, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(agent_id) DO UPDATE SET
                    strategy_label = excluded.strategy_label,
                    movement_pattern = excluded.movement_pattern,
                    decision_style = excluded.decision_style,
                    aggression_index = excluded.aggression_index,
                    defense_index = excluded.defense_index,
                    strategic_index = excluded.strategic_index,
                    adaptability_index = excluded.adaptability_index,
                    win_percentage = excluded.win_percentage,
                    avg_reward_score = excluded.avg_reward_score,
                    performance_level = excluded.performance_level,
                    updated_at = excluded.updated_at
            """, (
                agent_id, r["agent_code"], category, move_pat, dec_style,
                aggression, defense, strategic, adaptability,
                win_rate, round(avg_reward, 2), perf_level, ts
            ))

        return match_code
