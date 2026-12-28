from datetime import datetime, timezone, timedelta
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import json, threading, os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]/'docs'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/neo/index.html'
now=datetime.now(timezone.utc)
def post(i, **kw):
    p=dict(id=str(i),co='테스트 회사 '+str(i),title='데이터 엔지니어',url=f'https://jobs.example.com/{i}',status='open',eligible=True,checked_at=now.isoformat(),evidence_url=f'https://jobs.example.com/{i}',end=(now+timedelta(days=3)).date().isoformat(),deadline_label='연습용 마감일',salary_min_krw=35000000,salary_basis='fixed_annual',salary_evidence_url=f'https://jobs.example.com/{i}',location='서울',employment='정규직')
    p.update(kw);return p
feed=dict(v=1, generated_at=now.isoformat(),policy=dict(min_annual_krw=30000000,preferred_annual_krw=35000000),postings=[post(1),post(2,salary_min_krw=30000000),post(3,salary_basis='unknown'),post(4,status='closed')])
calls=[]
def route(r):
    u=r.request.url
    if u.startswith(url.split('/neo/')[0]):
        r.continue_();return
    if not u.startswith('https://api.github.com/repos/0Ju12/neo-data'):
        r.abort(); return
    calls.append((r.request.method,u))
    headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,accept,content-type','access-control-allow-methods':'GET,OPTIONS'}
    if r.request.method=='OPTIONS': r.fulfill(status=204,headers=headers);return
    assert r.request.method=='GET', (r.request.method,u)
    if u.endswith('/neo-data'): body={'private':True,'permissions':{'push':True}}; status=200
    elif 'latest.json?ref=career-briefing' in u: body=feed;status=200
    elif '/contents/requests' in u: body=[];status=200
    else: body={};status=404
    r.fulfill(status=status,headers=headers,content_type='application/json',body=json.dumps(body,ensure_ascii=False))
with sync_playwright() as pw:
    opts={'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.getenv('CHROMIUM_PATH'): opts['executable_path']=os.environ['CHROMIUM_PATH']
    b=pw.chromium.launch(**opts)
    for w in [360,390,768]:
        ctx=b.new_context(viewport={'width':w,'height':844},reduced_motion='reduce',color_scheme='dark')
        page=ctx.new_page();errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',route)
        page.goto(url);page.locator('#key').fill('github_pat_'+'x'*35);page.locator('#key-form button').click()
        page.locator('#career-home-list .post').nth(1).wait_for()
        assert '확인된 공고 2개' in page.locator('#career-home-status').inner_text()
        assert 'PC와 아직 연결되지 않았어요' in page.locator('#pc').inner_text()
        assert page.locator('.career-home').is_visible()
        # No PC records yet: no row of dashes, one card says what is missing. NEO's figure stands in its dial.
        assert page.locator('#link-pc').is_visible() and not page.locator('#phone-focus').is_visible()
        assert page.locator('[data-from-pc]:visible').count()==0
        assert page.locator('#stage').get_attribute('data-presence')=='expanded'
        full=page.locator('#stage').bounding_box()['height']
        assert full<520, full        # the day's dial, its words and the request line; 오늘 starts on the same screen
        page.locator('#presence-toggle').click()
        assert page.locator('#stage').get_attribute('data-presence')=='compact'
        assert page.locator('#stage').bounding_box()['height']<full
        page.reload();page.locator('#career-home-list .post').nth(1).wait_for()
        assert page.locator('#stage').get_attribute('data-presence')=='compact'          # remembered
        page.locator('#presence-toggle').click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('#career-home-title').scroll_into_view_if_needed()
        if os.getenv('SHOTS'): page.screenshot(path=str(Path(os.environ['SHOTS'])/f'neo-phone-home-{w}.png'))
        page.locator('#tabs a[href="#prep"]').click()
        page.locator('#posts .post').nth(2).wait_for()
        assert '연봉 확인 필요 1개' in page.locator('#posts-status').inner_text()
        assert not page.get_by_text('테스트 회사 4',exact=False).count()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors,errors
        page.locator('#posts-status').scroll_into_view_if_needed()
        if os.getenv('SHOTS'): page.screenshot(path=str(Path(os.environ['SHOTS'])/f'neo-phone-prep-{w}.png'))
        ctx.close()
    b.close()
server.shutdown()
print('PASS: phone home and prep, 360/390/768 px, private feed with PC offline; no external writes, no errors')
