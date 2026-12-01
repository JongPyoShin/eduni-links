from __future__ import annotations

import base64
import hashlib
import json
import binascii
from datetime import date
from datetime import timedelta
from pathlib import Path
import os
import re
import unicodedata
import uuid
from typing import Any

from fastapi import Body, Query, Request
from fastapi.responses import HTMLResponse, JSONResponse, Response
from nicegui import app

from .database import DATA_DIR, default_child_profile_id, utc_now
from .ai.companion import inject_companion_assets
from .reading_storage import (
    check_reading_storage,
    ensure_reading_journal_schema,
    reading_database_connection,
    reading_uses_postgres,
)
from .reading_covers import CoverLookupUnavailable, CoverNotFound, download_cover, search_open_library


READING_STATIC_DIR = Path(__file__).resolve().parent / "static_games"
READING_HTML = READING_STATIC_DIR / "eduni_reading_journal.html"
BLOG_WRITING_GUIDE_HTML = READING_STATIC_DIR / "eduni_reading_blog_guide.html"
READING_DATA_DIR = Path(os.environ.get("EDUNI_READING_DATA_DIR") or (DATA_DIR / "reading_journal"))
READING_MEDIA_DIR = READING_DATA_DIR / "covers"
READING_MEDIA_DIR.mkdir(parents=True, exist_ok=True)

# NiceGUI/FastAPI can safely serve the local, generated cover images from the same
# family server. Only generated filenames are persisted in the database.
app.add_static_files("/reading-media", READING_MEDIA_DIR)

READING_MODES = {"alone", "together", "read_aloud"}
READING_RECORD_STATUSES = {"draft", "completed"}
IMAGE_LIMIT_BYTES = 4 * 1024 * 1024
BLOG_TONES = {"family", "plain", "child", "book"}
BLOG_NOTE_LIMIT = 4000
BLOG_WRITING_GUIDE_LIMIT = 4000
TEXT_LIMITS = {
    "title": 160,
    "author": 120,
    "child_comment": 1500,
    "favorite_part": 1500,
    "parent_note": 2500,
}

def _clean_text(value: object, field: str) -> str:
    text = str(value or "").strip()
    limit = TEXT_LIMITS[field]
    if len(text) > limit:
        raise ValueError(f"{field} is too long")
    return text


def _validate_read_date(value: object) -> str:
    text = str(value or "").strip()
    if not text:
        return date.today().isoformat()
    try:
        parsed = date.fromisoformat(text)
    except ValueError as exc:
        raise ValueError("read_date must be YYYY-MM-DD") from exc
    return parsed.isoformat()


def _validate_rating(value: object) -> int:
    try:
        rating = int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError("rating must be an integer") from exc
    if rating < 1 or rating > 5:
        raise ValueError("rating must be between 1 and 5")
    return rating


def _validate_reading_mode(value: object) -> str:
    mode = str(value or "together").strip()
    if mode not in READING_MODES:
        raise ValueError("invalid reading_mode")
    return mode


def _validate_record_status(value: object, default: str = "draft") -> str:
    status = str(default if value is None else value).strip()
    if status not in READING_RECORD_STATUSES:
        raise ValueError("invalid status")
    return status


def _decode_cover_data_url(data_url: str) -> tuple[bytes, str]:
    match = re.fullmatch(
        r"data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)",
        data_url,
    )
    if match is None:
        raise ValueError("cover image must be jpeg, png, or webp")
    subtype = match.group(1)
    try:
        raw = base64.b64decode(match.group(2), validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("cover image is not valid base64") from exc
    if not raw:
        raise ValueError("cover image is empty")
    if len(raw) > IMAGE_LIMIT_BYTES:
        raise ValueError("cover image is too large")

    if subtype in {"jpeg", "jpg"}:
        if not raw.startswith(b"\xff\xd8\xff"):
            raise ValueError("invalid jpeg image")
        extension = "jpg"
    elif subtype == "png":
        if not raw.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError("invalid png image")
        extension = "png"
    else:
        if len(raw) < 12 or raw[:4] != b"RIFF" or raw[8:12] != b"WEBP":
            raise ValueError("invalid webp image")
        extension = "webp"

    return raw, extension


def save_cover_data_url(data_url: str | None, media_dir: Path = READING_MEDIA_DIR) -> str | None:
    if not data_url:
        return None
    raw, extension = _decode_cover_data_url(data_url)
    media_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}.{extension}"
    final_path = media_dir / filename
    temp_path = media_dir / f".{filename}.tmp"
    temp_path.write_bytes(raw)
    temp_path.replace(final_path)
    return filename


def _reading_hashtags(value: object) -> str:
    if not isinstance(value, str) or len(value) > 200:
        raise ValueError("hashtags must be at most 200 characters")
    tags = dict.fromkeys(" ".join(part.split()).lower() for part in value.split("#"))
    words = [tag for tag in tags if tag]
    return "#" + "#".join(words) + "#" if words else ""


def create_reading_record(
    payload: dict[str, Any],
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
    media_dir: Path = READING_MEDIA_DIR,
) -> dict[str, Any]:
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)

    title = _clean_text(payload.get("title"), "title")
    if not title:
        raise ValueError("title is required")

    author = _clean_text(payload.get("author"), "author")
    read_date = _validate_read_date(payload.get("read_date"))
    reading_mode = _validate_reading_mode(payload.get("reading_mode"))
    rating = _validate_rating(payload.get("rating", 4))
    child_comment = _clean_text(payload.get("child_comment"), "child_comment")
    favorite_part = _clean_text(payload.get("favorite_part"), "favorite_part")
    hashtags = _reading_hashtags(payload["hashtags"]) if "hashtags" in payload else None
    parent_note = _clean_text(payload.get("parent_note"), "parent_note")
    _validate_record_status(payload.get("status"), "draft")
    # Attachments are uploaded after the record is created, so completion is
    # only allowed by a later update after a photo has persisted.
    status = "draft"

    cover_filename = save_cover_data_url(payload.get("cover_data_url"), media_dir)
    created_at = utc_now()

    try:
        with reading_database_connection(path) as conn:
            insert_sql = """
                INSERT INTO reading_record (
                    child_profile_id, title, author, read_date, reading_mode, rating,
                    child_comment, favorite_part, parent_note, status, cover_filename, created_at, hashtags
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """
            if reading_uses_postgres(path):
                insert_sql += " RETURNING id"
            cursor = conn.execute(
                insert_sql,
                (
                    profile_id,
                    title,
                    author,
                    read_date,
                    reading_mode,
                    rating,
                    child_comment,
                    favorite_part,
                    parent_note,
                    status,
                    cover_filename,
                    created_at,
                    hashtags or '',
                ),
            )
            if reading_uses_postgres(path):
                row = cursor.fetchone()
                if row is None:
                    raise RuntimeError("PostgreSQL did not return reading_record id")
                record_id = int(row[0])
            else:
                record_id = int(cursor.lastrowid)
    except Exception:
        if cover_filename:
            (media_dir / cover_filename).unlink(missing_ok=True)
        raise

    return get_reading_record(record_id, path, child_profile_id=profile_id)


def reading_record_from_row(row: tuple[Any, ...]) -> dict[str, Any]:
    cover_filename = str(row[10]) if row[10] else None
    has_blog_settings = len(row) == 14 or len(row) >= 15
    return {
        "id": int(row[0]),
        "child_profile_id": int(row[1]),
        "title": str(row[2]),
        "author": str(row[3]),
        "read_date": str(row[4]),
        "reading_mode": str(row[5]),
        "rating": int(row[6]),
        "child_comment": str(row[7]),
        "favorite_part": str(row[8]),
        "parent_note": str(row[9]),
        "blog_note": str(row[12]) if has_blog_settings else "",
        "blog_tone": str(row[13]) if has_blog_settings else "family",
        "status": str(row[14]) if len(row) >= 15 else (str(row[12]) if len(row) == 13 else "completed"),
        "cover_filename": cover_filename,
        "cover_url": f"/reading-media/{cover_filename}" if cover_filename else None,
        "created_at": str(row[11]),
        "hashtags": str(row[15]).rstrip("#") if len(row) >= 16 else "",
    }


def get_reading_record(
    record_id: int,
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
) -> dict[str, Any]:
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    with reading_database_connection(path) as conn:
        row = conn.execute(
            """
            SELECT id, child_profile_id, title, author, read_date, reading_mode, rating,
                   child_comment, favorite_part, parent_note, cover_filename, created_at, blog_note, blog_tone, status, hashtags
              FROM reading_record
             WHERE id = ? AND child_profile_id = ?
            """,
            (record_id, profile_id),
        ).fetchone()
    if row is None:
        raise KeyError(record_id)
    return reading_record_from_row(row)



def blog_settings_revision(blog_note: str, blog_tone: str) -> str:
    canonical = json.dumps({"blog_note": blog_note, "blog_tone": blog_tone}, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def get_reading_blog_settings(record_id: int, path: Path | None = None, *, child_profile_id: int | None = None) -> dict[str, str]:
    record = get_reading_record(record_id, path, child_profile_id=child_profile_id)
    note, tone = record["blog_note"], record["blog_tone"]
    return {"blog_note": note, "blog_tone": tone, "source_revision": blog_settings_revision(note, tone)}


def update_reading_blog_settings(record_id: int, payload: dict[str, Any], path: Path | None = None, *, child_profile_id: int | None = None) -> dict[str, str]:
    if set(payload) != {"blog_note", "blog_tone"}:
        raise ValueError("invalid blog settings")
    note, tone = payload.get("blog_note"), payload.get("blog_tone")
    if not isinstance(note, str) or len(note) > BLOG_NOTE_LIMIT:
        raise ValueError("blog_note must be at most 4000 characters")
    if not isinstance(tone, str) or tone not in BLOG_TONES:
        raise ValueError("invalid blog_tone")
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    with reading_database_connection(path) as conn:
        cursor = conn.execute(
            "UPDATE reading_record SET blog_note = ?, blog_tone = ? WHERE id = ? AND child_profile_id = ?",
            (note.strip(), tone, record_id, profile_id),
        )
        if cursor.rowcount != 1:
            raise KeyError(record_id)
    return get_reading_blog_settings(record_id, path, child_profile_id=profile_id)


def blog_writing_guide_revision(writing_guide: str) -> str:
    return hashlib.sha256(writing_guide.encode("utf-8")).hexdigest()


def get_blog_writing_guide(path: Path | None = None) -> dict[str, str]:
    ensure_reading_journal_schema(path)
    with reading_database_connection(path) as conn:
        row = conn.execute(
            "SELECT writing_guide FROM reading_blog_preferences WHERE id = 1"
        ).fetchone()
    writing_guide = str(row[0]) if row else ""
    return {"writing_guide": writing_guide, "revision": blog_writing_guide_revision(writing_guide)}


def update_blog_writing_guide(payload: dict[str, Any], path: Path | None = None) -> dict[str, str]:
    if set(payload) != {"writing_guide"}:
        raise ValueError("invalid blog writing guide")
    writing_guide = payload.get("writing_guide")
    if not isinstance(writing_guide, str) or len(writing_guide) > BLOG_WRITING_GUIDE_LIMIT:
        raise ValueError("writing_guide must be at most 4000 characters")
    writing_guide = writing_guide.strip()
    ensure_reading_journal_schema(path)
    with reading_database_connection(path) as conn:
        conn.execute(
            "INSERT INTO reading_blog_preferences (id, writing_guide, updated_at) VALUES (1, ?, ?) "
            "ON CONFLICT (id) DO UPDATE SET writing_guide = excluded.writing_guide, updated_at = excluded.updated_at",
            (writing_guide, utc_now()),
        )
    return get_blog_writing_guide(path)


def _validate_optional_read_date(value: object | None, field: str) -> str | None:
    text = str(value or "").strip()
    if not text:
        return None
    try:
        return date.fromisoformat(text).isoformat()
    except ValueError as exc:
        raise ValueError(f"{field} must be YYYY-MM-DD") from exc


def _validate_summary_month(value: object | None) -> str:
    text = str(value or "").strip()
    if not text:
        return date.today().strftime("%Y-%m")
    if not re.fullmatch(r"\d{4}-\d{2}", text):
        raise ValueError("month must be YYYY-MM")
    try:
        date.fromisoformat(text + "-01")
    except ValueError as exc:
        raise ValueError("month must be YYYY-MM") from exc
    return text


def _reading_search_where(
    *,
    profile_id: int,
    query: str = "",
    date_from: str | None = None,
    date_to: str | None = None,
    reading_mode: str | None = None,
    rating: int | None = None,
    search_parent_note: bool = True,
) -> tuple[str, list[Any]]:
    clauses = ["child_profile_id = ?"]
    parameters: list[Any] = [profile_id]

    normalized_query = query.strip()
    if normalized_query.startswith("#"):
        for tag in filter(None, _reading_hashtags(normalized_query).split("#")):
            tag = tag.replace("!", "!!").replace("%", "!%").replace("_", "!_")
            clauses.append("hashtags LIKE ? ESCAPE '!'")
            parameters.append(f"%#{tag}#%")
    elif normalized_query:
        if len(normalized_query) > 200:
            raise ValueError("q is too long")
        like_value = f"%{normalized_query.lower()}%"
        searchable_columns = [
            "LOWER(title) LIKE ?",
            "LOWER(author) LIKE ?",
            "LOWER(child_comment) LIKE ?",
            "LOWER(favorite_part) LIKE ?",
        ]
        if search_parent_note:
            searchable_columns.append("LOWER(parent_note) LIKE ?")
        clauses.append("(" + " OR ".join(searchable_columns) + ")")
        parameters.extend([like_value] * len(searchable_columns))

    normalized_from = _validate_optional_read_date(date_from, "date_from")
    normalized_to = _validate_optional_read_date(date_to, "date_to")
    if normalized_from and normalized_to and normalized_from > normalized_to:
        raise ValueError("date_from must be on or before date_to")
    if normalized_from:
        clauses.append("read_date >= ?")
        parameters.append(normalized_from)
    if normalized_to:
        clauses.append("read_date <= ?")
        parameters.append(normalized_to)

    if reading_mode:
        mode = _validate_reading_mode(reading_mode)
        clauses.append("reading_mode = ?")
        parameters.append(mode)

    if rating is not None:
        normalized_rating = _validate_rating(rating)
        clauses.append("rating = ?")
        parameters.append(normalized_rating)

    return " AND ".join(clauses), parameters


def search_reading_records(
    limit: int = 24,
    offset: int = 0,
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
    query: str = "",
    date_from: str | None = None,
    date_to: str | None = None,
    reading_mode: str | None = None,
    rating: int | None = None,
    search_parent_note: bool = True,
) -> tuple[list[dict[str, Any]], int]:
    if limit < 1 or limit > 500:
        raise ValueError("limit must be between 1 and 500")
    if offset < 0:
        raise ValueError("offset must be non-negative")
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    where_sql, parameters = _reading_search_where(
        profile_id=profile_id,
        query=query,
        date_from=date_from,
        date_to=date_to,
        reading_mode=reading_mode,
        rating=rating,
        search_parent_note=search_parent_note,
    )
    with reading_database_connection(path) as conn:
        total_row = conn.execute(
            f"SELECT COUNT(*) FROM reading_record WHERE {where_sql}",
            parameters,
        ).fetchone()
        rows = conn.execute(
            f"""
             SELECT id, child_profile_id, title, author, read_date, reading_mode, rating,
                    child_comment, favorite_part, parent_note, cover_filename, created_at, blog_note, blog_tone, status, hashtags
              FROM reading_record
             WHERE {where_sql}
             ORDER BY read_date DESC, id DESC
             LIMIT ? OFFSET ?
            """,
            [*parameters, limit, offset],
        ).fetchall()
    total = int(total_row[0]) if total_row is not None else 0
    return [reading_record_from_row(row) for row in rows], total


def _reading_book_key(title: object, author: object) -> tuple[str, str]:
    def normalize(value: object) -> str:
        return " ".join(unicodedata.normalize("NFKC", str(value or "")).split()).casefold()

    return normalize(title), normalize(author)


def search_reading_book_groups(
    limit: int = 24,
    offset: int = 0,
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
    query: str = "",
    date_from: str | None = None,
    date_to: str | None = None,
    reading_mode: str | None = None,
    rating: int | None = None,
) -> tuple[list[dict[str, Any]], int]:
    """Paginate shelf cards by normalized book identity, not reading events."""
    if limit < 1 or limit > 100:
        raise ValueError("limit must be between 1 and 100")
    if offset < 0:
        raise ValueError("offset must be non-negative")
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    where_sql, parameters = _reading_search_where(
        profile_id=profile_id,
        query=query,
        date_from=date_from,
        date_to=date_to,
        reading_mode=reading_mode,
        rating=rating,
    )
    columns = "id, child_profile_id, title, author, read_date, reading_mode, rating, child_comment, favorite_part, parent_note, cover_filename, created_at, blog_note, blog_tone, status, hashtags"
    with reading_database_connection(path) as conn:
        matching_rows = conn.execute(
            f"SELECT {columns} FROM reading_record WHERE {where_sql} ORDER BY read_date DESC, id DESC",
            parameters,
        ).fetchall()
        all_rows = conn.execute(
            f"SELECT {columns} FROM reading_record WHERE child_profile_id = ? ORDER BY read_date DESC, id DESC",
            (profile_id,),
        ).fetchall()

    counts: dict[tuple[str, str], int] = {}
    latest_covers: dict[tuple[str, str], str | None] = {}
    for row in all_rows:
        key = _reading_book_key(row[2], row[3])
        if row[12] == "completed":
            counts[key] = counts.get(key, 0) + 1
        if key not in latest_covers or (not latest_covers[key] and row[10]):
            latest_covers[key] = str(row[10]) if row[10] else None

    grouped: dict[tuple[str, str], dict[str, Any]] = {}
    for row in matching_rows:
        key = _reading_book_key(row[2], row[3])
        if key not in grouped:
            book = reading_record_from_row(row)
            cover_filename = latest_covers.get(key)
            book["cover_filename"] = cover_filename
            book["cover_url"] = f"/reading-media/{cover_filename}" if cover_filename else None
            book["repeat_count"] = counts.get(key, 1)
            grouped[key] = book

    books = list(grouped.values())
    return books[offset:offset + limit], len(books)


def reading_book_history(
    title: str,
    author: str = "",
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
) -> tuple[list[dict[str, Any]], int]:
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    wanted = _reading_book_key(title, author)
    if not wanted[0]:
        raise ValueError("title is required")
    with reading_database_connection(path) as conn:
        rows = conn.execute(
             """SELECT id, child_profile_id, title, author, read_date, reading_mode, rating,
                       child_comment, favorite_part, parent_note, cover_filename, created_at, blog_note, blog_tone, status, hashtags
                 FROM reading_record WHERE child_profile_id = ? ORDER BY read_date DESC, id DESC""",
            (profile_id,),
        ).fetchall()
    entries = [reading_record_from_row(row) for row in rows if _reading_book_key(row[2], row[3]) == wanted]
    return entries, sum(entry["status"] == "completed" for entry in entries)


def reading_record_summary(
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
    month: str | None = None,
) -> dict[str, int]:
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    summary_month = _validate_summary_month(month)
    with reading_database_connection(path) as conn:
        row = conn.execute(
            """
            SELECT COUNT(*),
                   SUM(CASE WHEN status = 'completed' AND SUBSTR(read_date, 1, 7) = ? THEN 1 ELSE 0 END),
                   SUM(CASE WHEN status = 'completed' AND rating >= 5 THEN 1 ELSE 0 END)
              FROM reading_record
             WHERE child_profile_id = ?
            """,
            (summary_month, profile_id),
        ).fetchone()
    if row is None:
        return {"total": 0, "month": 0, "favorite": 0}
    return {
        "total": int(row[0] or 0),
        "month": int(row[1] or 0),
        "favorite": int(row[2] or 0),
    }


def reading_monthly_summary(
    month: str | None = None,
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
) -> dict[str, Any]:
    selected = _validate_summary_month(month)
    year, month_number = map(int, selected.split("-"))
    start = date(year, month_number, 1)
    next_start = date(year + 1, 1, 1) if month_number == 12 else date(year, month_number + 1, 1)
    previous_start = date(year - 1, 12, 1) if month_number == 1 else date(year, month_number - 1, 1)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    ensure_reading_journal_schema(path)
    with reading_database_connection(path) as conn:
        row = conn.execute(
            """SELECT COUNT(*), COUNT(DISTINCT LOWER(TRIM(title))),
                      SUM(CASE WHEN rating >= 5 THEN 1 ELSE 0 END)
                 FROM reading_record
                WHERE child_profile_id = ? AND status = 'completed' AND read_date >= ? AND read_date < ?""",
            (profile_id, start.isoformat(), next_start.isoformat()),
        ).fetchone()
        previous = conn.execute(
            "SELECT COUNT(*) FROM reading_record WHERE child_profile_id = ? AND status = 'completed' AND read_date >= ? AND read_date < ?",
            (profile_id, previous_start.isoformat(), start.isoformat()),
        ).fetchone()
        modes = conn.execute(
            """SELECT reading_mode, COUNT(*) FROM reading_record
                WHERE child_profile_id = ? AND status = 'completed' AND read_date >= ? AND read_date < ? GROUP BY reading_mode""",
            (profile_id, start.isoformat(), next_start.isoformat()),
        ).fetchall()
    total = int(row[0] or 0)
    distinct = int(row[1] or 0)
    mode_counts = {mode: 0 for mode in sorted(READING_MODES)}
    for mode, count in modes:
        if mode in mode_counts:
            mode_counts[str(mode)] = int(count)
    previous_count = int(previous[0] or 0)
    return {
        "month": selected,
        "recorded_count": total,
        "distinct_titles": distinct,
        "repeated_readings": max(0, total - distinct),
        "favorite_count": int(row[2] or 0),
        "reading_modes": mode_counts,
        "previous_month_count": previous_count,
        "month_change": total - previous_count,
        "insufficient_data": total < 3,
    }


def reading_parent_insights(
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
    today: date | None = None,
) -> dict[str, Any]:
    """Return descriptive local aggregates for the server-selected profile."""
    as_of = today or date.today()
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    recent_start = as_of - timedelta(days=29)
    previous_start = as_of - timedelta(days=59)
    previous_end = recent_start - timedelta(days=1)
    ensure_reading_journal_schema(path)
    with reading_database_connection(path) as conn:
        aggregate = conn.execute(
            """
            SELECT COUNT(*), COUNT(DISTINCT LOWER(TRIM(title))),
                   SUM(CASE WHEN read_date >= ? THEN 1 ELSE 0 END),
                   SUM(CASE WHEN read_date BETWEEN ? AND ? THEN 1 ELSE 0 END)
              FROM reading_record
              WHERE child_profile_id = ? AND status = 'completed' AND read_date <= ?
            """,
            (recent_start.isoformat(), previous_start.isoformat(), previous_end.isoformat(), profile_id, as_of.isoformat()),
        ).fetchone()
        mode_rows = conn.execute(
            """
            SELECT reading_mode, COUNT(*) FROM reading_record
             WHERE child_profile_id = ? AND status = 'completed' AND read_date <= ?
             GROUP BY reading_mode
            """,
            (profile_id, as_of.isoformat()),
        ).fetchall()

    total = int(aggregate[0] or 0) if aggregate else 0
    distinct_titles = int(aggregate[1] or 0) if aggregate else 0
    mode_counts = {mode: 0 for mode in sorted(READING_MODES)}
    for mode, count in mode_rows:
        if mode in mode_counts:
            mode_counts[str(mode)] = int(count)
    return {
        "as_of": as_of.isoformat(),
        "recorded_count": total,
        "distinct_titles": distinct_titles,
        "repeated_readings": max(0, total - distinct_titles),
        "reading_modes": mode_counts,
        "recent_30_days": int(aggregate[2] or 0) if aggregate else 0,
        "previous_30_days": int(aggregate[3] or 0) if aggregate else 0,
        "recent_period_start": recent_start.isoformat(),
        "previous_period_start": previous_start.isoformat(),
        "previous_period_end": previous_end.isoformat(),
        "insufficient_data": total < 3,
    }


def list_reading_records(
    limit: int = 100,
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
) -> list[dict[str, Any]]:
    records, _ = search_reading_records(
        limit=limit,
        path=path,
        child_profile_id=child_profile_id,
    )
    return records



def update_reading_record(
    record_id: int,
    payload: dict[str, Any],
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
    media_dir: Path = READING_MEDIA_DIR,
) -> dict[str, Any]:
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)

    title = _clean_text(payload.get("title"), "title")
    if not title:
        raise ValueError("title is required")

    author = _clean_text(payload.get("author"), "author")
    read_date = _validate_read_date(payload.get("read_date"))
    reading_mode = _validate_reading_mode(payload.get("reading_mode"))
    rating = _validate_rating(payload.get("rating", 4))
    child_comment = _clean_text(payload.get("child_comment"), "child_comment")
    favorite_part = _clean_text(payload.get("favorite_part"), "favorite_part")
    hashtags = _reading_hashtags(payload["hashtags"]) if "hashtags" in payload else None
    parent_note = _clean_text(payload.get("parent_note"), "parent_note")

    cover_action = str(payload.get("cover_action") or "keep").strip()
    if cover_action not in {"keep", "replace", "remove"}:
        raise ValueError("invalid cover_action")
    if cover_action == "replace" and not payload.get("cover_data_url"):
        raise ValueError("cover_data_url is required when replacing cover")

    with reading_database_connection(path) as conn:
        row = conn.execute(
            "SELECT cover_filename, status FROM reading_record WHERE id = ? AND child_profile_id = ?",
            (record_id, profile_id),
        ).fetchone()
    if row is None:
        raise KeyError(record_id)
    old_cover: str | None = None
    new_cover: str | None = None
    if cover_action == "replace":
        new_cover = save_cover_data_url(payload.get("cover_data_url"), media_dir)
    next_cover: str | None = None

    try:
        with reading_database_connection(path) as conn:
            if reading_uses_postgres(path):
                locked_row = conn.execute(
                    "SELECT cover_filename, status FROM reading_record WHERE id = ? AND child_profile_id = ? FOR UPDATE",
                    (record_id, profile_id),
                ).fetchone()
            else:
                conn.execute("BEGIN IMMEDIATE")
                locked_row = conn.execute(
                    "SELECT cover_filename, status FROM reading_record WHERE id = ? AND child_profile_id = ?",
                    (record_id, profile_id),
                ).fetchone()
            if locked_row is None:
                raise KeyError(record_id)
            old_cover = str(locked_row[0]) if locked_row[0] else None
            next_cover = new_cover if cover_action == "replace" else None if cover_action == "remove" else old_cover
            status = _validate_record_status(payload.get("status"), str(locked_row[1] or "completed"))
            moment_photo_count = conn.execute(
                "SELECT COUNT(*) FROM reading_attachment WHERE reading_record_id = ? AND kind = 'image'",
                (record_id,),
            ).fetchone()
            photo_count = int(bool(next_cover)) + int(moment_photo_count[0] if moment_photo_count else 0)
            final_status = status if photo_count >= 2 else "draft"
            cursor = conn.execute(
                """
                UPDATE reading_record
                   SET title = ?, author = ?, read_date = ?, reading_mode = ?, rating = ?,
                       child_comment = ?, favorite_part = ?, parent_note = ?, status = ?, cover_filename = ?, hashtags = COALESCE(?, hashtags)
                 WHERE id = ? AND child_profile_id = ?
                """,
                (
                    title,
                    author,
                    read_date,
                    reading_mode,
                    rating,
                    child_comment,
                    favorite_part,
                    parent_note,
                    final_status,
                    next_cover,
                    hashtags,
                    record_id,
                    profile_id,
                ),
            )
            if cursor.rowcount != 1:
                raise KeyError(record_id)
    except Exception:
        if new_cover:
            (media_dir / new_cover).unlink(missing_ok=True)
        raise

    if old_cover and old_cover != next_cover:
        (media_dir / old_cover).unlink(missing_ok=True)

    return get_reading_record(record_id, path, child_profile_id=profile_id)


def delete_reading_record(
    record_id: int,
    path: Path | None = None,
    *,
    child_profile_id: int | None = None,
    media_dir: Path = READING_MEDIA_DIR,
) -> bool:
    ensure_reading_journal_schema(path)
    profile_id = child_profile_id if child_profile_id is not None else default_child_profile_id(path)
    with reading_database_connection(path) as conn:
        if reading_uses_postgres(path):
            parent_sql = "SELECT cover_filename FROM reading_record WHERE id = ? AND child_profile_id = ? FOR UPDATE"
        else:
            conn.execute("BEGIN IMMEDIATE")
            parent_sql = "SELECT cover_filename FROM reading_record WHERE id = ? AND child_profile_id = ?"
        row = conn.execute(
            parent_sql,
            (record_id, profile_id),
        ).fetchone()
        if row is None:
            return False
        attachment_rows = conn.execute(
            """SELECT a.filename FROM reading_attachment a JOIN reading_record r ON r.id = a.reading_record_id
                WHERE r.id = ? AND r.child_profile_id = ?""",
            (record_id, profile_id),
        ).fetchall()
        conn.execute(
            "DELETE FROM reading_record WHERE id = ? AND child_profile_id = ?",
            (record_id, profile_id),
        )
    if row[0]:
        (media_dir / str(row[0])).unlink(missing_ok=True)
    # Remove stored attachment files only after the cascading row deletion commits.
    attachment_dir = media_dir.parent / "moments"
    for attachment in attachment_rows:
        (attachment_dir / str(attachment[0])).unlink(missing_ok=True)
    return True


@app.get("/reading", response_class=HTMLResponse)
@app.get("/reading/", response_class=HTMLResponse)
def reading_journal_page() -> HTMLResponse:
    if not READING_HTML.exists():
        return HTMLResponse("<h1>독서기록 페이지를 찾을 수 없습니다.</h1>", status_code=404)
    return HTMLResponse(inject_companion_assets(READING_HTML.read_text(encoding="utf-8")))


@app.get("/reading/blog-writing-guide", response_class=HTMLResponse)
def reading_blog_writing_guide_page() -> HTMLResponse:
    if not BLOG_WRITING_GUIDE_HTML.exists():
        return HTMLResponse("<h1>글쓰기 가이드 페이지를 찾을 수 없습니다.</h1>", status_code=404)
    return HTMLResponse(BLOG_WRITING_GUIDE_HTML.read_text(encoding="utf-8"))


@app.get("/reading/api/health")
def reading_storage_health_api() -> JSONResponse:
    try:
        backend = check_reading_storage()
    except Exception:
        return JSONResponse({"ok": False, "storage": "unavailable"}, status_code=503)
    return JSONResponse({"ok": True, "storage": backend})



def _reading_settings_request_allowed(request: Request, *, require_origin: bool = False) -> bool:
    if request.headers.get("x-requested-with") != "XMLHttpRequest":
        return False
    if not require_origin:
        return True
    origin = request.headers.get("origin", "")
    configured = os.environ.get("EDUNI_AI_COMPANION_ORIGIN", "").strip().rstrip("/")
    expected = configured or str(request.base_url).rstrip("/")
    return origin.rstrip("/") == expected


@app.get("/reading/api/records/{record_id}/blog-settings")
def reading_blog_settings_get_api(record_id: int, request: Request) -> JSONResponse:
    if not _reading_settings_request_allowed(request):
        return JSONResponse({"ok": False, "error": "request_rejected"}, status_code=403, headers={"Cache-Control": "no-store"})
    try:
        settings = get_reading_blog_settings(record_id)
        status = get_reading_record(record_id)["status"]
    except KeyError:
        return JSONResponse({"ok": False, "error": "record not found"}, status_code=404)
    return JSONResponse({"ok": True, **settings, "status": status}, headers={"Cache-Control": "no-store"})


@app.patch("/reading/api/records/{record_id}/blog-settings")
def reading_blog_settings_patch_api(record_id: int, request: Request, payload: dict[str, Any] | None = Body(default=None)) -> JSONResponse:
    if not _reading_settings_request_allowed(request, require_origin=True):
        return JSONResponse({"ok": False, "error": "request_rejected"}, status_code=403, headers={"Cache-Control": "no-store"})
    try:
        settings = update_reading_blog_settings(record_id, payload or {})
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)
    except KeyError:
        return JSONResponse({"ok": False, "error": "record not found"}, status_code=404)
    return JSONResponse({"ok": True, **settings}, headers={"Cache-Control": "no-store"})


@app.get("/reading/api/blog-writing-guide")
def reading_blog_writing_guide_get_api(request: Request) -> JSONResponse:
    if not _reading_settings_request_allowed(request):
        return JSONResponse({"ok": False, "error": "request_rejected"}, status_code=403, headers={"Cache-Control": "no-store"})
    return JSONResponse({"ok": True, **get_blog_writing_guide()}, headers={"Cache-Control": "no-store"})


@app.put("/reading/api/blog-writing-guide")
def reading_blog_writing_guide_put_api(request: Request, payload: dict[str, Any] | None = Body(default=None)) -> JSONResponse:
    if not _reading_settings_request_allowed(request, require_origin=True):
        return JSONResponse({"ok": False, "error": "request_rejected"}, status_code=403, headers={"Cache-Control": "no-store"})
    try:
        settings = update_blog_writing_guide(payload or {})
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400, headers={"Cache-Control": "no-store"})
    return JSONResponse({"ok": True, **settings}, headers={"Cache-Control": "no-store"})


@app.get("/reading/api/blog-watch/records")
def reading_blog_watch_records_api(
    limit: int = Query(default=100, ge=1, le=500),
    after_id: int | None = Query(default=None, ge=0),
) -> JSONResponse:
    """Expose IDs, creation times, and status to the local new-record watcher."""
    ensure_reading_journal_schema()
    profile_id = default_child_profile_id()
    with reading_database_connection() as conn:
        if after_id is None:
            rows = conn.execute(
                "SELECT id, created_at, status FROM reading_record WHERE child_profile_id = ? AND status IN ('draft', 'completed') ORDER BY id DESC LIMIT ?",
                (profile_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT id, created_at, status FROM reading_record WHERE child_profile_id = ? AND status IN ('draft', 'completed') AND id > ? ORDER BY id ASC LIMIT ?",
                (profile_id, after_id, limit),
            ).fetchall()
    return JSONResponse(
        {"records": [{"id": int(row[0]), "created_at": str(row[1]), "status": str(row[2])} for row in rows]},
        headers={"Cache-Control": "no-store"},
    )


@app.get("/reading/api/records")
def reading_records_api(
    limit: int = Query(default=24, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    q: str = Query(default="", max_length=200),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    reading_mode: str | None = Query(default=None),
    rating: int | None = Query(default=None, ge=1, le=5),
    month: str | None = Query(default=None),
) -> JSONResponse:
    try:
        records, total = search_reading_records(
            limit=limit,
            offset=offset,
            query=q,
            date_from=date_from,
            date_to=date_to,
            reading_mode=reading_mode,
            rating=rating,
        )
        summary = reading_record_summary(month=month)
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)
    return JSONResponse(
        {
            "records": records,
            "total": total,
            "limit": limit,
            "offset": offset,
            "summary": summary,
        }
    )


@app.get("/reading/api/books")
def reading_books_api(
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    q: str = Query(default="", max_length=200),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    reading_mode: str | None = Query(default=None),
    rating: int | None = Query(default=None, ge=1, le=5),
    month: str | None = Query(default=None),
) -> JSONResponse:
    try:
        books, total = search_reading_book_groups(
            limit=limit,
            offset=offset,
            query=q,
            date_from=date_from,
            date_to=date_to,
            reading_mode=reading_mode,
            rating=rating,
        )
        summary = reading_record_summary(month=month)
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)
    return JSONResponse({"books": books, "total": total, "limit": limit, "offset": offset, "summary": summary})


@app.get("/reading/api/book-history")
def reading_book_history_api(
    title: str = Query(default="", max_length=160),
    author: str = Query(default="", max_length=120),
) -> JSONResponse:
    try:
        entries, repeat_count = reading_book_history(title, author)
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)
    return JSONResponse({"entries": entries, "repeat_count": repeat_count})


@app.get("/reading/api/insights")
def reading_parent_insights_api() -> JSONResponse:
    try:
        return JSONResponse(reading_parent_insights())
    except Exception:
        return JSONResponse({"ok": False, "error": "insights_unavailable"}, status_code=503)


@app.get("/reading/api/monthly")
def reading_monthly_summary_api(month: str = Query(default="", max_length=7)) -> JSONResponse:
    try:
        return JSONResponse(reading_monthly_summary(month))
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)
    except Exception:
        return JSONResponse({"ok": False, "error": "monthly_summary_unavailable"}, status_code=503)


@app.post("/reading/api/covers/search")
def reading_cover_search_api(payload: dict[str, Any] | None = Body(default=None)) -> JSONResponse:
    values = payload or {}
    if set(values) - {"title", "publisher"}:
        return JSONResponse({"ok": False, "error": "invalid_search"}, status_code=400)
    title, publisher = values.get("title", ""), values.get("publisher", "")
    if not isinstance(title, str) or not isinstance(publisher, str) or not title.strip() or len(title) > 160 or len(publisher) > 120:
        return JSONResponse({"ok": False, "error": "invalid_search"}, status_code=400)
    try:
        candidates = search_open_library(title, publisher)
    except ValueError:
        return JSONResponse({"ok": False, "error": "invalid_search"}, status_code=400)
    except CoverLookupUnavailable:
        return JSONResponse({"ok": False, "error": "cover_search_unavailable"}, status_code=503)
    return JSONResponse({"ok": True, "candidates": candidates}, headers={"Cache-Control": "no-store"})


@app.get("/reading/api/covers/{cover_id:int}")
def reading_cover_image_api(cover_id: int) -> Response:
    try:
        image, content_type = download_cover(cover_id)
    except ValueError:
        return Response(status_code=400)
    except CoverNotFound:
        return Response(status_code=404)
    except CoverLookupUnavailable:
        return Response(status_code=503)
    return Response(image, media_type=content_type, headers={"Cache-Control": "private, max-age=900", "X-Content-Type-Options": "nosniff"})


@app.post("/reading/api/records")
def create_reading_record_api(payload: dict[str, Any] | None = Body(default=None)) -> JSONResponse:
    try:
        values = dict(payload or {})
        values.setdefault("status", "draft")
        record = create_reading_record(values)
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)
    return JSONResponse({"ok": True, "record": record}, status_code=201)


@app.put("/reading/api/records/{record_id}")
def update_reading_record_api(
    record_id: int,
    payload: dict[str, Any] | None = Body(default=None),
) -> JSONResponse:
    try:
        record = update_reading_record(record_id, payload or {})
    except ValueError as exc:
        return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)
    except KeyError:
        return JSONResponse({"ok": False, "error": "record not found"}, status_code=404)
    return JSONResponse({"ok": True, "record": record})


@app.delete("/reading/api/records/{record_id}")
def delete_reading_record_api(record_id: int) -> JSONResponse:
    deleted = delete_reading_record(record_id)
    if not deleted:
        return JSONResponse({"ok": False, "error": "record not found"}, status_code=404)
    return JSONResponse({"ok": True})
