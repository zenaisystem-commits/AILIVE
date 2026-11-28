"""Compatibility entrypoint: export current content preview instead of a fixed six-recipe list."""
from pathlib import Path
import subprocess,sys,tempfile,shutil
with tempfile.TemporaryDirectory(prefix="alw-meals-") as tmp:
    subprocess.run([sys.executable,str(Path(__file__).with_name("content-asset-preview.py")),tmp],check=True)
    shutil.copyfile(Path(tmp)/"preview.png",sys.argv[1])
