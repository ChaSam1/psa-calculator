from playwright.sync_api import sync_playwright
from pathlib import Path
from math import log
import os

root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text().replace('<link href="style.css" rel="stylesheet"/>','<style>'+ (root/'style.css').read_text()+'</style>')
for name in ['release-version.js','engine.js','games.js','format.js','adaptive-engine.js','advanced-scoring.js','research.js','advanced-ui.js','adaptive-ui.js','session-store.js','game-ui.js','method-visualizer.js','app.js','utility-links.js','result-history.js','result-history-ui.js']:
    html=html.replace(f'<script src="{name}"></script>', '<script>'+ (root/name).read_text()+'</script>')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox','--allow-file-access-from-files'])
    page=browser.new_page(viewport={'width':1000,'height':850})
    errors=[]
    page.set_default_timeout(5000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog',lambda dialog:dialog.accept())
    def start(mode='adaptive',base='0.300',game='valorant'):
        page.goto('about:blank')
        page.set_content(html)
        page.select_option('#game',game)
        page.fill('#base',base)
        page.select_option('#mode',mode)
        page.click('#setupForm button[type=submit]')
    def click_choice(choice):
        page.click(f'[data-preference="{choice}"]')
    def pair():
        return tuple(page.locator('#adaptive'+k).inner_text() for k in ['A','B'])
    def preference(target):
        a,b=map(lambda v: float(v.rstrip('%')),pair())
        return 'strong-a' if abs(log(a/target))<abs(log(b/target)) else 'strong-b'
    # Verify the initial description and both mode-change descriptions.
    page.set_content(html)
    classic_description = 'The original version of the modified PSA method created by ChaSam, using a 180° baseline instead of the traditional 360° baseline.'
    adaptive_description = 'An experimental evolution of ChaSam’s modified PSA method, designed to improve consistency and reduce extreme results.'
    assert page.locator('#modeInfo').inner_text() == classic_description
    page.select_option('#mode', 'adaptive')
    assert page.locator('#modeInfo').inner_text() == adaptive_description
    page.select_option('#mode', 'classic')
    assert page.locator('#modeInfo').inner_text() == classic_description
    start('classic','0.28')
    assert page.locator('#test').is_visible()
    for i in range(7):page.click('#high')
    assert page.locator('#result').is_visible()
    page.click('#resultUndo'); assert page.locator('#test').is_visible()
    page.click('#restart');assert page.locator('#setup').is_visible()
    # Adaptive starts in a separate panel and confirms with reversed order.
    start()
    assert page.locator('#adaptiveComparison').is_visible()
    initial=pair(); click_choice('strong-a'); assert pair()==initial[::-1]
    assert page.locator('#game').is_disabled()
    click_choice('strong-b'); assert page.locator('#game').is_enabled()
    assert page.locator('#adaptiveHistory tr').count()==2
    page.click('#adaptiveUndo');assert pair()==initial[::-1]
    page.click('#adaptiveUndo');assert pair()==initial
    # Conflicting feedback leaves the first interval intact; three unsure attempts finish.
    click_choice('strong-a');click_choice('strong-a')
    assert 'Conflicting feedback' in page.locator('#adaptiveHistory').text_content()
    click_choice('unsure');click_choice('unsure');assert page.locator('#adaptiveResult').is_visible()
    assert 'uncertain' in page.locator('#adaptiveReason').inner_text()
    page.click('#adaptiveKeep');assert not page.locator('#adaptiveValidate').is_visible()
    page.click('#adaptiveRestart');assert page.locator('#setup').is_visible()
    # Full search and validation, with boundary expansion approval and rejection.
    for target,approve in [(0.33,False),(0.85,True),(0.85,False),(0.08,True)]:
        start()
        for i in range(10):
            if not page.locator('#adaptiveComparison').is_visible():break
            click_choice(preference(target))
        assert page.locator('#adaptiveResult').is_visible()
        page.click('#adaptiveValidate')
        expanded=False
        for i in range(6):
            if page.locator('#adaptiveExpansion').is_visible():
                expanded=True
                page.click('#adaptiveApprove' if approve else '#adaptiveDecline')
            elif page.locator('#adaptiveComparison').is_visible():click_choice(preference(target))
            else:break
        assert page.locator('#adaptiveResult').is_visible()
        if target in (0.85,0.08):assert expanded, target
        assert not page.locator('#adaptiveValidate').is_visible()
        reason=page.locator('#adaptiveReason').inner_text()
        assert reason.count('Comparison budget reached.') <= 1, reason
        counts=page.locator('#adaptiveCount').inner_text()
        assert int(counts.split(' search')[0])<=10 and int(counts.split(' · ')[1].split()[0])<=4
    # Precision collision and recovery via Custom, plus percentage formatting.
    start(base='1',game='siege')
    assert page.locator('#adaptivePrecision').is_visible()
    assert page.locator('[data-preference="strong-a"]').is_disabled()
    page.select_option('#game','custom');assert page.locator('[data-preference="strong-a"]').is_enabled()
    page.click('#adaptiveStop');assert page.locator('#adaptiveResult').is_visible()
    start(base='0.01',game='siege');page.click('#adaptiveStop')
    assert page.locator('#adaptiveCopy').is_disabled()
    assert 'precision' in page.locator('#adaptiveReason').inner_text()
    start(base='3.05',game='overwatch');assert all(v.endswith('%') for v in pair())
    click_choice('equal');click_choice('equal');assert page.locator('#adaptiveResult').is_visible()
    # Mobile layout.
    page.set_viewport_size({'width':375,'height':812});start()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    # Advanced setup, scoring, reversed confirmation and optional objective runs.
    import json
    def ratings(a=(8,8), b=(10,8), adapted=True):
        for side, values in [('A',a),('B',b)]:
            for key, value in zip(['Performance','Comfort'], values):
                page.fill(f'#advanced{side}{key}', str(value))
            page.locator(f'#advanced{side}Adapted').set_checked(adapted)
    def submit():
        page.click('#advancedSubmit')
    start('advanced')
    assert page.locator('#advancedEvaluation').is_visible()
    assert not page.locator('#standardPreferences').is_visible()
    assert page.locator('#game').is_disabled()
    assert page.locator('#advancedAPerformance').input_value()==''
    submit()  # Required fields prevent accidental default evaluations.
    assert page.locator('#adaptiveHistory tr').count()==0
    initial=pair(); ratings(); submit(); assert pair()==initial[::-1]
    assert 'Strong B' in page.locator('#adaptiveStatus').inner_text()
    assert page.locator('#advancedAPerformance').input_value()==''
    ratings(a=(10,8), b=(8,8)); submit()
    assert 'Preference confirmed' in page.locator('#adaptiveHistory').text_content()
    page.click('#adaptiveUndo');assert pair()==initial[::-1]
    ratings(adapted=False);submit()
    assert 'adaptation' in page.locator('#adaptiveStatus').inner_text()
    page.click('#advancedDiscomfort')
    assert page.locator('#adaptiveResultValue').inner_text()=='No recommendation'
    assert page.locator('#adaptiveCopy').is_disabled()
    assert not page.locator('#adaptiveValidate').is_visible()
    with page.expect_download() as event:
        page.click('#advancedExport')
    report=json.loads(event.value.path().read_text())
    assert report['stoppedForDiscomfort'] and report['result'] is None
    assert report['records'][0]['assessment']['input']['b']['performance']==10
    page.click('#adaptiveUndo');assert page.locator('#advancedEvaluation').is_visible()
    page.click('#adaptiveRestart');assert page.locator('#game').is_enabled()
    # Objective scenarios require unique names, equal run counts, and complete values.
    page.check('#advancedObjective')
    page.click('#setupForm button[type=submit]')
    assert 'unique name' in page.locator('#error').inner_text()
    page.fill('.scenarioName','Tracking')
    page.click('#advancedAddScenario');page.locator('.scenarioName').nth(1).fill('Accuracy')
    page.locator('.scenarioKind').nth(1).select_option('accuracy')
    page.click('#setupForm button[type=submit]')
    assert page.locator('#advancedRunFields fieldset').count()==2
    initial=pair();ratings(a=(8,8),b=(8,8))
    for i in range(3):
        for index,a,b in [(0,100,110),(1,80,85)]:
            page.fill(f'#scenario{index}A{i}',str(a))
            page.fill(f'#scenario{index}B{i}',str(b))
    submit();assert pair()==initial[::-1]
    with page.expect_download() as event:
        page.click('#advancedExport')
    report=json.loads(event.value.path().read_text())
    assert report['setup']['objective'] and len(report['setup']['scenarios'])==2
    ev=report['records'][0]['assessment']['evaluation']
    assert abs(ev['score']-.42)<1e-9 and ev['response']=='strong-b'
    assert report['records'][0]['assessment']['input']['scenarios'][1]['b']==[85]*3
    # Advanced validation accepts the same scoring form, no manual preference bypass.
    page.click('#adaptiveStop');assert page.locator('#adaptiveResult').is_visible()
    page.click('#adaptiveValidate');assert page.locator('#advancedEvaluation').is_visible()
    page.click('#advancedUnsure'); assert 'Uncertain attempt' in page.locator('#adaptiveStatus').inner_text()
    # Coarse display precision blocks score submission, not the stop action.
    start('advanced', '1', 'siege')
    assert page.locator('#advancedSubmit').is_disabled()
    assert page.locator('#advancedUnsure').is_disabled()
    page.click('#adaptiveStop');assert page.locator('#adaptiveResult').is_visible()
    # Mobile advanced layout.
    page.set_viewport_size({'width':375,'height':812});start('advanced')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors,errors
    browser.close()
print('Browser integration checks passed (inlined page, Chromium): Classic, confirmation, conflict, undo, validation, expansion, precision, formatting, Advanced scoring, optional scenarios, export, discomfort, mobile.')
