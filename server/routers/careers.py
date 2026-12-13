"""Career persistence & lifecycle endpoints."""

from typing import Dict, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from core.career_factory import create_career
from core.database import SAVES_DIR, close_career_db, get_career_db, list_career_saves

router = APIRouter(prefix="/careers", tags=["careers"])


class CreateCareerRequest(BaseModel):
    name: str = "New Career"
    clubName: str
    managerFirstName: str
    managerLastName: str
    managerNationality: str = "England"
    preferredFormation: str = "4-3-3"
    tacticalStyle: str = "Balanced"
    coachingLicense: str = "Continental Pro"
    managerAttributes: Optional[Dict[str, int]] = None
    seed: Optional[int] = None


@router.get("")
async def get_careers():
    return {"careers": list_career_saves()}


@router.post("")
async def create_new_career(req: CreateCareerRequest):
    try:
        summary = create_career(
            name=req.name,
            user_club_name=req.clubName,
            manager_first_name=req.managerFirstName,
            manager_last_name=req.managerLastName,
            manager_nationality=req.managerNationality,
            preferred_formation=req.preferredFormation,
            tactical_style=req.tacticalStyle,
            coaching_license=req.coachingLicense,
            manager_attributes=req.managerAttributes,
            seed=req.seed,
        )
        return summary
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{career_id}")
async def get_career_overview(career_id: str):
    try:
        db = get_career_db(career_id)
        meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        if not meta:
            raise HTTPException(status_code=404, detail="Career not found")
        club = db.fetch_one("SELECT * FROM clubs WHERE id = ?", (meta["user_club_id"],))
        manager = db.fetch_one("SELECT * FROM managers WHERE id = ?", (meta["user_manager_id"],))
        next_fix = db.fetch_one(
            """SELECT f.*, hc.name as home_club_name, ac.name as away_club_name, c.name as competition_name
               FROM fixtures f
               JOIN clubs hc ON hc.id = f.home_club_id
               JOIN clubs ac ON ac.id = f.away_club_id
               LEFT JOIN competitions c ON c.id = f.competition_id
               WHERE (f.home_club_id = ? OR f.away_club_id = ?) AND f.status = 'scheduled'
               ORDER BY f.date ASC LIMIT 1""",
            (meta["user_club_id"], meta["user_club_id"]),
        )
        return {
            "meta": meta,
            "club": club,
            "manager": manager,
            "nextFixture": next_fix,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{career_id}")
async def delete_career(career_id: str):
    close_career_db(career_id)
    db_file = SAVES_DIR / f"{career_id}.db"
    if db_file.exists():
        db_file.unlink()
    return {"deleted": career_id}
