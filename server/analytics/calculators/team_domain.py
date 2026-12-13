"""Domain 1: Team Overall Performance, Streaks, Form, Expected Performance & Venue Splits."""

from typing import Any, Dict, List, Optional
from analytics.advanced_models import compute_xpts
from core.database import CareerDatabase


def compute_team_domain(db: CareerDatabase, club_id: str, season_id: Optional[str] = None, venue: str = "all") -> Dict[str, Any]:
    meta = db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
    sid = season_id or (meta["current_season"] if meta else "2024/25")

    if venue == "home":
        where_club = "m.home_club_id = ?"
        params = (club_id, sid)
    elif venue == "away":
        where_club = "m.away_club_id = ?"
        params = (club_id, sid)
    elif venue == "neutral":
        where_club = "(m.home_club_id = ? OR m.away_club_id = ?) AND f.venue_type = 'neutral'"
        params = (club_id, club_id, sid)
    else:
        where_club = "(m.home_club_id = ? OR m.away_club_id = ?)"
        params = (club_id, club_id, sid)

    matches = db.fetch_all(
        f"""SELECT m.*, f.date, f.competition_id, f.venue_type
            FROM matches m JOIN fixtures f ON f.id = m.fixture_id
            WHERE {where_club} AND f.season_id = ?
            ORDER BY f.date ASC""",
        params,
    )

    played = len(matches)
    wins = draws = losses = gf = ga = cs = failed_to_score = 0
    comebacks = won_conceding_first = lost_scoring_first = pts_dropped = pts_gained = 0
    xg_for = xg_ag = poss_sum = xpts_sum = 0.0
    cur_win = cur_unbeaten = cur_loss = 0
    max_win = max_unbeaten = max_loss = 0
    form_list: List[str] = []
    match_ids: List[str] = []

    for m in matches:
        match_ids.append(m["id"])
        is_home = m["home_club_id"] == club_id
        sc_f = int(m["home_score"] if is_home else m["away_score"])
        sc_a = int(m["away_score"] if is_home else m["home_score"])
        m_xg = float(m["home_xg"] if is_home else m["away_xg"])
        m_xga = float(m["away_xg"] if is_home else m["home_xg"])
        m_poss = float(m["home_possession"] if is_home else m["away_possession"])

        gf += sc_f
        ga += sc_a
        xg_for += m_xg
        xg_ag += m_xga
        poss_sum += m_poss
        xp = compute_xpts(m_xg, m_xga)
        xpts_sum += xp["homeXPTS"]

        if sc_f == 0:
            failed_to_score += 1
        if sc_a == 0:
            cs += 1

        if sc_f > sc_a:
            wins += 1
            form_list.append("W")
            cur_win += 1
            cur_unbeaten += 1
            cur_loss = 0
        elif sc_f == sc_a:
            draws += 1
            form_list.append("D")
            cur_win = 0
            cur_unbeaten += 1
            cur_loss = 0
        else:
            losses += 1
            form_list.append("L")
            cur_win = 0
            cur_unbeaten = 0
            cur_loss += 1

        max_win = max(max_win, cur_win)
        max_unbeaten = max(max_unbeaten, cur_unbeaten)
        max_loss = max(max_loss, cur_loss)

        # Check first goal from match_events to derive comebacks & points dropped/gained
        first_goal = db.fetch_one(
            "SELECT team_id FROM match_events WHERE match_id = ? AND event_type = 'shot' AND outcome = 'goal' ORDER BY minute ASC LIMIT 1",
            (m["id"],),
        )
        if first_goal:
            scored_first = first_goal["team_id"] == club_id
            if not scored_first and sc_f > sc_a:
                comebacks += 1
                won_conceding_first += 1
                pts_gained += 3
            elif not scored_first and sc_f == sc_a:
                pts_gained += 1
            elif scored_first and sc_f < sc_a:
                lost_scoring_first += 1
                pts_dropped += 3
            elif scored_first and sc_f == sc_a:
                pts_dropped += 2

    points = wins * 3 + draws
    avg_rating_row = None
    shots_for = shots_ag = big_chances = big_conceded = big_missed = pen_xg = 0
    if match_ids:
        ph = ",".join("?" for _ in match_ids)
        avg_rating_row = db.fetch_one(
            f"SELECT AVG(rating) as r FROM match_player_stats WHERE match_id IN ({ph}) AND club_id = ?",
            tuple(match_ids + [club_id]),
        )
        sh_rows = db.fetch_all(
            f"SELECT team_id, outcome, xg, subtype FROM match_events WHERE match_id IN ({ph}) AND event_type = 'shot'",
            tuple(match_ids),
        )
        for sr in sh_rows:
            is_t = sr["team_id"] == club_id
            is_big = float(sr["xg"]) >= 0.30
            if is_t:
                shots_for += 1
                if sr["subtype"] == "penalty":
                    pen_xg += float(sr["xg"])
                if is_big:
                    big_chances += 1
                    if sr["outcome"] != "goal":
                        big_missed += 1
            else:
                shots_ag += 1
                if is_big:
                    big_conceded += 1

    return {
        "overall": {
            "matchesPlayed": played,
            "wins": wins,
            "draws": draws,
            "losses": losses,
            "winPct": round((wins / max(1, played)) * 100, 1),
            "drawPct": round((draws / max(1, played)) * 100, 1),
            "lossPct": round((losses / max(1, played)) * 100, 1),
            "points": points,
            "pointsPerMatch": round(points / max(1, played), 2),
            "goalsScored": gf,
            "goalsConceded": ga,
            "goalDifference": gf - ga,
            "goalsPerMatch": round(gf / max(1, played), 2),
            "goalsConcededPerMatch": round(ga / max(1, played), 2),
            "cleanSheets": cs,
            "cleanSheetPct": round((cs / max(1, played)) * 100, 1),
            "matchesWithoutScoring": failed_to_score,
            "comebacks": comebacks,
            "wonAfterConcedingFirst": won_conceding_first,
            "lostAfterScoringFirst": lost_scoring_first,
            "pointsDroppedFromWinning": pts_dropped,
            "pointsGainedFromLosing": pts_gained,
            "avgMatchRating": round(float(avg_rating_row["r"]), 2) if avg_rating_row and avg_rating_row["r"] else 0.0,
            "formLast5": "".join(form_list[-5:]),
            "formLast10": "".join(form_list[-10:]),
            "longestWinStreak": max_win,
            "longestUnbeatenStreak": max_unbeaten,
            "longestLossStreak": max_loss,
            "avgPossession": round(poss_sum / max(1, played), 1),
        },
        "expected": {
            "xg": round(xg_for, 2),
            "xga": round(xg_ag, 2),
            "xgd": round(xg_for - xg_ag, 2),
            "xgPerMatch": round(xg_for / max(1, played), 2),
            "xgaPerMatch": round(xg_ag / max(1, played), 2),
            "xgdPerMatch": round((xg_for - xg_ag) / max(1, played), 2),
            "npxg": round(max(0.0, xg_for - pen_xg), 2),
            "npxga": round(xg_ag, 2),
            "xpts": round(xpts_sum, 2),
            "goalsMinusXG": round(gf - xg_for, 2),
            "goalsConcededMinusXGA": round(ga - xg_ag, 2),
            "gdMinusXGD": round((gf - ga) - (xg_for - xg_ag), 2),
            "avgXGPerShot": round(xg_for / max(1, shots_for), 3),
            "avgXGAPerShot": round(xg_ag / max(1, shots_ag), 3),
            "bigChancesCreated": big_chances,
            "bigChancesConceded": big_conceded,
            "bigChancesMissed": big_missed,
            "chanceConversionRate": round((gf / max(1, big_chances)) * 100, 1) if big_chances else 0.0,
            "shotConversionRate": round((gf / max(1, shots_for)) * 100, 1),
        },
        "venue": venue,
        "matchIds": match_ids,
    }
