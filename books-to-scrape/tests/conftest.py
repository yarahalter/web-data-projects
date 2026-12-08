import sys
from pathlib import Path

# make the scraper modules importable without installing anything
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scraper"))
