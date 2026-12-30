#!/usr/bin/env python3
"""
Import extra photos, titles, tags, and documents harvested from a logged-in Geni Chrome session
into Stamboom's SQLite database and local media archive.
"""

import concurrent.futures
import hashlib
import json
import mimetypes
import re
import sqlite3
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
MEDIA_DIR = DATA_DIR / "media"
THUMBS_DIR = DATA_DIR / "thumbs"
DB_PATH = DATA_DIR / "family.db"


def make_thumbnail(abs_media: Path, rel_thumb: str) -> str:
    abs_thumb = THUMBS_DIR / rel_thumb
    abs_thumb.parent.mkdir(parents=True, exist_ok=True)
    if abs_thumb.exists() and abs_thumb.stat().st_size > 0:
        return rel_thumb
    try:
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", str(abs_media),
                "-vf", "scale=160:160:force_original_aspect_ratio=increase,crop=160:160",
                "-frames:v", "1", "-q:v", "4",
                str(abs_thumb),
            ],
            check=True,
            timeout=20,
        )
        return rel_thumb
    except Exception:
        return ""


def download_url(url: str):
    parsed = urllib.parse.urlparse(url)
    parts = [p for p in parsed.path.split("/") if p]
    geni_hash = parts[-2] if len(parts) >= 2 else hashlib.sha1(url.encode()).hexdigest()[:16]
    orig_name = parts[-1] if parts else "file.bin"
    ext = Path(orig_name).suffix.lower() or ".jpg"
    if not re.match(r"^\.[a-z0-9]{1,5}$", ext):
        ext = ".bin"
    stem = re.sub(r"[^a-z0-9_-]+", "_", Path(orig_name).stem.lower())[:48] or "media"
    rel_path = f"geni/{geni_hash}_{stem}{ext}"
    abs_path = MEDIA_DIR / rel_path
    abs_path.parent.mkdir(parents=True, exist_ok=True)

    if not abs_path.exists() or abs_path.stat().st_size == 0:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 StamboomArchivist/1.0"})
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = resp.read()
            ctype = resp.headers.get("Content-Type", "").split(";")[0].strip()
        abs_path.write_bytes(data)
    else:
        data = abs_path.read_bytes()
        ctype = mimetypes.guess_type(str(abs_path))[0] or "application/octet-stream"

    sha256 = hashlib.sha256(data).hexdigest()
    mime = ctype or mimetypes.guess_type(str(abs_path))[0] or "application/octet-stream"
    if mime == "image/jpg":
        mime = "image/jpeg"
    if ext == ".pdf":
        mime = "application/pdf"

    thumb_rel = ""
    if mime.startswith("image/"):
        thumb_rel = make_thumbnail(abs_path, f"geni/{geni_hash}_{stem}.jpg")

    return {
        "url": url,
        "file_path": rel_path,
        "thumb_path": thumb_rel,
        "mime_type": mime,
        "geni_media_id": geni_hash,
        "sha256": sha256,
        "file_size": len(data),
        "orig_name": orig_name,
    }


def main():
    dump_path = Path(sys.argv[1])
    dump = json.loads(dump_path.read_text(encoding="utf-8"))

    conn = sqlite3.connect(str(DB_PATH))
    conn.execute("PRAGMA foreign_keys = ON;")
    cur = conn.cursor()

    existing_persons = {
        r[0]: r[1] for r in cur.execute("SELECT geni_id, id FROM persons WHERE geni_id IS NOT NULL")
    }
    existing_by_hash = {
        r[0]: r[1] for r in cur.execute("SELECT geni_media_id, id FROM media WHERE geni_media_id != ''")
    }

    # Collect URLs needing download (new photos + new documents)
    urls_to_fetch = set()
    for p in dump.get("photos", []):
        u = p.get("original_url", "")
        if not u:
            continue
        m = re.search(r"/([0-9a-f]{16})/", u)
        h = m.group(1) if m else ""
        if h not in existing_by_hash:
            urls_to_fetch.add(u)

    for d in dump.get("documents", []):
        u = d.get("original_url", "")
        if u:
            m = re.search(r"/([0-9a-f]{16})/", u)
            h = m.group(1) if m else ""
            if h not in existing_by_hash:
                urls_to_fetch.add(u)

    print(f"Downloading {len(urls_to_fetch)} new Geni media/document files ...")
    downloaded = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(download_url, u): u for u in urls_to_fetch}
        for fut in concurrent.futures.as_completed(futs):
            u = futs[fut]
            try:
                downloaded[u] = fut.result()
            except Exception as e:
                print(f"  WARN failed {u[:80]}: {e}")

    new_media_added = 0
    new_person_media_links = 0
    titles_updated = 0
    new_evidence_added = 0

    # Process photos
    for p in dump.get("photos", []):
        u = p.get("original_url", "")
        if not u:
            continue
        m = re.search(r"/([0-9a-f]{16})/", u)
        h = m.group(1) if m else ""

        custom_title = p.get("title", "").strip()
        if re.match(r"^Foto \d+ van \d+$", custom_title):
            custom_title = ""
        desc = p.get("description", "").strip()
        album = p.get("album_name", "").strip()
        tagged = p.get("tagged", [])

        mid = existing_by_hash.get(h)
        if not mid and u in downloaded:
            info = downloaded[u]
            # Check sha256 dedupe
            row = cur.execute("SELECT id FROM media WHERE sha256 = ? LIMIT 1", (info["sha256"],)).fetchone()
            if row:
                mid = row[0]
            else:
                nice_title = custom_title or re.sub(r"_original$", "", Path(info["orig_name"]).stem).replace("_", " ").strip()
                cap_parts = []
                if desc:
                    cap_parts.append(desc)
                if album:
                    cap_parts.append(f"Geni album: {album}")
                out_names = [t["name"] for t in tagged if t.get("id") not in existing_persons]
                if out_names:
                    cap_parts.append("Tagged on Geni: " + ", ".join(out_names))
                caption = " · ".join(cap_parts)
                cur.execute(
                    """INSERT INTO media (file_path, thumb_path, media_type, mime_type, title, caption, date_taken, place, source_url, geni_media_id, sha256, file_size)
                       VALUES (?, ?, 'photo', ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        info["file_path"], info["thumb_path"], info["mime_type"],
                        nice_title, caption, p.get("date", ""), p.get("location", ""),
                        p.get("view_url", u), info["geni_media_id"], info["sha256"], info["file_size"],
                    ),
                )
                mid = cur.lastrowid
                existing_by_hash[info["geni_media_id"]] = mid
                new_media_added += 1

        if mid and custom_title:
            cur.execute("UPDATE media SET title = ? WHERE id = ? AND (title = '' OR title LIKE '%_original.%')", (custom_title, mid))
            if cur.rowcount:
                titles_updated += 1

        if mid:
            for t in tagged:
                pid = existing_persons.get(t.get("id"))
                if not pid:
                    continue
                exists = cur.execute("SELECT 1 FROM person_media WHERE person_id=? AND media_id=?", (pid, mid)).fetchone()
                if not exists:
                    cur.execute(
                        "INSERT OR IGNORE INTO person_media (person_id, media_id, is_primary, role) VALUES (?, ?, 0, 'photo')",
                        (pid, mid),
                    )
                    new_person_media_links += 1

    # Process documents -> media + evidence!
    for d in dump.get("documents", []):
        u = d.get("original_url", "")
        m = re.search(r"/([0-9a-f]{16})/", u) if u else None
        h = m.group(1) if m else ""
        mid = existing_by_hash.get(h)

        if not mid and u in downloaded:
            info = downloaded[u]
            row = cur.execute("SELECT id FROM media WHERE sha256 = ? LIMIT 1", (info["sha256"],)).fetchone()
            if row:
                mid = row[0]
            else:
                nice_title = d.get("title") or info["orig_name"].replace("_original", "")
                cur.execute(
                    """INSERT INTO media (file_path, thumb_path, media_type, mime_type, title, caption, source_url, geni_media_id, sha256, file_size)
                       VALUES (?, ?, 'document', ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        info["file_path"], info["thumb_path"], info["mime_type"],
                        nice_title, d.get("description", ""), d.get("view_url", u),
                        info["geni_media_id"], info["sha256"], info["file_size"],
                    ),
                )
                mid = cur.lastrowid
                existing_by_hash[info["geni_media_id"]] = mid
                new_media_added += 1

        # Pick meaningful external URL if any (filter out facebook/google boilerplate)
        ext_urls = [
            eu for eu in d.get("external_urls", [])
            if not any(bad in eu.lower() for bad in ("facebook.com", "fonts.googleapis", "fonts.gstatic", "w3.org", "geni.com", "recaptcha"))
        ]
        ext_url = ext_urls[0] if ext_urls else d.get("view_url", "")

        doc_title = d.get("title") or (Path(urllib.parse.urlparse(u).path).name.replace("_original", "") if u else f"Geni document {d['doc_id']}")
        repo = "GenealogieOnline" if "genealogieonline.nl" in ext_url else "Geni.com"

        ev_row = None
        if mid:
            ev_row = cur.execute("SELECT id FROM evidence WHERE media_id = ? LIMIT 1", (mid,)).fetchone()
        if not ev_row:
            cur.execute(
                """INSERT INTO evidence (title, evidence_type, repository, url, media_id, notes, confidence)
                   VALUES (?, 'document', ?, ?, ?, ?, 'high')""",
                (doc_title, repo, ext_url, mid, d.get("description", "")),
            )
            ev_id = cur.lastrowid
            new_evidence_added += 1
        else:
            ev_id = ev_row[0]
            if ext_url:
                cur.execute("UPDATE evidence SET url = COALESCE(NULLIF(url, ''), ?) WHERE id = ?", (ext_url, ev_id))

        for t in d.get("tagged", []):
            pid = existing_persons.get(t.get("id"))
            if not pid:
                continue
            if mid:
                cur.execute(
                    "INSERT OR IGNORE INTO person_media (person_id, media_id, is_primary, role) VALUES (?, ?, 0, 'document')",
                    (pid, mid),
                )
                if cur.rowcount:
                    new_person_media_links += 1
            cur.execute(
                "INSERT OR IGNORE INTO person_evidence (person_id, evidence_id, claim) VALUES (?, ?, 'Geni document')",
                (pid, ev_id),
            )

    conn.commit()
    totals = {
        t: cur.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
        for t in ("persons", "families", "media", "person_media", "evidence", "person_evidence")
    }
    conn.close()

    print("\n=== GENI EXTRAS SYNC COMPLETE ===")
    print(f"  New media/document files archived : {new_media_added}")
    print(f"  New person_media links added      : {new_person_media_links}")
    print(f"  Existing photo titles enriched    : {titles_updated}")
    print(f"  New document evidence records     : {new_evidence_added}")
    print("  DB Totals:", totals)


if __name__ == "__main__":
    main()
