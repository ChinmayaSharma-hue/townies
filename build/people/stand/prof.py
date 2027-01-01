# CPU profile of a run at 1,000 households: prints self time by function
import sys, json, pathlib; sys.path.insert(0,'tests'); from playwright.sync_api import sync_playwright
ROOT=pathlib.Path('.').resolve()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome'); g=b.new_page()
    def serve(r):
        u=r.request.url.split('town.test/',1)[1]; 
        if u=='': return r.fulfill(body='<title>t</title>',content_type='text/html')
        r.fulfill(body=(ROOT/u).read_bytes(),content_type='text/javascript')
    g.route('http://town.test/**',serve); g.goto('http://town.test/'); c=g.context.new_cdp_session(g); c.send('Profiler.enable'); c.send('Profiler.setSamplingInterval',{'interval':200})
    g.evaluate("async()=>{window.E=await import('/engine/index.js');window.S=E.create(3,{households:1000});for(let i=0;i<4;i++)E.month(S)}"); c.send('Profiler.start'); g.evaluate("()=>{for(let i=0;i<15;i++)E.month(S)}"); p=c.send('Profiler.stop')['profile']
    n={x['id']:x for x in p['nodes']}; t={}
    for i,d in zip(p['samples'],p['timeDeltas']): f=n[i]['callFrame']; k=(f['url'].split('/')[-1],f['functionName'],f['lineNumber']+1); t[k]=t.get(k,0)+d/1000/15
    for k,v in sorted(t.items(),key=lambda x:-x[1]):
        if k[0] in('people.js','homes.js','state.js','rng.js','money.js') and v>.15: print('%.2f ms'%v,*k)
    b.close()
