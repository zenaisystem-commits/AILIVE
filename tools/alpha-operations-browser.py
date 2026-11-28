#!/usr/bin/env python3
"""Optional browser acceptance against a disposable, offline supervised Alpha."""
import os, re, shutil, subprocess, tempfile, time, json, secrets
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory(prefix='alw-operations-browser-') as tmp:
    target=Path(tmp)/'app'
    shutil.copytree(root,target,ignore=shutil.ignore_patterns('.ai-living-world', 'logs','data','docs','node_modules','.git','.env*','__pycache__'))
    token=secrets.token_hex(24)
    env={k:v for k,v in os.environ.items() if not k.startswith('ALW_')}
    env.update(HOME=tmp, ALW_SIM_TOKEN=token, ALW_OPEN_BROWSER='0', ALW_SANDBOX_PORT='0', ALW_AUTO_TICK_MS='1000')
    with (Path(tmp)/'log').open('w+') as log:
        child=subprocess.Popen(['bash','Starten.command','--offline'],cwd=target,env=env,stdout=log,stderr=subprocess.STDOUT)
        try:
            for i in range(250):
                log.seek(0); match=re.search(r'Oberflaeche: (http://127\.0\.0\.1:\d+)',log.read())
                if match: break
                if child.poll() is not None: raise RuntimeError('SERVER_EXITED')
                time.sleep(.1)
            else: raise RuntimeError('SERVER_TIMEOUT')
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=os.environ.get('ALW_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--no-proxy-server'])
                page=browser.new_page(viewport={'width':1440,'height':900}); errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(match.group(1)+'/#operator='+token,wait_until='domcontentloaded',timeout=15000)
                page.locator('#opsWatch').filter(has_text='Läuft').wait_for(timeout=15000)
                assert page.locator('#residents button.resident').count()==6
                assert page.locator('#pause').is_hidden()
                for view,panel in [('development','opsDevelopment'),('diagnostics','opsDiagnostics'),('system','opsSystem')]:
                    page.locator(f'[data-ops-view="{view}"]').click();assert page.locator('#'+panel).is_visible();assert page.locator('#worldContent').is_hidden()
                assert 'Lokale Regeln' in page.locator('#opsGeminiDetails').inner_text()
                page.set_viewport_size({'width':390,'height':844})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.locator('[data-ops-view="world"]').click();assert page.locator('#worldContent').is_visible()
                assert not errors,errors
                browser.close()
                print(json.dumps({'status':'PASS','checks':['live watchdog','six residents','read-only controls','all navigation tabs','offline API status','mobile overflow','return to world','no page errors']}))
        finally:
            if child.poll() is None:
                child.terminate()
                try:child.wait(timeout=20)
                except subprocess.TimeoutExpired:child.kill();child.wait()
