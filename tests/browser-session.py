from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import os

root = Path(__file__).resolve().parents[1]
# Inline the page and emulate the storage API across simulated reloads. The
# sandbox blocks navigation to real origins; this tests the app's save/restore logic.
html = (root / 'index.html').read_text().replace('<link href="style.css" rel="stylesheet"/>', '<style>' + (root / 'style.css').read_text() + '</style>')
for name in ['release-version.js','engine.js','games.js','format.js','adaptive-engine.js','advanced-scoring.js','research.js','advanced-ui.js','adaptive-ui.js','session-store.js','game-ui.js','method-visualizer.js','app.js','utility-links.js','result-history.js','result-history-ui.js']:
    html = html.replace(f'<script src="{name}"></script>', '<script>' + (root / name).read_text() + '</script>')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox'])
    page = browser.new_page(accept_downloads=True)
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog', lambda dialog: dialog.accept())
    def load(storage=None):
        page.goto('about:blank')
        setup = "<script>const store = " + json.dumps(storage or {}) + "; Object.defineProperty(window, 'localStorage', {value: {getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}}});</script>"
        page.set_content(html.replace('<head>', '<head>' + setup))
    def reload():
        load(page.evaluate('store'))
    load()
    def start(mode):
        page.fill('#base', '0.300')
        page.select_option('#mode', mode)
        if mode == 'advanced':
            page.check('#advancedObjective')
            page.fill('.scenarioName', 'Tracking')
        page.click('#setupForm button[type=submit]')
    def pair():
        return tuple(page.locator('#adaptive' + s).inner_text() for s in ['A', 'B'])
    def resume():
        reload()
        assert page.locator('#sessionResume').is_visible(), page.locator('#sessionStatus').inner_text()
        page.click('#sessionResume')
    start('classic')
    page.click('#high')
    before = page.locator('#lowValue').inner_text()
    resume()
    assert page.locator('#lowValue').inner_text() == before
    assert page.locator('#history tr').count() == 1
    page.click('#undo')
    assert page.locator('#history tr').count() == 0
    page.click('#restart')
    reload()
    assert not page.locator('#sessionResume').is_visible()
    start('adaptive')
    first = pair()
    page.click('[data-preference="strong-a"]')
    resume()
    assert pair() == first[::-1]
    assert page.locator('#game').is_disabled()
    page.click('[data-preference="strong-b"]')
    page.click('#adaptiveUndo')
    assert pair() == first[::-1]
    page.click('#adaptiveRestart')
    start('advanced')
    first = pair()
    page.fill('#advancedAPerformance', '8')
    page.fill('#scenario0A0', '123')
    page.check('#advancedAAdapted')
    resume()
    assert pair() == first
    assert page.locator('#advancedAPerformance').input_value() == '8'
    assert page.locator('#scenario0A0').input_value() == '123'
    assert page.locator('#advancedAAdapted').is_checked()
    with page.expect_download() as download:
        page.click('#sessionDownload')
    backup = download.value.path().read_bytes()
    page.click('#adaptiveRestart')
    reload()
    page.locator('#sessionFile').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':backup})
    page.locator('#advancedAPerformance').wait_for()
    assert page.locator('#scenario0A0').input_value() == '123'
    assert pair() == first
    page.click('#advancedDiscomfort')
    resume()
    assert page.locator('#adaptiveResultValue').inner_text() == 'No recommendation'
    assert page.locator('#adaptiveCopy').is_disabled()
    page.click('#adaptiveUndo')
    assert page.locator('#advancedEvaluation').is_visible()
    page.click('#adaptiveStop')
    assert 'not a confidence interval' in page.locator('#adaptiveSummary').inner_text()
    # Invalid backups must not overwrite the active session.
    page.locator('#sessionFile').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{}'})
    page.wait_for_function("document.getElementById('sessionStatus').textContent.includes('Import failed')")
    assert page.locator('#adaptiveResult').is_visible()
    assert not errors, errors
    browser.close()
print('Browser persistence checks passed: reload, Classic, Adaptive confirmation, Advanced draft, backup import, discomfort, undo, summary, invalid import.')
