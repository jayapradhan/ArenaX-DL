# ArenaX: Deep Learning-Based Multi-Agent Behaviour Modeling in Competitive Game Environments

A full-stack academic AI research and competitive multi-agent simulation web application built with **React.js, Tailwind CSS, Chart.js, Python Flask, PyTorch (DQN + LSTM), Scikit-learn, NumPy, Pandas, and SQLite**.

## Project Structure

- `backend/`
  - `app.py` — Flask REST API server & CORS/validation handlers
  - `database.py` — SQLite schema & persistence helpers (6 relational tables)
  - `ml_models.py` — PyTorch Deep Q-Network (DQN), Experience Replay, and LSTM Behaviour Predictor
  - `simulation_engine.py` — 2D competitive arena engine & self-play training loop
  - `seed_data.py` — Initial agents, 6-episode baseline bootstrap, and demo match records
  - `requirements.txt` — Python package list
- `frontend/`
  - `index.html` — React 18, Tailwind CSS, Chart.js 4, Babel Standalone
  - `styles.css` — Pure white, dark navy, and light blue dashboard styling
  - `src/api.js` — Backend API client
  - `src/components/` — Reusable UI, Chart.js, Tooltip, Toast, Navbar, and Footer components
  - `src/pages/` — All 8 pages (Home, Dashboard, Simulation, Deep Learning, Behaviour, Match History, Model Performance, About)

## Quick Start

1. Install backend dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
2. Start the backend server (Port `5000`):
   ```bash
   python backend/app.py
   ```
3. Start the frontend server (Port `3000`):
   ```bash
   cd frontend
   python -m http.server 3000 --bind 127.0.0.1
   ```
4. Open `http://127.0.0.1:3000` in your browser.
