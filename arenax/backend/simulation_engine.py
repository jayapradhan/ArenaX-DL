"""
ArenaX Competitive Multi-Agent 2D Simulation Engine & Training Loop.
Supports:
- Real-time 2D competitive arena with obstacles, energy orbs, hazards, and trails.
- Action masking and PyTorch DQN decision-making (no random walk fallback).
- Live LSTM action prediction & confidence tracking per agent.
- Thread-safe Start / Pause / Resume / Reset / Speed controls.
- Headless multi-agent reinforcement learning & LSTM training pipeline.
"""

import math
import time
import random
import threading
from collections import deque

import numpy as np

from ml_models import (
    ACTIONS,
    NUM_ACTIONS,
    STATE_DIM,
    SEQ_LEN,
    LSTM_FEATURE_DIM,
    ml_manager,
    one_hot_action,
)
from database import (
    IS_VERCEL,
    record_completed_match,
    db_session,
    now_iso,
    save_live_sim_snapshot,
    load_live_sim_snapshot,
)

ARENA_WIDTH = 600
ARENA_HEIGHT = 400
CELL_SIZE = 40
STEP_SIZE = 22.0
ATTACK_RANGE = 68.0
ORB_RADIUS = 26.0
AGENT_RADIUS = 16.0

# Tactical wall obstacles (x, y, w, h) matching grid cells
DEFAULT_WALLS = [
    {"x": 120, "y": 120, "w": 120, "h": 40},
    {"x": 360, "y": 120, "w": 120, "h": 40},
    {"x": 280, "y": 240, "w": 40, "h": 120},
    {"x": 80, "y": 280, "w": 80, "h": 40},
    {"x": 440, "y": 280, "w": 80, "h": 40},
]


def point_in_rect(px, py, rect, margin=AGENT_RADIUS):
    return (
        rect["x"] - margin <= px <= rect["x"] + rect["w"] + margin
        and rect["y"] - margin <= py <= rect["y"] + rect["h"] + margin
    )


def dist(x1, y1, x2, y2):
    return math.hypot(x2 - x1, y2 - y1)


class ArenaSimulation:
    """Thread-safe 2D multi-agent competitive game environment."""

    def __init__(self, persist_matches=True):
        self.lock = threading.Lock()
        self.persist_matches = persist_matches
        self.status = "idle"  # idle | running | paused | completed
        self.difficulty = "Medium"
        self.speed = 1.0
        self.tick_count = 0
        self.max_ticks = 120
        self.session_code = None
        self.started_at = None
        self.start_wall_time = None
        self.walls = list(DEFAULT_WALLS)
        self.orbs = []
        self.hazards = []
        self.agents = []
        self.events = deque(maxlen=25)
        self.winner = None
        self._thread = None
        self._stop_flag = False
        self._match_saved = False

    def _spawn_positions(self, n):
        anchors = [
            (60, 60),
            (540, 60),
            (60, 340),
            (540, 340),
            (300, 50),
            (300, 190),
            (180, 200),
            (420, 200),
        ]
        return anchors[:n]

    def _random_free_point(self):
        for _ in range(50):
            x = random.randint(40, ARENA_WIDTH - 40)
            y = random.randint(40, ARENA_HEIGHT - 40)
            if not any(point_in_rect(x, y, w, margin=18) for w in self.walls):
                return float(x), float(y)
        return 300.0, 200.0

    def _spawn_orbs(self, count):
        orbs = []
        for idx in range(count):
            ox, oy = self._random_free_point()
            orbs.append({"id": f"orb-{idx}-{random.randint(100,999)}", "x": ox, "y": oy, "value": 15})
        return orbs

    def _spawn_hazards(self, difficulty):
        count = 0 if difficulty == "Easy" else (2 if difficulty == "Medium" else 4)
        hazards = []
        for idx in range(count):
            hx, hy = self._random_free_point()
            hazards.append({"id": f"haz-{idx}", "x": hx, "y": hy, "radius": 22})
        return hazards

    def initialize(self, agent_records, difficulty="Medium", speed=1.0, max_ticks=120):
        with self.lock:
            self._stop_flag = True
            self.status = "idle"
            self.difficulty = difficulty
            self.speed = float(speed)
            self.tick_count = 0
            self.max_ticks = int(max_ticks)
            self.session_code = f"SIM-{int(time.time())}"
            self.started_at = now_iso()
            self.start_wall_time = time.time()
            self.winner = None
            self._match_saved = False
            self.events.clear()

            orb_count = 6 if difficulty == "Easy" else (5 if difficulty == "Medium" else 4)
            self.orbs = self._spawn_orbs(orb_count)
            self.hazards = self._spawn_hazards(difficulty)

            spawns = self._spawn_positions(len(agent_records))
            self.agents = []
            for idx, ag in enumerate(agent_records):
                sx, sy = spawns[idx]
                init_seq = deque(
                    [np.zeros(LSTM_FEATURE_DIM, dtype=np.float32) for _ in range(SEQ_LEN)],
                    maxlen=SEQ_LEN,
                )
                self.agents.append({
                    "agent_code": ag["agent_code"],
                    "name": ag["name"],
                    "color": ag["color"],
                    "strategy_profile": ag.get("strategy_profile", "Adaptive"),
                    "x": float(sx),
                    "y": float(sy),
                    "trail": [[float(sx), float(sy)]],
                    "health": 100.0,
                    "alive": True,
                    "shield_active": False,
                    "attack_flash": False,
                    "score": 0.0,
                    "reward": 0.0,
                    "attacks_attempted": 0,
                    "attacks_landed": 0,
                    "defends": 0,
                    "orbs_collected": 0,
                    "survival_ticks": 0,
                    "last_action_idx": 5,
                    "last_action": "Ready",
                    "predicted_action": "Defend",
                    "prediction_confidence": 0.0,
                    "confidence_band": "Low",
                    "q_values": [0.0] * NUM_ACTIONS,
                    "seq_buffer": init_seq,
                    "prediction_hits": 0,
                    "prediction_total": 0,
                })
            self.events.append(f"Arena initialized with {len(self.agents)} AI agents ({difficulty}).")

    def _compute_state_and_mask(self, agent):
        ax, ay = agent["x"], agent["y"]

        # Nearest orb
        if self.orbs:
            nearest_orb = min(self.orbs, key=lambda o: dist(ax, ay, o["x"], o["y"]))
            dx_orb = (nearest_orb["x"] - ax) / ARENA_WIDTH
            dy_orb = (nearest_orb["y"] - ay) / ARENA_HEIGHT
            d_orb = min(1.0, dist(ax, ay, nearest_orb["x"], nearest_orb["y"]) / 720.0)
        else:
            dx_orb, dy_orb, d_orb = 0.0, 0.0, 1.0

        # Nearest active opponent
        opps = [o for o in self.agents if o["alive"] and o["agent_code"] != agent["agent_code"]]
        if opps:
            nearest_opp = min(opps, key=lambda o: dist(ax, ay, o["x"], o["y"]))
            dx_opp = (nearest_opp["x"] - ax) / ARENA_WIDTH
            dy_opp = (nearest_opp["y"] - ay) / ARENA_HEIGHT
            d_opp = min(1.0, dist(ax, ay, nearest_opp["x"], nearest_opp["y"]) / 720.0)
            opp_hp = nearest_opp["health"] / 100.0
            opp_prev_action = nearest_opp["last_action_idx"]
        else:
            nearest_opp = None
            dx_opp, dy_opp, d_opp, opp_hp, opp_prev_action = 0.0, 0.0, 1.0, 0.0, 5

        threat = 1.0 if (nearest_opp and d_opp * 720.0 <= ATTACK_RANGE * 1.15) else 0.25
        if agent["health"] < 35:
            threat = min(1.0, threat + 0.35)

        state = np.array([
            ax / ARENA_WIDTH,
            ay / ARENA_HEIGHT,
            agent["health"] / 100.0,
            dx_orb,
            dy_orb,
            d_orb,
            dx_opp,
            dy_opp,
            d_opp,
            opp_hp,
            threat,
        ], dtype=np.float32)

        # Action mask: [Up, Down, Left, Right, Attack, Defend]
        deltas = [(0, -STEP_SIZE), (0, STEP_SIZE), (-STEP_SIZE, 0), (STEP_SIZE, 0)]
        mask = [True] * NUM_ACTIONS
        for idx, (dx, dy) in enumerate(deltas):
            nx, ny = ax + dx, ay + dy
            if not (AGENT_RADIUS <= nx <= ARENA_WIDTH - AGENT_RADIUS and AGENT_RADIUS <= ny <= ARENA_HEIGHT - AGENT_RADIUS):
                mask[idx] = False
            elif any(point_in_rect(nx, ny, w) for w in self.walls):
                mask[idx] = False

        # Mask Attack if no opponent is reasonably close
        if not nearest_opp or dist(ax, ay, nearest_opp["x"], nearest_opp["y"]) > ATTACK_RANGE * 1.25:
            mask[4] = False

        return state, mask, nearest_opp, opp_prev_action

    def step_once(self, collect_training=False, epsilon=0.05):
        """Advance the competitive simulation by 1 tick."""
        with self.lock:
            self._load_snapshot_if_serverless()
            if self.status == "completed":
                return self.get_state_unlocked()

            self.tick_count += 1
            alive_agents = [a for a in self.agents if a["alive"]]

            if len(alive_agents) <= 1 or self.tick_count > self.max_ticks:
                self._finalize_match_unlocked()
                self._save_snapshot_unlocked()
                return self.get_state_unlocked()

            transitions = []

            # Phase 1: State observation, LSTM prediction, DQN action selection
            chosen_actions = {}
            pre_states = {}
            for ag in alive_agents:
                ag["shield_active"] = False
                ag["attack_flash"] = False
                state, mask, nearest_opp, opp_prev = self._compute_state_and_mask(ag)
                pre_states[ag["agent_code"]] = state

                # Update sequence feature & run LSTM prediction BEFORE action
                feat = np.concatenate([
                    state,
                    one_hot_action(ag["last_action_idx"]),
                    one_hot_action(opp_prev),
                ]).astype(np.float32)
                ag["seq_buffer"].append(feat)
                seq_arr = np.array(ag["seq_buffer"], dtype=np.float32)

                pred_info = ml_manager.predict_lstm_action(seq_arr)
                ag["predicted_action"] = pred_info["predicted_action"]
                ag["prediction_confidence"] = pred_info["confidence"]
                ag["confidence_band"] = pred_info["confidence_band"]

                # Select action using PyTorch DQN
                action_idx, q_vals = ml_manager.select_dqn_action(
                    state,
                    mask,
                    strategy_profile=ag["strategy_profile"],
                    difficulty=self.difficulty,
                    epsilon=epsilon,
                )
                chosen_actions[ag["agent_code"]] = (action_idx, nearest_opp, seq_arr)
                ag["q_values"] = q_vals
                ag["last_action_idx"] = action_idx
                ag["last_action"] = ACTIONS[action_idx]

                ag["prediction_total"] += 1
                if pred_info["predicted_index"] == action_idx:
                    ag["prediction_hits"] += 1

            # Phase 2: Execute Defend & Movement first
            deltas = {0: (0, -STEP_SIZE), 1: (0, STEP_SIZE), 2: (-STEP_SIZE, 0), 3: (STEP_SIZE, 0)}
            tick_rewards = {a["agent_code"]: 0.25 for a in alive_agents}  # survival tick reward

            for ag in alive_agents:
                act_idx, nearest_opp, _ = chosen_actions[ag["agent_code"]]
                ag["survival_ticks"] += 1

                prev_orb_d = min((dist(ag["x"], ag["y"], o["x"], o["y"]) for o in self.orbs), default=999.0)
                prev_opp_d = dist(ag["x"], ag["y"], nearest_opp["x"], nearest_opp["y"]) if nearest_opp else 999.0

                if act_idx == 5:
                    ag["shield_active"] = True
                    ag["defends"] += 1
                    # Reward defending only when under close threat; discourage passive camping
                    if nearest_opp and prev_opp_d <= ATTACK_RANGE * 1.45:
                        tick_rewards[ag["agent_code"]] += 0.9
                        ag["score"] += 0.5
                    else:
                        tick_rewards[ag["agent_code"]] -= 0.4
                elif act_idx in deltas:
                    dx, dy = deltas[act_idx]
                    nx = max(AGENT_RADIUS, min(ARENA_WIDTH - AGENT_RADIUS, ag["x"] + dx))
                    ny = max(AGENT_RADIUS, min(ARENA_HEIGHT - AGENT_RADIUS, ag["y"] + dy))
                    if not any(point_in_rect(nx, ny, w) for w in self.walls):
                        ag["x"], ag["y"] = nx, ny
                        ag["trail"].append([round(nx, 1), round(ny, 1)])
                        if len(ag["trail"]) > 14:
                            ag["trail"].pop(0)

                        new_orb_d = min((dist(ag["x"], ag["y"], o["x"], o["y"]) for o in self.orbs), default=999.0)
                        new_opp_d = dist(ag["x"], ag["y"], nearest_opp["x"], nearest_opp["y"]) if nearest_opp else 999.0
                        if new_orb_d < prev_orb_d:
                            tick_rewards[ag["agent_code"]] += 0.85
                            ag["score"] += 0.4
                        if nearest_opp and new_opp_d < prev_opp_d and ag["strategy_profile"] in ("Aggressive", "Adaptive"):
                            tick_rewards[ag["agent_code"]] += 0.95
                            ag["score"] += 0.4
                        elif nearest_opp and new_opp_d > prev_opp_d and ag["strategy_profile"] == "Defensive":
                            tick_rewards[ag["agent_code"]] += 0.7

            # Phase 3: Execute Attacks, Orb Pickups & Hazard Penalties
            for ag in alive_agents:
                act_idx, nearest_opp, _ = chosen_actions[ag["agent_code"]]
                if act_idx == 4:
                    ag["attacks_attempted"] += 1
                    ag["attack_flash"] = True
                    if nearest_opp and nearest_opp["alive"] and dist(ag["x"], ag["y"], nearest_opp["x"], nearest_opp["y"]) <= ATTACK_RANGE:
                        base_dmg = 16.0 if self.difficulty == "Hard" else (13.0 if self.difficulty == "Medium" else 10.0)
                        if nearest_opp["shield_active"]:
                            dmg = base_dmg * 0.3
                            tick_rewards[nearest_opp["agent_code"]] += 4.5
                            nearest_opp["score"] += 4.0
                        else:
                            dmg = base_dmg
                        nearest_opp["health"] = max(0.0, nearest_opp["health"] - dmg)
                        ag["attacks_landed"] += 1
                        ag["score"] += 12.0
                        tick_rewards[ag["agent_code"]] += 8.0
                        self.events.append(
                            f"Tick {self.tick_count}: {ag['agent_code']} struck {nearest_opp['agent_code']} (-{dmg:.0f} HP)"
                        )
                        if nearest_opp["health"] <= 0:
                            nearest_opp["alive"] = False
                            ag["score"] += 30.0
                            tick_rewards[ag["agent_code"]] += 18.0
                            tick_rewards[nearest_opp["agent_code"]] -= 15.0
                            self.events.append(
                                f"Tick {self.tick_count}: {nearest_opp['agent_code']} eliminated by {ag['agent_code']}!"
                            )
                    else:
                        tick_rewards[ag["agent_code"]] -= 1.0

            # Orb collection
            remaining_orbs = []
            for orb in self.orbs:
                collected_by = None
                for ag in alive_agents:
                    if ag["alive"] and dist(ag["x"], ag["y"], orb["x"], orb["y"]) <= ORB_RADIUS:
                        collected_by = ag
                        break
                if collected_by:
                    collected_by["orbs_collected"] += 1
                    collected_by["score"] += orb["value"]
                    collected_by["health"] = min(100.0, collected_by["health"] + 16.0)
                    tick_rewards[collected_by["agent_code"]] += 10.0
                    self.events.append(
                        f"Tick {self.tick_count}: {collected_by['agent_code']} captured Energy Orb (+{orb['value']} pts)"
                    )
                    ox, oy = self._random_free_point()
                    remaining_orbs.append({"id": f"orb-{self.tick_count}-{random.randint(10,99)}", "x": ox, "y": oy, "value": 15})
                else:
                    remaining_orbs.append(orb)
            self.orbs = remaining_orbs

            # Hazard zones
            for haz in self.hazards:
                for ag in alive_agents:
                    if ag["alive"] and dist(ag["x"], ag["y"], haz["x"], haz["y"]) <= haz["radius"]:
                        dmg = 3.0 if ag["shield_active"] else 7.0
                        ag["health"] = max(0.0, ag["health"] - dmg)
                        tick_rewards[ag["agent_code"]] -= 4.0
                        if ag["health"] <= 0:
                            ag["alive"] = False
                            self.events.append(f"Tick {self.tick_count}: {ag['agent_code']} fell in hazard zone.")

            # Accumulate rewards and push ML training transitions
            for ag in alive_agents:
                r = tick_rewards[ag["agent_code"]]
                ag["reward"] = round(ag["reward"] + r, 2)
                ag["score"] = round(ag["score"] + max(r * 0.2, 0.0), 2)
                if collect_training:
                    next_state, _, _, _ = self._compute_state_and_mask(ag)
                    done = 1.0 if (not ag["alive"] or self.tick_count >= self.max_ticks) else 0.0
                    act_idx, _, seq_arr = chosen_actions[ag["agent_code"]]
                    ml_manager.replay_buffer.push(pre_states[ag["agent_code"]], act_idx, r, next_state, done)
                    ml_manager.sequence_memory.append((seq_arr, act_idx))
                    transitions.append(r)

            # Check termination
            still_alive = [a for a in self.agents if a["alive"]]
            if len(still_alive) <= 1 or self.tick_count >= self.max_ticks:
                self._finalize_match_unlocked()

            self._save_snapshot_unlocked()
            return self.get_state_unlocked()

    def _finalize_match_unlocked(self):
        if self._match_saved:
            self.status = "completed"
            return

        self.status = "completed"
        self._stop_flag = True

        if not self.agents:
            return

        winner = max(self.agents, key=lambda a: (a["alive"], a["score"], a["health"], a["reward"]))
        self.winner = {
            "agent_code": winner["agent_code"],
            "name": winner["name"],
            "color": winner["color"],
            "score": round(winner["score"], 2),
            "reward": round(winner["reward"], 2),
        }
        self.events.append(f"Match Complete! Winner: {winner['agent_code']} ({winner['name']}) with {winner['score']:.1f} pts.")

        duration = time.time() - (self.start_wall_time or time.time())
        session_data = {
            "session_code": self.session_code,
            "difficulty": self.difficulty,
            "speed": self.speed,
            "tick_count": self.tick_count,
            "max_ticks": self.max_ticks,
            "started_at": self.started_at or now_iso(),
            "duration_seconds": round(duration, 2),
            "winner_agent_code": winner["agent_code"],
        }

        results = []
        for a in self.agents:
            pred_acc = (a["prediction_hits"] / a["prediction_total"] * 100.0) if a["prediction_total"] > 0 else 75.0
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

        if self.persist_matches:
            try:
                record_completed_match(session_data, results, is_demo=False)
                self._match_saved = True
            except Exception as exc:
                self.events.append(f"Warning saving match: {exc}")
        else:
            self._match_saved = True

    def _save_snapshot_unlocked(self):
        if not (IS_VERCEL and self.persist_matches):
            return
        payload = {
            "status": self.status,
            "difficulty": self.difficulty,
            "speed": self.speed,
            "tick_count": self.tick_count,
            "max_ticks": self.max_ticks,
            "session_code": self.session_code,
            "started_at": self.started_at,
            "start_wall_time": self.start_wall_time,
            "orbs": self.orbs,
            "hazards": self.hazards,
            "winner": self.winner,
            "events": list(self.events),
            "_match_saved": self._match_saved,
            "agents": [
                {
                    **{k: v for k, v in a.items() if k != "seq_buffer"},
                    "seq_buffer": [row.tolist() for row in a["seq_buffer"]],
                }
                for a in self.agents
            ],
        }
        save_live_sim_snapshot(payload)

    def _load_snapshot_if_serverless(self):
        if not (IS_VERCEL and self.persist_matches):
            return
        snap = load_live_sim_snapshot()
        if not snap:
            return
        self.status = snap["status"]
        self.difficulty = snap["difficulty"]
        self.speed = snap["speed"]
        self.tick_count = snap["tick_count"]
        self.max_ticks = snap["max_ticks"]
        self.session_code = snap["session_code"]
        self.started_at = snap["started_at"]
        self.start_wall_time = snap["start_wall_time"]
        self.orbs = snap["orbs"]
        self.hazards = snap["hazards"]
        self.winner = snap["winner"]
        self.events = deque(snap.get("events", []), maxlen=25)
        self._match_saved = snap.get("_match_saved", False)
        restored_agents = []
        for a in snap.get("agents", []):
            seq_rows = [np.array(r, dtype=np.float32) for r in a.get("seq_buffer", [])]
            a_copy = dict(a)
            a_copy["seq_buffer"] = deque(seq_rows, maxlen=SEQ_LEN)
            restored_agents.append(a_copy)
        self.agents = restored_agents

    def start(self, agent_records, difficulty="Medium", speed=1.0, max_ticks=120):
        self.initialize(agent_records, difficulty=difficulty, speed=speed, max_ticks=max_ticks)
        with self.lock:
            self._stop_flag = False
            self.status = "running"
            self._save_snapshot_unlocked()
        if not IS_VERCEL:
            self._launch_loop()

    def pause(self):
        with self.lock:
            self._load_snapshot_if_serverless()
            if self.status == "running":
                self.status = "paused"
                self.events.append("Simulation paused by user.")
                self._save_snapshot_unlocked()
                return True
            return False

    def resume(self):
        with self.lock:
            self._load_snapshot_if_serverless()
            if self.status == "paused":
                self.status = "running"
                self.events.append("Simulation resumed.")
                self._save_snapshot_unlocked()
                need_thread = (not IS_VERCEL) and (self._thread is None or not self._thread.is_alive())
            else:
                return False
        if need_thread:
            self._launch_loop()
        return True

    def reset(self, agent_records=None, difficulty="Medium", speed=1.0, max_ticks=120):
        with self.lock:
            self._stop_flag = True
        if agent_records:
            self.initialize(agent_records, difficulty=difficulty, speed=speed, max_ticks=max_ticks)
            with self.lock:
                self._save_snapshot_unlocked()
        else:
            with self.lock:
                self.status = "idle"
                self.tick_count = 0
                self.winner = None
                self.events.clear()
                self.events.append("Simulation reset.")
                self._save_snapshot_unlocked()

    def set_speed(self, speed):
        with self.lock:
            self._load_snapshot_if_serverless()
            self.speed = max(0.25, min(5.0, float(speed)))
            self._save_snapshot_unlocked()

    def _launch_loop(self):
        def _runner():
            while True:
                with self.lock:
                    if self._stop_flag or self.status == "completed" or self.status == "idle":
                        break
                    cur_status = self.status
                    cur_speed = self.speed
                if cur_status == "running":
                    self.step_once(collect_training=True, epsilon=0.05)
                time.sleep(max(0.04, 0.22 / max(cur_speed, 0.25)))

        self._thread = threading.Thread(target=_runner, daemon=True)
        self._thread.start()

    def get_state_unlocked(self):
        return {
            "status": self.status,
            "serverless": IS_VERCEL,
            "session_code": self.session_code,
            "difficulty": self.difficulty,
            "speed": self.speed,
            "tick": self.tick_count,
            "max_ticks": self.max_ticks,
            "arena": {"width": ARENA_WIDTH, "height": ARENA_HEIGHT},
            "walls": self.walls,
            "orbs": self.orbs,
            "hazards": self.hazards,
            "winner": self.winner,
            "events": list(self.events)[-10:],
            "agents": [
                {
                    "agent_code": a["agent_code"],
                    "name": a["name"],
                    "color": a["color"],
                    "strategy_profile": a["strategy_profile"],
                    "x": round(a["x"], 1),
                    "y": round(a["y"], 1),
                    "trail": a["trail"],
                    "health": round(a["health"], 1),
                    "alive": a["alive"],
                    "shield_active": a["shield_active"],
                    "attack_flash": a["attack_flash"],
                    "score": round(a["score"], 2),
                    "reward": round(a["reward"], 2),
                    "attacks_landed": a["attacks_landed"],
                    "attacks_attempted": a["attacks_attempted"],
                    "defends": a["defends"],
                    "orbs_collected": a["orbs_collected"],
                    "last_action": a["last_action"],
                    "predicted_action": a["predicted_action"],
                    "prediction_confidence": a["prediction_confidence"],
                    "confidence_band": a["confidence_band"],
                    "prediction_accuracy": round(
                        (a["prediction_hits"] / a["prediction_total"] * 100.0)
                        if a["prediction_total"] > 0
                        else 0.0,
                        1,
                    ),
                    "q_values": a["q_values"],
                }
                for a in self.agents
            ],
        }

    def get_state(self):
        with self.lock:
            self._load_snapshot_if_serverless()
            return self.get_state_unlocked()


# Global active simulation instance for the live Arena page
live_simulation = ArenaSimulation()


def run_training_session(
    episodes=15,
    learning_rate=0.002,
    gamma=0.95,
    batch_size=32,
    hidden_dim=64,
    source="trained",
):
    """
    Runs real multi-agent reinforcement learning (DQN) and LSTM sequential
    behaviour prediction training over N self-play episodes.
    Persists all training metrics into SQLite `training_episodes`.
    """
    episodes = max(3, min(100, int(episodes)))
    batch_size = max(8, min(128, int(batch_size)))
    gamma = max(0.5, min(0.99, float(gamma)))
    learning_rate = max(0.0001, min(0.05, float(learning_rate)))

    if int(hidden_dim) != ml_manager.hidden_dim:
        ml_manager.rebuild_dqn(hidden_dim=int(hidden_dim), lr=learning_rate)
    else:
        ml_manager.dqn_optimizer.lr = learning_rate

    training_sim = ArenaSimulation(persist_matches=False)
    sample_agents = [
        {"agent_code": "T001", "name": "Trainer-Agg", "color": "#1E3A8A", "strategy_profile": "Aggressive"},
        {"agent_code": "T002", "name": "Trainer-Def", "color": "#059669", "strategy_profile": "Defensive"},
        {"agent_code": "T003", "name": "Trainer-Str", "color": "#DC2626", "strategy_profile": "Strategic"},
        {"agent_code": "T004", "name": "Trainer-Adp", "color": "#D97706", "strategy_profile": "Adaptive"},
    ]

    with db_session() as conn:
        row = conn.execute("SELECT COALESCE(MAX(episode_number), 0) AS max_ep, COALESCE(SUM(total_reward), 0) AS cum_r FROM training_episodes").fetchone()
        start_ep = int(row["max_ep"])
        cumulative_reward = float(row["cum_r"])

    episode_logs = []

    for ep_idx in range(1, episodes + 1):
        ep_num = start_ep + ep_idx
        epsilon = max(0.05, 0.35 * (0.90 ** ep_idx))
        training_sim.initialize(sample_agents, difficulty="Medium", speed=1.0, max_ticks=36)

        dqn_losses = []
        for _ in range(36):
            state = training_sim.step_once(collect_training=True, epsilon=epsilon)
            if len(ml_manager.replay_buffer) >= batch_size:
                loss_val = ml_manager.train_dqn_step(batch_size=batch_size, gamma=gamma)
                dqn_losses.append(loss_val)
            if state["status"] == "completed":
                break

        if ep_idx % 4 == 0:
            ml_manager.sync_target_network()

        lstm_metrics = ml_manager.train_lstm_epoch(batch_size=batch_size)
        ep_reward = round(sum(a["reward"] for a in training_sim.agents) / len(training_sim.agents), 2)
        cumulative_reward = round(cumulative_reward + ep_reward, 2)
        avg_dqn_loss = round(sum(dqn_losses) / max(len(dqn_losses), 1), 4) if dqn_losses else lstm_metrics["train_loss"]
        combined_loss = round((avg_dqn_loss * 0.4 + lstm_metrics["train_loss"] * 0.6), 4)

        ts = now_iso()
        with db_session() as conn:
            conn.execute("""
                INSERT INTO training_episodes (
                    episode_number, model_type, total_reward, cumulative_reward,
                    training_loss, validation_loss, accuracy, precision_score,
                    recall_score, f1_score, epsilon, inference_ms, source, created_at
                ) VALUES (?, 'DQN+LSTM', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                ep_num,
                ep_reward,
                cumulative_reward,
                combined_loss,
                lstm_metrics["val_loss"],
                lstm_metrics["accuracy"],
                lstm_metrics["precision"],
                lstm_metrics["recall"],
                lstm_metrics["f1_score"],
                round(epsilon, 4),
                lstm_metrics["inference_ms"],
                source,
                ts,
            ))

        episode_logs.append({
            "episode": ep_num,
            "reward": ep_reward,
            "cumulative_reward": cumulative_reward,
            "training_loss": combined_loss,
            "validation_loss": lstm_metrics["val_loss"],
            "accuracy": lstm_metrics["accuracy"],
            "precision": lstm_metrics["precision"],
            "recall": lstm_metrics["recall"],
            "f1_score": lstm_metrics["f1_score"],
            "epsilon": round(epsilon, 4),
            "inference_ms": lstm_metrics["inference_ms"],
            "source": source,
        })

    ml_manager.is_trained = True
    ml_manager.last_metrics = {
        "accuracy": episode_logs[-1]["accuracy"],
        "precision": episode_logs[-1]["precision"],
        "recall": episode_logs[-1]["recall"],
        "f1_score": episode_logs[-1]["f1_score"],
        "training_loss": episode_logs[-1]["training_loss"],
        "validation_loss": episode_logs[-1]["validation_loss"],
        "inference_ms": episode_logs[-1]["inference_ms"],
        "source": source,
    }
    ml_manager.save_checkpoints()
    return {
        "episodes_trained": episodes,
        "replay_buffer_size": len(ml_manager.replay_buffer),
        "sequence_memory_size": len(ml_manager.sequence_memory),
        "latest_metrics": ml_manager.last_metrics,
        "history": episode_logs,
    }
