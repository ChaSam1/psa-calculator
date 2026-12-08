from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, re
root = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page(accept_downloads=True, viewport={'width':1100,'height':850})
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    def load(name, storage=None):
        html=(root/name).read_text()
        html=re.sub(r'<link[^>]*href="style.css"[^>]*>', '<style>'+ (root/'style.css').read_text()+'</style>', html)
        html=re.sub(r'<script src="([^"\n]+)"></script>', lambda m:'<script>'+(root/m.group(1)).read_text()+'</script>',html)
        setup='<script>const store='+json.dumps(storage or {})+';Object.defineProperty(window,"localStorage",{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]}});</script>'
        page.goto('about:blank'); page.set_content(html.replace('<head>','<head>'+setup,1))
    def start(mode):
        load('index.html'); page.select_option('#mode',mode);page.fill('#base','0.3');page.click('#setupForm button[type=submit]')
        assert not page.locator('#methodVisualizer').evaluate('(x)=>x.open')
        page.click('#methodVisualizer summary')
        page.locator('#methodVisualizerContent svg').first.wait_for()
    def content():return page.locator('#methodVisualizerContent').inner_text()
    start('classic')
    assert 'Linear base movement' in content()
    page.click('#high');assert '0.375' in content();assert 'halfway' in content()
    with page.expect_download() as download:page.get_by_role('button',name='Export visual history (JSON)').click()
    assert download.value.suggested_filename=='psa-visual-history.json'
    page.click('#undo');assert 'No comparisons recorded yet' in content()
    start('adaptive');page.click('[data-preference=strong-a]');assert 'Reversed confirmation' in content();assert 'Unchanged' in content()
    page.click('[data-preference=strong-b]');assert 'bound' in content();assert page.locator('#methodVisualizerContent svg').count()==2
    storage=page.evaluate('store');load('index.html',storage);page.click('#sessionResume');page.click('#methodVisualizer summary');page.locator('#methodVisualizerContent svg').first.wait_for();assert 'bound' in content()
    start('advanced')
    fields=page.locator('#advancedRatingFields input[type=number]')
    assert fields.count()==4
    for i,v in enumerate(['7','9','9','8']):fields.nth(i).fill(v)
    for checkbox in page.locator('#advancedRatingFields input[type=checkbox]').all():checkbox.check()
    page.click('#advancedSubmit');assert 'Combined score' in content();assert 'Contribution' in content()
    page.click('#advancedDiscomfort');assert 'No sensitivity recommendation' in content()
    page.set_viewport_size({'width':390,'height':844}); assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    if (root/'utilities.html').exists():
        load('utilities.html');page.fill('#sourceSens','.3');page.fill('#sourceDistance','40');page.fill('#targetDpi','1600');page.check('#sameGame');page.click('#convertForm button');page.click('#conversionVisualizer summary');assert '0.15' in page.locator('#conversionVisualizerContent').inner_text()
    if (root/'research.html').exists():
        load('research.html',{'psa.completed.results.v1':json.dumps([{'mode':'classic','game':'valorant','baseline':.3,'recommendation':.21,'searchAttempts':7,'validationAttempts':0},{'mode':'adaptive','game':'valorant','baseline':.3,'recommendation':.228,'searchAttempts':10,'validationAttempts':0}])});page.click('#compareVisualizer summary');assert page.locator('#compareVisualizerContent svg').count()==1
    if (root/'methodology-visualizer.html').exists():
        load('methodology-visualizer.html');assert page.locator('svg').count()>0
        if (root/'bayesian-engine.js').exists():
            page.click('[data-demo=strong-a]');assert 'Median before' in page.locator('#examplePlot').inner_text();page.click('#demoReset');assert 'No comparisons recorded' in page.locator('#examplePlot').inner_text()
    if (root/'bpsa.html').exists():
        load('bpsa.html');page.fill('#bpsaBase','.325');page.click('#bpsaSetupForm button');page.click('#bpsaVisualizer summary');page.locator('#bpsaVisualizerContent svg').first.wait_for();assert 'Posterior probability mass' in page.locator('#bpsaVisualizerContent').inner_text()
        page.click('[data-bpsa=strong-a]');assert 'Median before' in page.locator('#bpsaVisualizerContent').inner_text();assert page.locator('#bpsaVisualizerContent .methodPrevious').count()==1
        page.click('#bpsaUndo');assert 'No comparisons recorded' in page.locator('#bpsaVisualizerContent').inner_text()
        page.click('#bpsaDiscomfort');assert 'No recommendation is available' in page.locator('#bpsaVisualizerContent').inner_text()
    assert not errors,errors
    print('Browser visualizer checks passed:',root.name)
    browser.close()
