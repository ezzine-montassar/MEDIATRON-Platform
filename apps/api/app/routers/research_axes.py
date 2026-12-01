from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..deps import get_db
from ..models import ResearchAxis
from ..schemas_research_axes import ResearchAxisOut

router = APIRouter(prefix="/research-axes", tags=["research-axes"])


@router.get("", response_model=list[ResearchAxisOut])
def list_research_axes(db: Session = Depends(get_db)) -> list[ResearchAxis]:
    """Public, read-only — used by the Members directory's "by research axis"
    filter and the Lab Head's member-editor axis picker. The public
    Research/Projects/Publications pages still render their own hardcoded
    axis list (apps/web/lib/data/axes.ts) rather than this table; wiring
    those up too is a separate, larger change."""
    return list(db.execute(select(ResearchAxis).order_by(ResearchAxis.title)).scalars())
