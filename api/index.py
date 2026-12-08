import importlib.util
import os

_BACKEND_APP = os.path.abspath(
    os.path.join(
        os.path.dirname(__file__),
        "..",
        "Campus-Lost-Found-Tugas11",
        "campus-lost-found",
        "backend",
        "app.py",
    )
)
_spec = importlib.util.spec_from_file_location("campus_backend_app", _BACKEND_APP)
assert _spec is not None and _spec.loader is not None
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)
app = _mod.app
