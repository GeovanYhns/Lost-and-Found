import os
import sys

BACKEND_DIR = os.path.abspath(
    os.path.join(
        os.path.dirname(__file__),
        "..",
        "Campus-Lost-Found-Tugas11",
        "campus-lost-found",
        "backend",
    )
)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import app
