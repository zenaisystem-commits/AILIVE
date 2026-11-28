#!/usr/bin/env python3
"""Offline Chromium UI regression with a captured real Alpha API snapshot.
No browser requests reach the live server. Temporary test world only, no private saves.
Usage: python tools/alpha-ui-layout-browser.py [--screenshot /path/to/preview.png]
"""
from pathlib import Path
import argparse, base64, json, re, subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser();parser.add_argument('--screenshot',type=Path);parser.add_argument('--operator',action='store_true');args=parser.parse_args()
# Capture a real API response through Node; no production files or credentials.
state=json.loads(subprocess.check_output(['node','--disable-warning=ExperimentalWarning','--input-type=module','-e', '''
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {prepareAlphaSave} from './simulation/sandbox-web/alpha-home-save.mjs';import {ALPHA_HOME_ID,alphaHomeOptions} from './simulation/sandbox-web/alpha-home-profile.mjs';import {createSandboxServer} from './simulation/sandbox-web/server.mjs';
const dir=mkdtempSync(join(tmpdir(),'alw-ui-layout-'));const token='fixture-only-operator-token-0123456';let app;
try{const {db}=prepareAlphaSave(dir);app=createSandboxServer({databaseFile:db,port:0,token,seed:17,alphaHomeProfile:ALPHA_HOME_ID,...alphaHomeOptions(),autoTickMs:1000,observationOnly:true});const port=await app.start();await new Promise(r=>setTimeout(r,7000));const base='http://127.0.0.1:'+port;const world=await (await fetch(base+'/api/state')).json();const events=await (await fetch(base+'/api/events?after=0')).json();const dossiers={};for(const id of ['nora','mia'])dossiers[id]=await (await fetch(base+'/api/alpha/resident?personId='+id,{headers:{Authorization:'Bearer '+token}})).json();console.log(JSON.stringify({world,events,dossiers}));}finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
'''],cwd=root,text=True,timeout=60))
assert state['world']['ok'] and state['world']['world']['alphaHomeProfile']=='ALPHA_HOME_V1'
assert len(state['world']['world']['residents'])==6
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 # The execution environment blocks Chromium network navigation. Use an
 # about:blank DOM with locally loaded modules, captured API, and local images.
 # Only fixture bootstrap substitutes the URL/public flag; production files are untouched.
 html=re.sub(r'<link[^>]+>','',(root/'dashboard/index.html').read_text())
 html=re.sub(r'<script[^>]*>\s*</script>','',html)
 page.set_content(html);page.add_style_tag(content=(root/'dashboard/editor.css').read_text())
 modules={f'render/{f.name}':f.read_text() for f in (root/'render').glob('*.mjs') if not f.name.endswith('.test.mjs')}
 for name in ('dashboard.js','editor.js','semantics.mjs'):modules[name]=(root/'dashboard'/name).read_text()
 modules['dashboard.js']=modules['dashboard.js'].replace('const pageConfig=new URLSearchParams(location.search);',"const pageConfig=new URLSearchParams("+("''" if args.operator else "'public=1'")+");").replace("const API_BASE=pageConfig.get('api')||location.origin;","const API_BASE='https://fixture.invalid';")
 if args.operator:
  modules['dashboard.js']=modules['dashboard.js'].replace("new URLSearchParams('');", "new URLSearchParams('studio=world&menu=4311&run=run-test');")
  modules['dashboard.js']=modules['dashboard.js'].replace('location.hostname',"'127.0.0.1'").replace('location.port',"'4310'").replace('location.origin',"'http://127.0.0.1:4310'").replace("const API_BASE='https://fixture.invalid';","const API_BASE='http://127.0.0.1:4310';")
  # The test browser cannot navigate the loopback server; capture the actual target instead.
  modules['editor.js']=modules['editor.js'].replace('location.assign(url);','window.fixtureHandoff=url;')
 assets={}
 for prefix,folder in [('sprites','sprites'),('architecture','architecture-sprites'),('pbr','pbr-library'),('textures','textures')]:
  for f in (root/'render'/folder).glob('*.png'):assets[f'/{prefix}/{f.name}']='data:image/png;base64,'+base64.b64encode(f.read_bytes()).decode()
 page.evaluate(r'''async ({state,modules,assets,operator})=>{
  window.fixtureOffline=false;window.fixtureWrites=[];window.fixtureState=state.world;window.fixtureOriginal=structuredClone(state.world);
  for(const name of ['localStorage','sessionStorage']){const store=new Map();if(operator&&name==='sessionStorage')store.set('alw-token','fixture-only-operator-token-0123456');Object.defineProperty(window,name,{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}});}
  window.fetch=async (url,options={})=>{const u=new URL(String(url),'https://fixture.invalid');if(options.method&&options.method!=='GET'){window.fixtureWrites.push(u.pathname);return new Response(JSON.stringify({ok:false,error:'READ_ONLY_TEST'}),{status:403});}
   const data=u.pathname==='/api/state'?(window.fixtureOffline?{ok:false,error:'SIMULATION_STOPPED'}:window.fixtureState):u.pathname==='/api/events'?(u.searchParams.get('after')==='0'?state.events:{ok:true,feed:{items:[],hasMore:false,nextCursor:state.world.world.version,throughVersion:state.world.world.version}}):u.pathname==='/api/alpha/resident'&&operator?state.dossiers[u.searchParams.get('personId')]??{ok:false,error:'UNKNOWN_NPC'}:{ok:false,error:'FIXTURE_UNAVAILABLE'};return new Response(JSON.stringify(data),{status:data.ok?200:404,headers:{'Content-Type':'application/json'}});};
  const NativeImage=window.Image,src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');window.Image=function(...args){const img=new NativeImage(...args);Object.defineProperty(img,'src',{get(){return src.get.call(this)},set(v){if(assets[v])src.set.call(this,assets[v]);else queueMicrotask(()=>this.onerror?.());}});return img;};
  const urls=new Map();function moduleUrl(name){if(urls.has(name))return urls.get(name);if(!modules[name])throw Error('Missing fixture module '+name);const dir=name.includes('/')?name.slice(0,name.lastIndexOf('/')+1):'';const source=modules[name].replace(/(from\s*['"])(\.\/[^'"]+)(['"])/g,(_,a,rel,z)=>a+moduleUrl(dir+rel.slice(2))+z);const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));urls.set(name,url);return url;}
  await import(moduleUrl('dashboard.js'));await import(moduleUrl('editor.js'));
 }''',{'state':state,'modules':modules,'assets':assets,'operator':args.operator})
 page.locator('#connection').filter(has_text='Freie Beobachtung').wait_for(timeout=15000)
 page.locator('#homeFood').filter(has_text=str(state['world']['world']['lifeSummary']['fridge']['bread']+state['world']['world']['lifeSummary']['fridge']['apple'])).wait_for()
 assert page.locator('[data-bpane=home]').is_visible();assert page.locator('#toggleLeft').inner_text()=='Bewohner & Welt';assert page.locator('#toggleBottom').inner_text()=='Auswertung';assert page.locator('#residents button.resident').count()==6
 assert page.locator('#homeWater').inner_text()==str(state['world']['world']['settlementCapacity']['utilityWater']['readyInHouse'])
 if args.operator:
  page.locator('[data-btab=research]').click();page.locator('#researchNewNote').wait_for()
  page.locator('#researchPerson').select_option('mia');page.locator('#researchNewNote').click()
  draft=page.evaluate("JSON.parse(new URLSearchParams(new URL(window.fixtureHandoff).hash.slice(1)).get('researchDraft'))")
  assert draft['runId']=='run-test' and draft['personId']=='mia' and draft['event'] is None
  assert 'fixture-only-operator-token' not in page.evaluate('window.fixtureHandoff')
  page.locator('#researchPerson').select_option('');page.locator('#researchRoutine').check()
  if page.locator('#researchEvidence .research-handoff').count():
   page.locator('#researchEvidence .research-handoff').first.click();d=page.evaluate("JSON.parse(new URLSearchParams(new URL(window.fixtureHandoff).hash.slice(1)).get('researchDraft'))");assert d['event']['sequence']<=d['version']
  if args.screenshot:page.screenshot(path=str(args.screenshot),animations='disabled')
  page.locator('#socialTab').click();page.locator('#socialNetworkResident').select_option('nora');page.locator('#openSocialNetwork').click()
  page.locator('#alphaEvidenceDetails .dossier-group').first.wait_for(timeout=10000)
  assert page.locator('#alphaEvidenceDetails .dossier-group').count()==5
  assert 'Entscheidungen & Ergebnisse' in page.locator('#alphaEvidenceDetails .dossier-group').nth(1).inner_text()
  assert 'Keine verknüpfte Ursachenkette' in page.locator('#alphaEvidenceDetails .dossier-group').nth(1).text_content()
  assert 'Nora' in page.locator('#inspectorTitle').inner_text();assert 'Stand:' in page.locator('#alphaEvidenceStatus').inner_text()
  page.locator('.social-network').wait_for()
  assert page.locator('.social-node').count()==5
  assert page.locator('.social-pair').count()==5
  page.locator('.social-pair').filter(has_text='Mia').click()
  assert 'Nora → Mia' in page.locator('.social-detail').inner_text()
  assert page.locator('.social-pair[aria-pressed=true]').count()==1
  page.locator('.social-node').filter(has_text='Mia').click()
  assert 'Nora → Mia' in page.locator('.social-detail').inner_text()
  page.locator('.social-network').scroll_into_view_if_needed()
  page.locator('.social-detail button').click();assert page.locator('#inspectorTitle').inner_text()=='Mia'
  assert page.locator('.social-network').count()==0
  assert page.locator('#alphaEvidenceDetails .dossier-group').count()==0
  page.locator('#alphaEvidenceRefresh').click();page.locator('#alphaEvidenceDetails .dossier-group').first.wait_for(timeout=10000)
  page.evaluate('''() => { const s=structuredClone(window.fixtureState); s.world.version++; s.access={mode:'public-observer'}; window.fixtureState=s; }''')
  page.locator('#secEvidence').wait_for(state='hidden',timeout=10000);assert page.locator('#alphaEvidenceDetails .dossier-group').count()==0
  assert page.locator('.social-network').count()==0
  page.locator('[data-btab=research]').click();assert page.locator('#researchHandoff').is_hidden();assert page.evaluate('window.ALW.researchHandoffUrl({})') is None
  page.locator('#socialTab').click();assert page.locator('#socialNetworkControls').is_hidden()
  assert not page.evaluate('window.fixtureWrites');assert not errors,errors
  print('PASS: captured authenticated resident dossiers, switch clears private evidence, public downgrade clears private DOM, no writes or JS errors');b.close();raise SystemExit(0)
 page.locator('#shortcutsBtn').click();assert page.locator('#shortcuts').is_visible();assert 'Bewohner & Welt' in page.locator('#shortcuts').inner_text();page.locator('[data-testid=shortcuts-close]').click()
 page.locator('#mapOnly').click();assert page.locator('#mapOnly').get_attribute('aria-pressed')=='true';assert page.locator('#dockLeft').is_hidden() and page.locator('#dockRight').is_hidden() and page.locator('#dockBottom').is_hidden();page.locator('#resetLayout').click()
 page.locator('#socialTab').click();assert page.locator('#socialNetworkControls').is_hidden();page.locator('#residentTab').click()
 assert page.locator('#settingsBtn').is_hidden();assert page.locator('.toolbar').is_hidden();assert page.locator('[data-btab=city]').is_hidden()
 page.locator('[data-testid=resident-nora]').click();assert page.locator('#inspectorTitle').inner_text()=='Nora'
 assert page.locator('#secEvidence').is_hidden();assert page.locator('#secPersonalChronicle').is_visible()
 assert 'geladenen öffentlichen' in page.locator('#personalCoverage').inner_text()
 page.locator('#personalTrend').click();assert page.locator('[data-bpane=history]').is_visible();assert 'Nora · Hunger' in page.locator('#chartLegend').inner_text()
 page.locator('[data-testid=resident-mia]').click();assert 'Mia · Hunger' in page.locator('#chartLegend').inner_text()
 page.locator('[data-testid=resident-nora]').click()
 page.locator('[data-btab=journal]').click();assert page.locator('[data-bpane=journal]').is_visible()
 page.locator('[data-btab=home]').click();assert page.locator('[data-bpane=home]').is_visible()
 page.locator('#resetLayout').click();assert page.locator('[data-bpane=home]').is_visible()
 page.locator('[data-btab=research]').click();assert page.locator('[data-bpane=research]').is_visible()
 assert page.locator('#researchPerson option').count()==7;assert page.locator('#researchHandoff').is_hidden()
 page.locator('#researchPerson').select_option(index=1);page.locator('#researchRoutine').check()
 assert 'geladene öffentliche Einträge' in page.locator('#researchCoverage').inner_text()
 page.locator('#researchPerson').select_option(index=0)
 if state['events']['feed']['items']:
  assert page.locator('#researchEvidence .research-event').count()>0
 page.locator('#researchTrends').click();assert page.locator('[data-bpane=history]').is_visible()
 for series in ['food','water','work']:page.locator(f'[data-series={series}]').click();assert page.locator('#historyChart').is_visible()
 # Synthetic condition applied only to the fixture, not the simulation. It verifies the new UI hints.
 page.evaluate('''() => { const s=structuredClone(window.fixtureState); s.world.version++; s.world.settlementCapacity.utilityWater.readyInHouse=0; s.world.settlementCapacity.utilityWater.atSource=120; window.fixtureState=s; }''')
 page.locator('[data-btab=research]').click();page.locator('#researchSignals').filter(has_text='Wasserverteilung').wait_for(timeout=10000)
 page.locator('#researchSignals button').filter(has_text='Wasserverteilung').click();assert page.locator('#researchCategory').input_value()=='SUPPLY'
 page.locator('[data-btab=home]').click();page.locator('#homeWater').filter(has_text='0').wait_for()
 page.evaluate('''() => { const s=structuredClone(window.fixtureOriginal); s.world.version=window.fixtureState.world.version+1; window.fixtureState=s; }''')
 page.locator('#homeWater').filter(has_text=str(state['world']['world']['settlementCapacity']['utilityWater']['readyInHouse'])).wait_for(timeout=10000)
 page.locator('#resetCamera').click();page.wait_for_timeout(800)
 if args.screenshot:
  page.locator('#personalTrend').click();page.screenshot(path=str(args.screenshot),animations='disabled');page.locator('[data-btab=home]').click()
 for width,height in [(1024,768),(768,1024),(390,844)]:
  page.set_viewport_size({'width':width,'height':height});page.locator('#resetLayout').click()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  assert page.locator('#world').bounding_box()['width']>180
  if width<=1000:
   for name in ['mapOnly','toggleLeft','toggleRight','toggleBottom']:
    bounds=page.locator('#'+name).bounding_box();assert bounds['height']>=44 and bounds['x']>=0 and bounds['x']+bounds['width']<=width
   assert page.locator('#dockLeft').is_hidden() and page.locator('#dockRight').is_hidden()
   page.locator('#toggleLeft').click();assert page.locator('#dockLeft').is_visible()
   page.locator('[data-testid=resident-nora]').click();assert page.locator('#dockRight').is_visible() and page.locator('#dockLeft').is_hidden()
   page.locator('#toggleBottom').click();assert page.locator('#dockBottom').is_visible() and page.locator('#dockRight').is_hidden()
   page.locator('[data-btab=home]').click();assert page.locator('#homeFood').is_visible()
   page.locator('[data-btab=research]').click();assert page.locator('#researchPerson').is_visible()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 page.evaluate('window.fixtureOffline=true');page.locator('#homeFreshness').filter(has_text='Verbindung unterbrochen').wait_for(timeout=10000,state='attached')
 page.locator('#researchFreshness').filter(has_text='Verbindung unterbrochen').wait_for(timeout=10000)
 assert page.locator('#researchFreshness').get_attribute('data-stale')=='true'
 assert not page.evaluate('window.fixtureWrites');assert not errors,errors
 print('PASS: real captured Alpha snapshot, household metrics, six residents, public read-only, navigation, responsive docks 1440/1024/768/390, analysis filters, synthetic water warning, trends, stale state, no JS errors');b.close()
