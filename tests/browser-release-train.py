from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os, re, mimetypes, sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    page=browser.new_page(accept_downloads=True)
    page.set_default_timeout(4000)
    errors=[]; page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    current = None
    def load(name, params=None, storage=None):
        global current
        current = name
        page.goto('about:blank')
        html=(root/name).read_text()
        html=re.sub(r'<link[^>]*href="style.css"[^>]*>', '<style>'+ (root/'style.css').read_text()+'</style>', html)
        html=re.sub(r'<script src="([^"\n]+)"></script>', lambda m:'<script>'+(root/m.group(1)).read_text()+'</script>',html)
        setup = "<script>const store = " + json.dumps(storage or {}) + "; Object.defineProperty(window, 'localStorage', {value: {getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}}});</script>"
        page.set_content(re.sub(r'<head>', '<head>'+setup, html, count=1))
        if params:
            for id,value in params.items():page.fill(id,value)
    def reload():load(current,storage=page.evaluate('store'))
    load('index.html')
    page.fill('#gameSearch','overwatch'); assert page.locator('#game option[value=apex]').evaluate('(x)=>x.hidden')
    page.select_option('#game','overwatch');page.fill('#base','3.05');page.select_option('#mode','adaptive');page.locator('#stepSetup summary').click();page.fill('#sensitivityStep','.01');page.click('#setupForm button[type=submit]')
    assert page.locator('#adaptiveComparison').is_visible(); assert page.locator('#game').is_disabled(); assert page.locator('#adaptiveA').inner_text().endswith('%')
    page.click('[data-preference=strong-a]');p0=page.locator('#adaptiveA').inner_text();reload();page.click('#sessionResume');assert page.locator('#adaptiveA').inner_text()==p0
    page.click('#adaptiveRestart');load('utilities.html');page.fill('#sourceSens','.3');page.fill('#sourceDistance','40');page.fill('#targetDpi','1600');page.check('#sameGame');page.click('#convertForm button');assert '0.15' in page.locator('#utilityResult').inner_text()
    if (root/'research.html').exists():
        load('index.html');page.fill('#base','.3');page.click('#setupForm button[type=submit]');
        for i in range(7):page.click('#high')
        page.locator('#result').get_by_role('button',name='Save result to history').click();assert len(page.evaluate("JSON.parse(store['psa.completed.results.v1'])"))==1
        history_storage=page.evaluate('store');load('research.html',storage=history_storage);assert page.locator('#savedResults tr').count()==1
        load('index.html');page.select_option('#mode','advanced');page.fill('#base','.3');page.locator('#advancedSetup details').first.locator('summary').click();page.select_option('#advancedProfile','custom');page.fill('#weightPerformance','75');page.select_option('#advancedBudget','research');page.click('#setupForm button[type=submit]');assert '24' in page.locator('#adaptiveCount').inner_text();reload();page.click('#sessionResume');assert '24' in page.locator('#adaptiveCount').inner_text();
        with page.expect_download() as download:page.click('#advancedCSV')
        assert download.value.suggested_filename=='psa-comparisons.csv';page.click('#adaptiveRestart');load('research.html');assert page.locator('#reports').is_visible()
    if (root/'bpsa.html').exists():
        load('bpsa.html',{'#bpsaBase':'.3'});page.click('#bpsaSetupForm button');assert page.locator('#bpsaPair').is_visible();a=page.locator('#bpsaA').inner_text();page.click('[data-bpsa=strong-a]');reload();page.click('#bpsaResume');assert '2' in page.locator('#bpsaRound').inner_text();page.click('#bpsaUndo');assert page.locator('#bpsaA').inner_text()==a
        page.click('[data-bpsa=strong-a]');page.click('#bpsaFinish');assert page.locator('#bpsaResult').is_visible();page.click('#bpsaValidate');
        if page.locator('#bpsaPair').is_visible():page.click('#bpsaDiscomfort');assert page.locator('#bpsaRecommendation').inner_text()=='No recommendation'
        page.click('#bpsaRestart');page.locator('#bpsaSetup details summary').click();page.check('#bpsaHybrid');page.check('#bpsaObjective');page.fill('#bpsaMetric','Tracking');page.click('#bpsaSetupForm button');
        for s in ['A','B']:
            page.fill('#bpsa'+s+'Performance','8');page.fill('#bpsa'+s+'Comfort','8');page.check('#bpsa'+s+'Adapted');
            for i in range(3):page.fill('#bpsa'+s+'Run'+str(i),'100' if s=='A' else '110')
        page.click('#bpsaEvaluation button[type=submit], #bpsaEvaluation button.primary');assert 'Hybrid response' in page.locator('#bpsaFeedback').inner_text();reload();page.click('#bpsaResume');assert '2' in page.locator('#bpsaRound').inner_text();
        with page.expect_download() as download:page.click('#bpsaExport')
        assert download.value.suggested_filename=='psa-bpsa-research.json';page.click('#bpsaRestart');
        if 'value="bayesian"' in (root/'index.html').read_text():
            load('index.html');page.select_option('#mode','bayesian');assert 'Bayesian preference learning' in page.locator('#modeInfo').inner_text()
    assert not errors, errors
    print('Inlined Chromium checks passed (emulated storage; no real-origin navigation):',root.name)
    browser.close()
