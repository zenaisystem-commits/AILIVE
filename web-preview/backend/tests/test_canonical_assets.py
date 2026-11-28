"""One public UI source; exact bytes, fail-closed paths, no alternate frontend."""
import os
import sys
from pathlib import Path
from starlette.responses import FileResponse
from starlette.requests import Request
os.environ.setdefault('SIM_DIR','/tmp/alw-fake-sim')
os.environ.setdefault('SIM_PORT','49999')
os.environ.setdefault('CORS_ORIGINS','*,https://trusted.example, https://*.evil.example ,https://user@x.example,https://p.example/path')
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server


def test_canonical_dashboard_and_renderer():
    import re
    root=Path(__file__).resolve().parents[3]
    assert not (root/'web-preview/frontend').exists()
    # Every relative ES module imported by dashboard/*.{js,mjs} must be allowlisted in server.py
    import_re=re.compile(r"""\bimport\s+(?:[^'"]*from\s+)?['"]\.\/([^'"]+)['"]""")
    for src_file in (root/'dashboard').iterdir():
        if src_file.suffix in {'.js','.mjs'} and not src_file.name.endswith('.test.mjs'):
            for target in import_re.findall(src_file.read_text(encoding='utf-8')):
                result=server.observer_asset('world',target)
                assert isinstance(result, FileResponse), f"Missing allowlist in web-preview/backend/server.py for {target}"
    for name in server.DASHBOARD_ASSETS:
        result=server.observer_asset('world',name)
        assert isinstance(result, FileResponse)
        assert Path(result.path)==root/'dashboard'/name
    for name in server.RENDER_ASSETS:
        result=server.observer_asset('world','render/'+name)
        assert isinstance(result, FileResponse)
        assert Path(result.path)==root/'render'/name
    request=Request({'type':'http','query_string':b'public=1','headers':[]})
    assert Path(server.observer_document(request).path)==root/'dashboard/index.html'
    for directory, name in [('sprites','Katalog.html'),('sprites','lamp-linen.png'),('textures','oak-floor.png'),('pbr','oak-floor.png'),('architecture','door-oak-h-open.png')]:
        assert isinstance(server.observer_asset(directory,name), FileResponse)


def test_private_and_noncanonical_paths_fail_closed():
    for directory, name in [('world','dashboard.js.orig'),('world','render/figures.test.mjs'),('world','../tools/studio/menu.js'),('world','render/../dashboard.js'),('world','render/../../simulation/data/world.sqlite'),('sprites','../secret.png'),('sprites','not-found.png'),('simulation','data/world.sqlite'),('world','.env')]:
        assert server.observer_asset(directory,name).status_code==404
