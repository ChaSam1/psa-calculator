#!/usr/bin/env python3
"""End-to-end smoke checks for static offline v1.5 website."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
URL=(ROOT/'index.html').as_uri()

def inline_html(saved=None):
    html=(ROOT/'index.html').read_text()
    html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+ (ROOT/'style.css').read_text()+'</style>')
    for name in ['games','classic-engine','adaptive-engine','advanced-scoring','bayesian-engine','session-store','method-visualizer','app']:
        html=html.replace('<script src="'+name+'.js"></script>','<script>'+ (ROOT/(name+'.js')).read_text()+'</script>')
    seed=json.dumps(saved).replace('</','<\\/')
    shim="<script>Object.defineProperty(window,'localStorage',{value:(()=>{const m=new Map();const s="+seed+";if(s)m.set('chasam.psa.v1.5.active',s);return {setItem:(k,v)=>m.set(k,String(v)),getItem:k=>m.has(k)?m.get(k):null,removeItem:k=>m.delete(k)}})(),configurable:true});</script>"
    return html.replace('<script>'+ (ROOT/'games.js').read_text()+'</script>',shim+'<script>'+(ROOT/'games.js').read_text()+'</script>')


def main():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
        context=browser.new_context(accept_downloads=True,viewport={'width':1300,'height':900})
        page=context.new_page()
        errs=[]
        page.on('pageerror',lambda e: errs.append(str(e)))
        page.on('dialog',lambda d: d.accept())
        page.add_init_script("Object.defineProperty(window, 'localStorage', {value:(()=>{const m=new Map();return {setItem:(k,v)=>m.set(k,String(v)),getItem:k=>m.get(k)||null,removeItem:k=>m.delete(k)}})(), configurable:true});")
        page.set_content(inline_html(),wait_until='load')
        assert '180° PSA' in page.title()
        assert page.locator('#mode').locator('option').count()==4
        assert not errs,errs
        page.locator('#start').click()
        assert page.locator('#testing').is_visible()
        assert page.locator('#candidateA').inner_text()
        page.locator('#methodVisualizer').evaluate('(e)=>e.open=true')
        assert 'Classic iterative' in page.locator('#visualizerBody').text_content()
        for _ in range(7):
            page.locator('[data-answer="strong-a"]').click()
        assert page.locator('#resultPanel').is_visible()
        assert page.locator('#resultValue').inner_text()
        page.locator('#saveResult').click()
        assert 'Classic' in page.locator('#savedResults').inner_text()
        page.locator('#newSession').click()
        page.locator('#mode').select_option('adaptive')
        page.locator('#start').click()
        assert page.locator('#testing').is_visible()
        for _ in range(12):
            if not page.locator('#testing').is_visible():break
            # Respect reversal, always favor actual lower candidate.
            a=float(page.locator('#candidateA').inner_text())
            b=float(page.locator('#candidateB').inner_text())
            page.locator('[data-answer="'+('strong-a' if a<b else 'strong-b')+'"]').click()
        assert page.locator('#resultPanel').is_visible()
        assert 'logarithmic' in page.locator('#visualizerBody').text_content()
        # Re-render the document with a saved in-memory storage copy.
        backed=page.evaluate('localStorage.getItem(PSAStore.ACTIVE)')
        context2=browser.new_context(viewport={'width':1300,'height':900})
        page.close()
        page=context2.new_page()
        page.on('pageerror',lambda e: errs.append(str(e)))
        page.on('dialog',lambda d:d.accept())
        page.set_content(inline_html(backed),wait_until='load')
        assert page.locator('#restore').is_visible()
        page.locator('#restore').click()
        assert page.locator('#resultPanel').is_visible()
        page.locator('#newSession').click()
        page.locator('#mode').select_option('advanced')
        page.locator('#objective').check()
        page.locator('#start').click()
        assert page.locator('#hybridFeedback').is_visible()
        for i,val in [('aPerformance','7'),('bPerformance','9'),('aComfort','9'),('bComfort','8')]:page.locator('#'+i).fill(val)
        page.locator('#aAdapted').check()
        page.locator('#bAdapted').check()
        for side,nums in [('A',[100,102,101]),('B',[114,115,116])]:
            for i,n in enumerate(nums):page.locator(f'#metric-0-{side}-{i}').fill(str(n))
        page.locator('#hybridFeedback button[type="submit"]').click()
        assert not errs,errs
        assert 'Hybrid scoring breakdown' in page.locator('#visualizerBody').text_content()
        page.locator('#undo').click()
        assert page.locator('#aPerformance').input_value()==''
        page.locator('#newSession').click()
        page.locator('#mode').select_option('bayesian')
        page.locator('#start').click()
        assert page.locator('#testing').is_visible()
        assert 'Bayesian preference learning' in page.locator('#visualizerBody').text_content()
        page.locator('[data-answer="slight-b"]').click()
        assert 'Posterior' in page.locator('#visualizerBody').text_content()
        page.locator('#undo').click()
        assert 'No decisions yet' in page.locator('#visualizerBody').text_content()
        with page.expect_download() as d:page.locator('#downloadBackup').click()
        assert d.value.suggested_filename.endswith('.json')
        page.locator('#utilSensitivity').fill('0.325')
        page.locator('#utilDpi').fill('800')
        page.locator('#utilCm180').fill('14')
        page.locator('#calculateUtilities').click()
        assert '28' in page.locator('#utilityResults').inner_text()
        assert 'Conversion process visualizer' in page.locator('#utilityVisual').text_content()
        # Explicitly imported research reports can be compared across methods.
        imported={'format':'psa-completed-results','records':[{'method':'adaptive','game':'valorant','initial':.325,'recommendation':.228,'searchAttempts':10,'savedAt':'2026-12-18T00:00:00Z'},{'method':'classic','game':'valorant','initial':.325,'recommendation':.210,'searchAttempts':7,'savedAt':'2026-12-18T00:00:00Z'}]}
        page.locator('#importResearch').set_input_files({'name':'completed-results.json','mimeType':'application/json','buffer':json.dumps(imported).encode()})
        page.wait_for_timeout(100)
        assert 'Imported 2 completed result(s)' in page.locator('#importResearchStatus').inner_text()
        assert page.locator('#comparisonChart').is_visible()
        assert 'Same-method repeatability' not in page.locator('#researchSummary').text_content()
        page.locator('#clearImportedResearch').click()
        assert page.locator('#comparisonChart').is_hidden()
        page.set_viewport_size({'width':375,'height':812})
        page.wait_for_timeout(150)
        assert page.locator('body').evaluate('(x)=>x.scrollWidth<=window.innerWidth+5'), "Horizontal overflow"
        assert not errs,errs
        browser.close()
        print('Chromium end-to-end smoke checks passed: four modes, advanced objective scoring, storage restore, visualizers, JSON download, utilities, mobile viewport.')

if __name__=='__main__':main()
