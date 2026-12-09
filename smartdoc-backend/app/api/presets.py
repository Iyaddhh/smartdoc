"""Owner-only tool presets (FR-11). Settings are strictly validated; passwords are never accepted."""
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.datetime_utils import utc_iso
from app.core.response import ok_response
from app.core.security import get_current_user
from app.db.base import get_db
from app.models.tool_preset import ToolPreset
from app.models.user import User

router = APIRouter(prefix="/api/presets", tags=["Presets"])
MAX_PRESETS_PER_TOOL = 10


class WatermarkSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=200)
    opacity: float = Field(ge=0.1, le=0.8)
    angle: Literal[45, 0, -45]
    color_hex: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")

    @field_validator("text")
    @classmethod
    def strip_text(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Teks watermark wajib diisi.")
        return value


class PresetInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tool: Literal["watermark"]
    name: str = Field(min_length=1, max_length=50)
    settings: WatermarkSettings

    @field_validator("name")
    @classmethod
    def strip_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Nama preset wajib diisi.")
        return value


def preset_data(row):
    return {"id": str(row.id), "tool": row.tool, "name": row.name, "settings": row.settings, "created_at": utc_iso(row.created_at)}


@router.get("")
async def list_presets(tool: Literal["watermark"] = Query("watermark"), user: User = Depends(get_current_user),
                       db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(ToolPreset).where(ToolPreset.user_id == user.id, ToolPreset.tool == tool)
                             .order_by(func.lower(ToolPreset.name), ToolPreset.id))).scalars().all()
    return ok_response(data=[preset_data(row) for row in rows])


@router.post("", status_code=201)
async def create_preset(body: PresetInput, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    # Serialize per account so the count limit holds under concurrent requests.
    await db.execute(select(User.id).where(User.id == user.id).with_for_update())
    count = await db.scalar(select(func.count()).select_from(ToolPreset).where(
        ToolPreset.user_id == user.id, ToolPreset.tool == body.tool))
    if count >= MAX_PRESETS_PER_TOOL:
        raise HTTPException(409, f"Maksimal {MAX_PRESETS_PER_TOOL} preset. Hapus preset lama terlebih dahulu.")
    preset = ToolPreset(id=uuid.uuid4(), user_id=user.id, tool=body.tool, name=body.name,
                        settings=body.settings.model_dump())
    db.add(preset)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Preset dengan nama tersebut sudah ada.") from None
    await db.refresh(preset)
    return ok_response(data=preset_data(preset), message="Preset disimpan.", status_code=201)


@router.delete("/{preset_id}")
async def delete_preset(preset_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    preset = (await db.execute(select(ToolPreset).where(ToolPreset.id == preset_id, ToolPreset.user_id == user.id))).scalar_one_or_none()
    if preset is None:
        raise HTTPException(404, "Preset tidak ditemukan.")
    await db.delete(preset)
    await db.commit()
    return ok_response(message="Preset dihapus.")
