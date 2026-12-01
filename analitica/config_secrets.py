import os
from pathlib import Path


def get_secret(name: str) -> str | None:
    file_path = os.environ.get(f"{name}_FILE")
    if file_path:
        value = Path(file_path).read_text(encoding="utf-8")
        if value.endswith("\r\n"):
            return value[:-2]
        if value.endswith("\n"):
            return value[:-1]
        return value
    return os.environ.get(name)
