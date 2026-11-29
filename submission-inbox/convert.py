#!/usr/bin/env python3
"""Convert non-web-renderable submission files to PDF with LibreOffice,
then annotate web/data.json with a per-file `view` path (what the frontend
should load in the iframe). Safe to re-run; skips already-converted files.
"""
import json
import os
import subprocess

WEB = "web"
DATA = os.path.join(WEB, "data.json")

# Rendered directly by the browser in an <iframe> / media tag.
RENDERABLE = {"pdf", "txt", "md", "png", "jpg", "jpeg", "gif", "webp", "svg",
              "html", "htm", "mp4", "webm", "mov"}
# Spreadsheets: kept as-is and rendered as a table in the browser (SheetJS),
# NOT converted to PDF.
SPREADSHEET = {"xlsx", "xls", "xlsm", "ods", "csv"}
# Handed to LibreOffice for PDF conversion.
CONVERTIBLE = {"docx", "doc", "odt", "rtf", "pptx", "ppt", "odp", "pages", "key"}

SOFFICE = "soffice"


def convert_to_pdf(src_abs):
    out_dir = os.path.dirname(src_abs)
    try:
        subprocess.run(
            [SOFFICE, "--headless", "--convert-to", "pdf", "--outdir",
             out_dir, src_abs],
            check=True, capture_output=True, timeout=120,
        )
    except Exception as e:
        print(f"    ! convert failed: {os.path.basename(src_abs)} ({e})")
        return None
    pdf = os.path.splitext(src_abs)[0] + ".pdf"
    return pdf if os.path.exists(pdf) else None


def main():
    data = json.load(open(DATA, encoding="utf-8"))
    converted = 0
    for sub in data["submissions"]:
        for f in sub["files"]:
            ext = (f.get("ext") or "").lower()
            if ext in RENDERABLE or ext in SPREADSHEET:
                f["view"] = f["path"]      # spreadsheets render client-side
                continue
            if ext in CONVERTIBLE:
                src_abs = os.path.join(WEB, f["path"])
                pdf_abs = os.path.splitext(src_abs)[0] + ".pdf"
                if not os.path.exists(pdf_abs):
                    print(f"  converting {f['filename']} ...")
                    result = convert_to_pdf(src_abs)
                    if result:
                        converted += 1
                    else:
                        f["view"] = None
                        continue
                f["view"] = os.path.relpath(pdf_abs, WEB).replace(os.sep, "/")
            else:
                f["view"] = None  # download-only (e.g. .mov handled above, .zip)
    json.dump(data, open(DATA, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    print(f"\nDone. Converted {converted} file(s) to PDF. Updated {DATA}.")


if __name__ == "__main__":
    main()
