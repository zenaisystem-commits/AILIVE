import subprocess,pathlib,json,re,os,signal,time,concurrent.futures,tempfile
r=pathlib.Path('/mnt/data/rc20_qa18_work/AI_Living_World');d=pathlib.Path('/tmp/qa19');plan=json.load(open(d/'plan.json'))
# Prioritize remaining short tests; isolate per-process homes and logs.
selected=list(range(43,79))+list(range(81,104))+[105,108,120,121,123,124,125,126,127,42,79,80,104,106,107,109,110,111,113,114,115,116,117,118,119,122,112]
end=time.monotonic()+240

def run(i):
 p=plan[i-1];log=d/f'g{i}.txt';remaining=end-time.monotonic()
 if remaining<8:return dict(number=i,id=p['id'],status='NOT_RUN',tests=0,passed=0,failed=0)
 with tempfile.TemporaryDirectory(prefix='qa19-home-') as home,log.open('w') as f:
  env={k:v for k,v in os.environ.items() if k in ['PATH','LANG','LC_ALL','SYSTEMROOT','WINDIR','TMPDIR','TMP','TEMP']};env.update(HOME=home,USERPROFILE=home)
  proc=subprocess.Popen([p['command'],*p['args']],cwd=r,env=env,stdout=f,stderr=subprocess.STDOUT,start_new_session=True)
  try: code=proc.wait(timeout=min(remaining,p['timeoutMs']/1000))
  except subprocess.TimeoutExpired:
   try:os.killpg(proc.pid,signal.SIGTERM);proc.wait(timeout=2)
   except (ProcessLookupError,subprocess.TimeoutExpired):
    try:os.killpg(proc.pid,signal.SIGKILL)
    except ProcessLookupError:pass
    proc.wait()
   code=None
 s=log.read_text(errors='replace'); get=lambda k:[int(x) for x in re.findall(r'^(?:#|ℹ)\s+'+k+r'\s+(\d+)\s*$',s,re.M)]
 tests,passed,failed=get('tests'),get('pass'),get('fail');status='PASS' if code==0 and (not p['expectTests'] or tests and sum(tests)==sum(passed) and sum(failed)==0) else 'TIMEOUT' if code is None else 'FAIL'
 return dict(number=i,id=p['id'],status=status,exitCode=code,tests=sum(tests),passed=sum(passed),failed=sum(failed))
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
 results=[]
 for fut in concurrent.futures.as_completed([ex.submit(run,i) for i in selected]):
  row=fut.result();results.append(row);tmp=d/'parallel.json.tmp';tmp.write_text(json.dumps(sorted(results,key=lambda x:x['number']),indent=2));tmp.replace(d/'parallel.json');print(row,flush=True)
