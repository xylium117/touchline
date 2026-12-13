"""Domains 12, 14, 15, 16: Leaderboards, Development, Squad/Transfer ROI & All-Time Records."""

import json
import math
from typing import Any, Dict, List
from core.database import CareerDatabase


def compute_competition_leaderboards(db: CareerDatabase, competition_id: str, season_id: str) -> Dict[str, Any]:
    team_leaders = db.fetch_all(
        """SELECT ls.club_id, c.name as club_name, ls.points, ls.won, ls.gf, ls.ga,
                  COALESCE(SUM(mps.shots), 0) as shots, COALESCE(SUM(mps.shots_on_target), 0) as sot,
                  COALESCE(SUM(mps.tackles), 0) as tackles, COALESCE(SUM(mps.interceptions), 0) as interceptions,
                  ROUND(COALESCE(SUM(mps.xg), 0), 2) as xg
           FROM league_standings ls
           JOIN clubs c ON c.id = ls.club_id
           LEFT JOIN match_player_stats mps ON mps.club_id = ls.club_id AND mps.competition_id = ls.competition_id AND mps.season_id = ls.season_id
           WHERE ls.competition_id = ? AND ls.season_id = ?
           GROUP BY ls.club_id
           ORDER BY ls.points DESC""",
        (competition_id, season_id),
    )

    player_leaders = db.fetch_all(
        """SELECT player_id, player_name, club_id, position,
                  SUM(minutes) as minutes, SUM(goals) as goals, SUM(assists) as assists,
                  ROUND(SUM(xg), 2) as xg, ROUND(SUM(xa), 2) as xa,
                  ROUND(SUM(xg + xa), 2) as xg_plus_xa,
                  SUM(shots) as shots, SUM(shots_on_target) as sot,
                  SUM(key_passes) as key_passes, SUM(progressive_passes) as progressive_passes,
                  SUM(progressive_carries) as progressive_carries,
                  SUM(tackles) as tackles, SUM(interceptions) as interceptions,
                  SUM(saves) as saves, ROUND(AVG(rating), 2) as avg_rating
           FROM match_player_stats
           WHERE competition_id = ? AND season_id = ?
           GROUP BY player_id
           ORDER BY goals DESC, xg DESC LIMIT 30""",
        (competition_id, season_id),
    )
    return {"teamLeaders": team_leaders, "playerLeaders": player_leaders}


def compute_club_operations_analytics(db: CareerDatabase, club_id: str) -> Dict[str, Any]:
    players = db.fetch_all("SELECT * FROM players WHERE club_id = ? AND retired = 0", (club_id,))
    club = db.fetch_one("SELECT nation, balance, transfer_budget, wage_budget FROM clubs WHERE id = ?", (club_id,))
    nation = club["nation"] if club else "England"

    n = len(players)
    avg_age = round(sum(int(p["age"]) for p in players) / max(1, n), 1)
    avg_ovr = round(sum(int(p["overall"]) for p in players) / max(1, n), 1)
    avg_pot = round(sum(int(p["potential"]) for p in players) / max(1, n), 1)
    tot_val = sum(int(p["value"]) for p in players)
    tot_wages = sum(int(p["wage"]) for p in players)
    homegrown = sum(1 for p in players if p["nationality"] == nation)
    youth_grads = sum(1 for p in players if p.get("is_youth"))

    # Transfer ROI
    transfers = db.fetch_all(
        "SELECT * FROM transfers WHERE status = 'completed' AND (to_club_id = ? OR from_club_id = ?)",
        (club_id, club_id),
    )
    spent = sum(int(t["fee"]) for t in transfers if t["to_club_id"] == club_id)
    received = sum(int(t["fee"]) for t in transfers if t["from_club_id"] == club_id)
    buys = [t for t in transfers if t["to_club_id"] == club_id and t["fee"] > 0]
    sales = [t for t in transfers if t["from_club_id"] == club_id and t["fee"] > 0]

    return {
        "squadComposition": {
            "squadSize": n,
            "avgAge": avg_age,
            "avgOverall": avg_ovr,
            "avgPotential": avg_pot,
            "totalValue": tot_val,
            "totalWeeklyWages": tot_wages,
            "avgWage": int(tot_wages / max(1, n)),
            "homegrownPlayers": homegrown,
            "foreignPlayers": n - homegrown,
            "academyGraduates": youth_grads,
        },
        "transferPerformance": {
            "transferSpending": spent,
            "transferIncome": received,
            "netTransferSpend": spent - received,
            "avgPurchasePrice": int(spent / max(1, len(buys))),
            "avgSalePrice": int(received / max(1, len(sales))),
            "completedDeals": len(transfers),
        },
    }


def compute_all_time_records(db: CareerDatabase) -> Dict[str, Any]:
    all_time_players = db.fetch_all(
        """SELECT player_id, player_name,
                  COUNT(*) as appearances, SUM(minutes) as minutes,
                  SUM(goals) as goals, SUM(assists) as assists,
                  ROUND(SUM(xg), 2) as xg, ROUND(SUM(xa), 2) as xa,
                  ROUND(AVG(rating), 2) as avg_rating
           FROM match_player_stats
           GROUP BY player_id
           ORDER BY goals DESC, xg DESC LIMIT 20"""
    )
    highest_scoring_match = db.fetch_one(
        """SELECT m.id, hc.name as home_name, ac.name as away_name, m.home_score, m.away_score,
                  (m.home_score + m.away_score) as total_goals
           FROM matches m
           JOIN clubs hc ON hc.id = m.home_club_id
           JOIN clubs ac ON ac.id = m.away_club_id
           ORDER BY total_goals DESC LIMIT 1"""
    )
    season_records = db.fetch_all("SELECT * FROM historical_records ORDER BY season_id DESC LIMIT 30")
    return {
        "allTimePlayers": all_time_players,
        "highestScoringMatch": highest_scoring_match,
        "seasonRecords": season_records,
    }
