#!/usr/bin/env python3
"""
Lossless GEDCOM 5.5.1 + Geni.com importer for Stamboom SQLite database.
- Parses all INDI, FAM, events, names, notes, SOUR citations, and OBJE media.
- Downloads remote media (e.g. signed media.geni.com URLs) locally & deduplicates by SHA-256.
- Generates 160x160 thumbnails via ffmpeg for fast Canvas rendering.
- Extracts URLs from Geni notes/references into structured evidence records.
"""

import argparse
import concurrent.futures
import hashlib
import mimetypes
import os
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
DEFAULT_DB = DATA_DIR / "family.db"
SCHEMA_PATH = ROOT_DIR / "schema.sql"


class GedNode:
    __slots__ = ("level", "xref", "tag", "value", "children")

    def __init__(self, level, xref, tag, value):
        self.level = level
        self.xref = xref
        self.tag = tag
        self.value = value
        self.children = []

    def first(self, tag):
        for c in self.children:
            if c.tag == tag:
                return c
        return None

    def all(self, tag):
        return [c for c in self.children if c.tag == tag]

    def full_text(self):
        parts = [self.value] if self.value else []
        for c in self.children:
            if c.tag == "CONT":
                parts.append("\n" + c.value)
            elif c.tag == "CONC":
                parts.append(c.value)
        return "".join(parts)


def parse_gedcom(path: Path):
    text = path.read_text(encoding="utf-8-sig", errors="replace")
    roots = []
    stack = []
    line_re = re.compile(r"^(\d+)\s+(?:(@[^@]+@)\s+)?(\S+)(?:\s?(.*))?$")

    for raw_line in text.splitlines():
        if not raw_line.strip():
            continue
        m = line_re.match(raw_line)
        if not m:
            continue
        lvl = int(m.group(1))
        xref = m.group(2) or ""
        tag = m.group(3)
        val = (m.group(4) or "").rstrip("\r")

        node = GedNode(lvl, xref, tag, val)
        if lvl == 0:
            roots.append(node)
            stack = [node]
        else:
            while len(stack) > lvl:
                stack.pop()
            if stack:
                stack[-1].children.append(node)
                stack.append(node)
    return roots


def parse_year(date_str: str):
    if not date_str:
        return None
    m = re.search(r"\b(1\d{3}|20\d{2})\b", date_str)
    return int(m.group(1)) if m else None


def extract_place(node: GedNode) -> str:
    parts = []
    plac = node.first("PLAC")
    if plac and plac.value.strip():
        parts.append(plac.value.strip())
    addr = node.first("ADDR")
    if addr:
        if addr.value.strip() and addr.value.strip() not in parts:
            parts.append(addr.value.strip())
        for subtag in ("ADR1", "ADR2", "CITY", "STAE", "CTRY"):
            sub = addr.first(subtag)
            if sub and sub.value.strip():
                val = sub.value.strip()
                if not any(val.lower() in p.lower() for p in parts):
                    parts.append(val)
    return ", ".join(parts)


def parse_names(indi: GedNode):
    seen = set()
    parsed = []
    for n in indi.all("NAME"):
        raw_val = n.value.strip()
        givn = (n.first("GIVN").value.strip() if n.first("GIVN") else "")
        surn = (n.first("SURN").value.strip() if n.first("SURN") else "")
        marnm = (n.first("_MARNM").value.strip() if n.first("_MARNM") else "")
        nick = (n.first("NICK").value.strip() if n.first("NICK") else "")
        nsfx = (n.first("NSFX").value.strip() if n.first("NSFX") else "")

        if not givn and not surn and "/" in raw_val:
            m = re.match(r"^(.*?)/([^/]*)/(.*)$", raw_val)
            if m:
                givn = m.group(1).strip()
                surn = m.group(2).strip()
                if not nsfx and m.group(3).strip():
                    nsfx = m.group(3).strip()

        clean_full = re.sub(r"\s+", " ", raw_val.replace("/", "")).strip()
        sig = (clean_full, givn, surn, marnm, nick, nsfx)
        if sig in seen or not (clean_full or givn or surn):
            continue
        seen.add(sig)
        parsed.append({
            "full": clean_full,
            "givn": givn,
            "surn": surn,
            "marnm": marnm,
            "nick": nick,
            "nsfx": nsfx,
            "structured": bool(givn or surn or "/" in raw_val),
        })

    if not parsed:
        return {
            "given_name": "",
            "surname": "",
            "married_name": "",
            "nickname": "",
            "suffix": "",
            "display_name": "Unknown",
            "alts": [],
        }

    primary = next((p for p in parsed if p["structured"]), parsed[0])
    given_name = primary["givn"]
    surname = primary["surn"]
    married_name = primary["marnm"] if (primary["marnm"] and primary["marnm"].lower() != surname.lower()) else ""
    nickname = primary["nick"]
    suffix = primary["nsfx"]

    # Check if Geni provided a distinct human-friendly display name (unstructured second NAME with >=2 words)
    display_name = ""
    for p in parsed:
        if p is primary:
            continue
        if not p["structured"] and p["full"] and len(p["full"].split()) >= 2:
            display_name = p["full"]
            break

    if not display_name:
        display_name = " ".join(x for x in (given_name, surname, suffix) if x).strip() or primary["full"]

    alts = []
    seen_full = set()
    for p in parsed:
        if p["full"] and p["full"] not in seen_full:
            seen_full.add(p["full"])
            ntype = "birth" if p is primary else "aka"
            alts.append((ntype, p["full"], p["givn"], p["surn"]))

    return {
        "given_name": given_name,
        "surname": surname,
        "married_name": married_name,
        "nickname": nickname,
        "suffix": suffix,
        "display_name": display_name,
        "alts": alts,
    }


def geni_id_from_rfn(indi: GedNode):
    rfn = indi.first("RFN")
    if rfn and rfn.value.startswith("geni:"):
        return rfn.value.split(":", 1)[1].strip()
    m = re.match(r"^@[IF](\d+)@$", indi.xref)
    return m.group(1) if m else None


def guess_repo_from_url(url: str) -> tuple[str, str]:
    u = url.lower()
    if "myheritage" in u:
        return "MyHeritage", "tree_reference"
    if "familysearch" in u:
        return "FamilySearch", "tree_reference"
    if "openarch" in u or "openarchieven" in u:
        return "OpenArchieven", "civil_record"
    if "wiewaswie" in u or "genlias" in u:
        return "WieWasWie / Genlias", "civil_record"
    if "delpher" in u:
        return "Delpher", "newspaper"
    if "geni.com" in u:
        return "Geni.com", "tree_reference"
    if "ancestry" in u:
        return "Ancestry", "tree_reference"
    if "allefriezen" in u:
        return "AlleFriezen", "civil_record"
    if "hetflevolandsarchief" in u or "flevolandsarchief" in u:
        return "Het Flevolands Archief", "civil_record"
    if "graftombe" in u or "online-begraafplaatsen" in u or "findagrave" in u:
        return "Grave Index", "grave"
    host = urllib.parse.urlparse(url).netloc.replace("www.", "")
    return host or "Web", "website"


def extract_references_from_note(note_text: str):
    refs = []
    # Match wiki-style links [https://... Label]
    for m in re.finditer(r"\[(https?://[^\s\]]+)(?:\s+([^\]]+))?\]", note_text):
        url = m.group(1).strip()
        label = (m.group(2) or "").strip()
        if "geni.com/projects/SmartCopy" in url:
            continue
        repo, ev_type = guess_repo_from_url(url)
        refs.append({
            "url": url,
            "title": label or f"{repo} reference",
            "repository": repo,
            "evidence_type": ev_type,
        })
    # Also match bare URLs not inside brackets
    cleaned = re.sub(r"\[https?://[^\]]+\]", "", note_text)
    for m in re.finditer(r"(https?://[^\s<>\"'\)\]]+)", cleaned):
        url = m.group(1).rstrip(".,;:")
        if "geni.com/projects/SmartCopy" in url or "media.geni.com" in url:
            continue
        repo, ev_type = guess_repo_from_url(url)
        refs.append({
            "url": url,
            "title": f"{repo} reference",
            "repository": repo,
            "evidence_type": ev_type,
        })
    # Deduplicate by URL
    seen = set()
    out = []
    for r in refs:
        if r["url"] not in seen:
            seen.add(r["url"])
            out.append(r)
    return out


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


def download_geni_url(url: str):
    """Download one media URL into data/media/geni/ and generate thumbnail."""
    parsed = urllib.parse.urlparse(url)
    path_parts = [p for p in parsed.path.split("/") if p]
    # Geni URLs look like /p14/6c/4c/b5/54/53444865c50d9576/filename_original.jpg
    geni_hash_id = path_parts[-2] if len(path_parts) >= 2 else hashlib.sha1(url.encode()).hexdigest()[:16]
    orig_name = path_parts[-1] if path_parts else "file.jpg"
    ext = Path(orig_name).suffix.lower() or ".jpg"
    if not re.match(r"^\.[a-z0-9]{1,5}$", ext):
        ext = ".jpg"
    stem = re.sub(r"[^a-z0-9_-]+", "_", Path(orig_name).stem.lower())[:48] or "photo"
    rel_path = f"geni/{geni_hash_id}_{stem}{ext}"
    abs_path = MEDIA_DIR / rel_path
    abs_path.parent.mkdir(parents=True, exist_ok=True)

    if not abs_path.exists() or abs_path.stat().st_size == 0:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 StamboomArchivist/1.0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
            ctype = resp.headers.get("Content-Type", "").split(";")[0].strip()
        abs_path.write_bytes(data)
    else:
        data = abs_path.read_bytes()
        ctype = mimetypes.guess_type(str(abs_path))[0] or "image/jpeg"

    sha256 = hashlib.sha256(data).hexdigest()
    mime = ctype or mimetypes.guess_type(str(abs_path))[0] or "image/jpeg"
    if mime == "image/jpg":
        mime = "image/jpeg"

    thumb_rel = ""
    if mime.startswith("image/"):
        thumb_rel = make_thumbnail(abs_path, f"geni/{geni_hash_id}_{stem}.jpg")

    return {
        "url": url,
        "file_path": rel_path,
        "thumb_path": thumb_rel,
        "mime_type": mime,
        "geni_media_id": geni_hash_id,
        "sha256": sha256,
        "file_size": len(data),
        "orig_name": orig_name,
    }


def looks_like_document(title: str, filename: str, in_source: bool) -> bool:
    s = f"{title} {filename}".lower()
    if in_source:
        return True
    keywords = ("nl-", "overlijden", "geboorte", "huwelijk", "akte", "bevolkingsregister", "certificaat", "document", "scan", "bs_", "dtb_")
    return any(k in s for k in keywords)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("gedcom", type=Path, help="Path to .ged file")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB, help="Path to SQLite DB")
    parser.add_argument("--skip-download", action="store_true", help="Skip downloading remote media")
    parser.add_argument("--root-geni-id", help="Optional Geni ID to set as default root_person_id")
    args = parser.parse_args()

    print(f"Parsing {args.gedcom} ...")
    roots = parse_gedcom(args.gedcom)
    indis = [r for r in roots if r.tag == "INDI"]
    fams = [r for r in roots if r.tag == "FAM"]
    print(f"Found {len(indis)} individuals and {len(fams)} families.")

    # Collect all unique media URLs first so we can download in parallel
    media_urls = {}  # url -> {in_source: bool, title: str}
    for indi in indis:
        for obje in indi.all("OBJE"):
            fnode = obje.first("FILE")
            if fnode and fnode.value.startswith("http"):
                url = fnode.value.strip()
                title = obje.first("TITL").value.strip() if obje.first("TITL") else ""
                info = media_urls.setdefault(url, {"in_source": False, "title": title})
                if title and not info["title"]:
                    info["title"] = title
        for sour in indi.all("SOUR"):
            for obje in sour.all("OBJE"):
                fnode = obje.first("FILE")
                if fnode and fnode.value.startswith("http"):
                    url = fnode.value.strip()
                    title = obje.first("TITL").value.strip() if obje.first("TITL") else ""
                    info = media_urls.setdefault(url, {"in_source": True, "title": title})
                    info["in_source"] = True
                    if title and not info["title"]:
                        info["title"] = title

    print(f"Found {len(media_urls)} unique remote media URLs.")
    downloaded = {}
    failed_urls = []
    if not args.skip_download and media_urls:
        print("Downloading media & generating thumbnails (8 workers) ...")
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            futs = {ex.submit(download_geni_url, url): url for url in media_urls}
            done = 0
            for fut in concurrent.futures.as_completed(futs):
                url = futs[fut]
                done += 1
                try:
                    downloaded[url] = fut.result()
                except Exception as e:
                    failed_urls.append((url, str(e)))
                if done % 25 == 0 or done == len(futs):
                    print(f"  [{done}/{len(futs)}] downloaded ({len(failed_urls)} failed)")

    # Initialize SQLite database
    args.db.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(args.db))
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
    cur = conn.cursor()

    # Upsert downloaded media records
    url_to_media_id = {}
    for url, info in downloaded.items():
        meta = media_urls.get(url, {})
        title = meta.get("title") or info["orig_name"]
        mtype = "document" if looks_like_document(title, info["orig_name"], meta.get("in_source", False)) else "photo"

        row = cur.execute("SELECT id FROM media WHERE sha256 = ? OR file_path = ? LIMIT 1", (info["sha256"], info["file_path"])).fetchone()
        if row:
            mid = row[0]
            cur.execute(
                "UPDATE media SET thumb_path = COALESCE(NULLIF(?, ''), thumb_path), source_url = COALESCE(NULLIF(?, ''), source_url) WHERE id = ?",
                (info["thumb_path"], url, mid),
            )
        else:
            cur.execute(
                """INSERT INTO media (file_path, thumb_path, media_type, mime_type, title, source_url, geni_media_id, sha256, file_size)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (info["file_path"], info["thumb_path"], mtype, info["mime_type"], title, url, info["geni_media_id"], info["sha256"], info["file_size"]),
            )
            mid = cur.lastrowid
        url_to_media_id[url] = mid

    # Insert/update individuals
    gedcom_to_person_id = {}
    pedi_by_child_fam = {}  # (child_ged_id, fam_ged_id) -> relationship

    for indi in indis:
        names = parse_names(indi)
        geni_id = geni_id_from_rfn(indi)
        sex_node = indi.first("SEX")
        sex = sex_node.value.strip().upper() if sex_node else "U"
        if sex not in ("M", "F", "X", "U"):
            sex = "U"

        birt = indi.first("BIRT")
        birth_date = (birt.first("DATE").value.strip() if birt and birt.first("DATE") else "")
        birth_year = parse_year(birth_date)
        birth_place = extract_place(birt) if birt else ""

        deat = indi.first("DEAT")
        death_date = (deat.first("DATE").value.strip() if deat and deat.first("DATE") else "")
        death_year = parse_year(death_date)
        death_place = extract_place(deat) if deat else ""

        buri = indi.first("BURI")
        burial_date = (buri.first("DATE").value.strip() if buri and buri.first("DATE") else "")
        burial_place = extract_place(buri) if buri else ""

        is_living = 0 if (deat is not None or buri is not None or (birth_year is not None and birth_year <= 1915)) else 1

        occus = [o.value.strip() for o in indi.all("OCCU") if o.value.strip()]
        occupation = "; ".join(dict.fromkeys(occus))

        email = ""
        for addr in indi.all("ADDR"):
            em = addr.first("EMAIL")
            if em and em.value.strip():
                email = em.value.strip()
                break

        # Notes & extracted reference URLs
        note_parts = []
        note_refs = []
        for n in indi.all("NOTE"):
            txt = n.full_text().strip()
            if not txt:
                continue
            txt = re.sub(r"^\{geni:about_me\}\s*", "", txt)
            m_attr = re.match(r"^\{geni:([a-z0-9_]+)\}\s*(.*)$", txt)
            if m_attr:
                k = m_attr.group(1).replace("_", " ").capitalize()
                txt = f"{k}: {m_attr.group(2)}"
            note_parts.append(txt)
            note_refs.extend(extract_references_from_note(txt))
        notes = "\n\n".join(note_parts)

        geni_url = f"https://www.geni.com/profile/index/{geni_id}" if geni_id else ""

        # Record FAMC PEDI (adopted/foster)
        for famc in indi.all("FAMC"):
            pedi = famc.first("PEDI")
            if pedi and pedi.value.strip().lower() in ("adopted", "foster", "step"):
                pedi_by_child_fam[(indi.xref, famc.value.strip())] = pedi.value.strip().lower()

        existing = None
        if geni_id:
            existing = cur.execute("SELECT id FROM persons WHERE geni_id = ?", (geni_id,)).fetchone()
        if not existing:
            existing = cur.execute("SELECT id FROM persons WHERE gedcom_id = ?", (indi.xref,)).fetchone()

        if existing:
            pid = existing[0]
            cur.execute(
                """UPDATE persons SET
                    geni_id=?, gedcom_id=?, given_name=?, surname=?, married_name=?, nickname=?, suffix=?,
                    display_name=?, sex=?, is_living=?,
                    birth_date=?, birth_year=?, birth_place=?,
                    death_date=?, death_year=?, death_place=?,
                    burial_date=?, burial_place=?, occupation=?, email=?, notes=?, geni_url=?
                   WHERE id=?""",
                (
                    geni_id, indi.xref, names["given_name"], names["surname"], names["married_name"],
                    names["nickname"], names["suffix"], names["display_name"], sex, is_living,
                    birth_date, birth_year, birth_place,
                    death_date, death_year, death_place,
                    burial_date, burial_place, occupation, email, notes, geni_url, pid,
                ),
            )
            cur.execute("DELETE FROM events WHERE person_id = ?", (pid,))
        else:
            cur.execute(
                """INSERT INTO persons (
                    geni_id, gedcom_id, given_name, surname, married_name, nickname, suffix,
                    display_name, sex, is_living,
                    birth_date, birth_year, birth_place,
                    death_date, death_year, death_place,
                    burial_date, burial_place, occupation, email, notes, geni_url
                   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    geni_id, indi.xref, names["given_name"], names["surname"], names["married_name"],
                    names["nickname"], names["suffix"], names["display_name"], sex, is_living,
                    birth_date, birth_year, birth_place,
                    death_date, death_year, death_place,
                    burial_date, burial_place, occupation, email, notes, geni_url,
                ),
            )
            pid = cur.lastrowid

        gedcom_to_person_id[indi.xref] = pid

        # Alternate names
        for ntype, full, g, s in names["alts"]:
            cur.execute(
                "INSERT OR IGNORE INTO person_names (person_id, name_type, full_name, given_name, surname) VALUES (?, ?, ?, ?, ?)",
                (pid, ntype, full, g, s),
            )

        # Detailed events
        for ev_tag in ("BIRT", "BAPM", "DEAT", "BURI", "OCCU", "RESI", "GRAD", "ADOP"):
            for ev in indi.all(ev_tag):
                edate = ev.first("DATE").value.strip() if ev.first("DATE") else ""
                eyear = parse_year(edate)
                eplace = extract_place(ev)
                evalue = ev.value.strip()
                if ev_tag == "OCCU" and not (evalue or edate or eplace):
                    continue
                if ev_tag in ("BIRT", "DEAT", "BURI") and not (edate or eplace or evalue):
                    continue
                cur.execute(
                    "INSERT INTO events (person_id, event_type, event_date, event_year, place, value) VALUES (?, ?, ?, ?, ?, ?)",
                    (pid, ev_tag, edate, eyear, eplace, evalue),
                )

        # Media links from level-1 OBJE
        primary_mid = None
        for idx, obje in enumerate(indi.all("OBJE")):
            fnode = obje.first("FILE")
            if not fnode:
                continue
            url = fnode.value.strip()
            mid = url_to_media_id.get(url)
            if not mid:
                continue
            is_prim = 1 if (obje.first("_PRIM") and obje.first("_PRIM").value.strip().upper() == "Y") else 0
            title = obje.first("TITL").value.strip() if obje.first("TITL") else ""
            if title:
                cur.execute("UPDATE media SET title = ? WHERE id = ? AND (title = '' OR title LIKE '%_original.%')", (title, mid))
            is_doc = looks_like_document(title, url, False)
            role = "portrait" if is_prim else ("document" if is_doc else "photo")
            cur.execute(
                """INSERT INTO person_media (person_id, media_id, is_primary, role, sort_order)
                   VALUES (?, ?, ?, ?, ?)
                   ON CONFLICT(person_id, media_id) DO UPDATE SET
                     is_primary = MAX(person_media.is_primary, excluded.is_primary)""",
                (pid, mid, is_prim, role, idx),
            )
            if is_prim:
                primary_mid = mid

        if primary_mid:
            cur.execute("UPDATE persons SET profile_media_id = ? WHERE id = ?", (primary_mid, pid))

        # SOUR records -> deduplicate repeated per-field Geni SOUR blocks sharing same OBJE/title
        grouped_sources = {}  # key -> {title, date, media_id, claims: set}
        for sour in indi.all("SOUR"):
            data_node = sour.first("DATA")
            sdate = data_node.first("DATE").value.strip() if (data_node and data_node.first("DATE")) else ""
            texts = [t.value.strip() for t in (data_node.all("TEXT") if data_node else []) if t.value.strip()]
            obje = sour.first("OBJE")
            mid = None
            stitle = ""
            surl = ""
            if obje:
                fn = obje.first("FILE")
                if fn and fn.value.strip() in url_to_media_id:
                    surl = fn.value.strip()
                    mid = url_to_media_id[surl]
                if obje.first("TITL"):
                    stitle = obje.first("TITL").value.strip()
            if not stitle:
                stitle = f"Geni Source ({sdate})" if sdate else "Geni Source"

            key = (mid, stitle, sdate)
            grp = grouped_sources.setdefault(key, {"title": stitle, "date": sdate, "media_id": mid, "url": surl, "claims": []})
            for t in texts:
                if t not in grp["claims"]:
                    grp["claims"].append(t)

        for grp in grouped_sources.values():
            claim_str = ", ".join(grp["claims"][:12])
            ev_type = "document" if grp["media_id"] else "record"
            conf = "high" if grp["media_id"] else "medium"
            existing_ev = None
            if grp["media_id"]:
                existing_ev = cur.execute("SELECT id FROM evidence WHERE media_id = ? AND title = ? LIMIT 1", (grp["media_id"], grp["title"])).fetchone()
            if existing_ev:
                ev_id = existing_ev[0]
            else:
                cur.execute(
                    """INSERT INTO evidence (title, evidence_type, repository, media_id, event_date, confidence)
                       VALUES (?, ?, 'Geni.com', ?, ?, ?)""",
                    (grp["title"], ev_type, grp["media_id"], grp["date"], conf),
                )
                ev_id = cur.lastrowid
            cur.execute(
                "INSERT OR IGNORE INTO person_evidence (person_id, evidence_id, claim) VALUES (?, ?, ?)",
                (pid, ev_id, claim_str),
            )

        # Extracted URL references from NOTE -> evidence
        for ref in note_refs:
            existing_ev = cur.execute("SELECT id FROM evidence WHERE url = ? LIMIT 1", (ref["url"],)).fetchone()
            if existing_ev:
                ev_id = existing_ev[0]
            else:
                conf = "high" if ref["evidence_type"] in ("civil_record", "church_record", "newspaper") else "medium"
                cur.execute(
                    """INSERT INTO evidence (title, evidence_type, repository, url, confidence)
                       VALUES (?, ?, ?, ?, ?)""",
                    (ref["title"], ref["evidence_type"], ref["repository"], ref["url"], conf),
                )
                ev_id = cur.lastrowid
            cur.execute(
                "INSERT OR IGNORE INTO person_evidence (person_id, evidence_id, claim) VALUES (?, ?, ?)",
                (pid, ev_id, "Profile reference"),
            )

    # Insert/update families & children
    for fam in fams:
        f_geni_id = geni_id_from_rfn(fam)
        husb = fam.first("HUSB")
        wife = fam.first("WIFE")
        p1 = gedcom_to_person_id.get(husb.value.strip()) if husb else None
        p2 = gedcom_to_person_id.get(wife.value.strip()) if wife else None

        marr = fam.first("MARR")
        marr_date = (marr.first("DATE").value.strip() if marr and marr.first("DATE") else "")
        marr_year = parse_year(marr_date)
        marr_place = extract_place(marr) if marr else ""

        div = fam.first("DIV")
        div_date = (div.first("DATE").value.strip() if div and div.first("DATE") else "")
        div_year = parse_year(div_date)

        rel_type = "divorced" if div is not None else ("married" if marr is not None else "partner")

        existing = cur.execute("SELECT id FROM families WHERE gedcom_id = ?", (fam.xref,)).fetchone()
        if existing:
            fid = existing[0]
            cur.execute(
                """UPDATE families SET geni_id=?, partner1_id=?, partner2_id=?, relation_type=?,
                   marriage_date=?, marriage_year=?, marriage_place=?, divorce_date=?, divorce_year=?
                   WHERE id=?""",
                (f_geni_id, p1, p2, rel_type, marr_date, marr_year, marr_place, div_date, div_year, fid),
            )
            cur.execute("DELETE FROM family_children WHERE family_id = ?", (fid,))
        else:
            cur.execute(
                """INSERT INTO families (geni_id, gedcom_id, partner1_id, partner2_id, relation_type,
                   marriage_date, marriage_year, marriage_place, divorce_date, divorce_year)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (f_geni_id, fam.xref, p1, p2, rel_type, marr_date, marr_year, marr_place, div_date, div_year),
            )
            fid = cur.lastrowid

        for idx, ch in enumerate(fam.all("CHIL")):
            cxref = ch.value.strip()
            cid = gedcom_to_person_id.get(cxref)
            if not cid:
                continue
            rel = pedi_by_child_fam.get((cxref, fam.xref), "biological")
            cur.execute(
                "INSERT OR IGNORE INTO family_children (family_id, child_id, relationship, sort_order) VALUES (?, ?, ?, ?)",
                (fid, cid, rel, idx),
            )

    # Optionally set default root person by Geni ID
    if args.root_geni_id:
        root_row = cur.execute("SELECT id FROM persons WHERE geni_id = ?", (args.root_geni_id,)).fetchone()
        if root_row:
            cur.execute(
                "INSERT INTO settings(key, value) VALUES ('root_person_id', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                (str(root_row[0]),),
            )

    conn.commit()

    # Summary stats
    counts = {
        t: cur.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
        for t in ("persons", "families", "family_children", "events", "media", "person_media", "evidence", "person_evidence")
    }
    conn.close()
    print("\n=== IMPORT COMPLETE ===")
    for k, v in counts.items():
        print(f"  {k:18s}: {v}")
    if failed_urls:
        print(f"\nFailed media downloads ({len(failed_urls)}):")
        for u, err in failed_urls[:10]:
            print(f"  {u[:80]} -> {err}")


if __name__ == "__main__":
    main()
