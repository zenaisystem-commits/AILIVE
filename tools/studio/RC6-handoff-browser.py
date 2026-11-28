#!/usr/bin/env python3
"""Chromium DOM test of draft receipt. Simulated transport; real menu modules.
No external provider, no real world and no persisted notes. Run from any directory.
"""
from pathlib import Path
import json, re
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
html=re.sub(r'<script[^>]*>\s*</script>','',(root/'menu.html').read_text())
html=re.sub(r'<link[^>]+>','',html)
draft=dict(schema=1,runId='run-test',worldId='ai-living-world-main',version=500,minute=600,personId='mia',kind='event',event=dict(sequence=420,minute=590,type='ActionStartedV2'),title='Journal: Aktion begonnen',observation='Aktion begonnen',question='Journal prüfen')
fragment='#'+urlencode({'researchDraft':json.dumps(draft)})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html);page.add_style_tag(content=(root/'../../dashboard/dashboard.css').read_text());page.add_style_tag(content=(root/'menu.css').read_text())
 # about:blank fixture cannot change its origin or navigate a real local Studio.
 # Only bootstrap location and history are substituted, never the draft parser or form.
 menu=(root/'menu.js').read_text().replace('location.hash','window.fixtureHash').replace('window.fixtureHash=view','window.fixtureHash="#"+view').replace("history.replaceState(null,'',location.pathname+'#research');","window.fixtureHash='#research';")
 page.evaluate('''async ({menu,parser,fragment})=>{
 window.fixtureHash=fragment;window.fixtureWrites=[];window.fixtureItems=[];
 Object.defineProperty(window,'sessionStorage',{value:{getItem:k=>k==='alw-studio-token'?'fixture-token':null,setItem(){throw Error('Unexpected token write');}}});
 window.fetch=async(path,opt={})=>{let result={};if(opt.method==='POST'){const body=JSON.parse(opt.body);window.fixtureWrites.push({path,body});if(path==='/api/research'){const item={id:'fixture',revision:1,source:body.source,fields:body.fields,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};window.fixtureItems.push(item);result={item};}}else if(path==='/api/research'){result={items:window.fixtureItems};}else if(path==='/api/status'){return new Response(JSON.stringify({error:'FIXTURE_NO_SERVER'}),{status:401});}else if(path==='/api/patch/release'){result={release:{state:'NONE'}};}return new Response(JSON.stringify(result),{status:200});};
 const url=URL.createObjectURL(new Blob([parser],{type:'text/javascript'}));const main=URL.createObjectURL(new Blob([menu.replace("'./research-handoff.mjs'",JSON.stringify(url))],{type:'text/javascript'}));await import(main);
 }''',{'menu':menu,'parser':(root/'research-handoff.mjs').read_text(),'fragment':fragment})
 page.locator('#researchEditor').wait_for();assert page.locator('#researchTitle').input_value()==draft['title'];assert page.locator('#researchKind').input_value()=='observation';assert '#420' in page.locator('#researchReproduction').input_value();assert 'nicht kanonisch verifiziert' in page.locator('#researchReproduction').input_value();assert not page.evaluate('window.fixtureWrites')
 assert page.evaluate('window.fixtureHash')=='#research';assert page.locator('#researchUnlink').is_visible();page.locator('#researchUnlink').click();assert '#420' in page.locator('#researchReproduction').input_value()
 page.locator('#researchKind').select_option('bug');page.locator('#saveResearch').click();page.locator('#researchEditor').wait_for(state='hidden');writes=page.evaluate('window.fixtureWrites');assert len(writes)==1 and writes[0]['path']=='/api/research';assert writes[0]['body']['source'] is None and writes[0]['body']['fields']['kind']=='bug';assert '#420' in writes[0]['body']['fields']['reproduction'];assert not errors,errors
 # RC7: primary navigation visible, mobile secondary menu closes on selection.
 for width,height in [(1440,900),(768,1024),(390,844)]:
  page.set_viewport_size({'width':width,'height':height})
  page.evaluate("window.fixtureHash='#home';window.dispatchEvent(new Event('hashchange'))")
  assert page.locator('[data-panel=home]').is_visible()
  assert page.locator('.first-run-steps > li').count()==3
  before=len(page.evaluate('window.fixtureWrites'))
  for target in ['recovery','world','project','tools']:
   btn=page.locator(f'.first-run-steps [data-go={target}]');assert btn.is_visible();assert btn.bounding_box()['height']>=44
   btn.click();page.evaluate("window.dispatchEvent(new Event('hashchange'))");assert page.locator(f'[data-panel={target}]').is_visible()
   page.evaluate("window.fixtureHash='#home';window.dispatchEvent(new Event('hashchange'))")
  assert len(page.evaluate('window.fixtureWrites'))==before

  for name in ['world','runs','research','planning','settings','recovery']:
   assert page.locator(f'.menu-nav [data-nav={name}]').is_visible()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  if not page.locator('.nav-more').evaluate('(e)=>e.open'):page.locator('.nav-more summary').click()
  assert page.locator('.menu-nav [data-nav=project]').is_visible()
  page.evaluate("window.fixtureHash='#project';window.dispatchEvent(new Event('hashchange'))")
  assert page.locator('[data-panel=project]').is_visible()
  if width<=760:
   assert page.locator('.nav-more').evaluate('(e)=>!e.open')
   assert page.locator('.nav-more summary').inner_text()=='Spielstände'
  else:page.locator('.nav-more summary').click()
  assert not errors,errors
 print('PASS: real menu draft form, provenance, no automatic POST, optional unlink, explicit save only, no JS errors');b.close()
