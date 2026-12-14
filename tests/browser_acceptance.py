"""Browser acceptance suite for the isolated Portfolio V2 development branch."""
from pathlib import Path
import json
import hashlib
import os
import xml.etree.ElementTree as ET
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "data/portfolio.json").read_text(encoding="utf-8"))
PROFILE = DATA["profile"]
EXPECTED_ASSETS = {"cv": ("assets/cv.pdf", "7fb847d647e417df93758ff22ad47f400849f05f9b1bc45b20e497246cc7f94f"), "portrait": ("assets/portrait.jpeg", "c2c5cd9114cad79394ee95d42e27d12b6895f4bb")}
OUT = ROOT / "qa-output"
OUT.mkdir(exist_ok=True)
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_port}/"
passed = []
def check(name, predicate):
    assert predicate, name
    passed.append(name)
    print("PASS:", name, flush=True)

def check_mesh_ready(page):
    mesh = page.locator("#hero-mesh")
    # Different engines may expose different intrinsic dimensions for SVG images.
    # Verify the file dimensions separately, and the actual decoded image and ratio in the browser.
    try:
        page.wait_for_function("()=>{const i=document.querySelector('#hero-mesh');return i.complete && i.naturalWidth>0 && i.naturalHeight>0}")
    except Exception:
        print("Mesh readiness diagnostic:", mesh.evaluate("(i)=>({complete:i.complete,src:i.currentSrc,naturalWidth:i.naturalWidth,naturalHeight:i.naturalHeight,width:i.clientWidth,height:i.clientHeight})"), flush=True)
        raise
    state = mesh.evaluate("""async i => { await i.decode(); const r=i.getBoundingClientRect();return {w:i.naturalWidth,h:i.naturalHeight,renderedWidth:r.width,renderedHeight:r.height,src:i.currentSrc}; }""")
    print("Mesh readiness:", state, flush=True)
    assert state["w"]>0 and state["h"]>0 and state["renderedWidth"]>0 and state["renderedHeight"]>0, state
    assert abs(state["w"]/state["h"] - 640/465) <= 0.02, state
    assert abs(state["renderedWidth"]/state["renderedHeight"] - 640/465) <= 0.02, state

try:
    for filename in ("hero-mesh.svg","hero-mesh-static.svg"):
        svg=ET.parse(ROOT / "assets" / filename).getroot()
        assert svg.attrib.get("width")=="640" and svg.attrib.get("height")=="465" and svg.attrib.get("viewBox")=="0 0 640 465", filename
    with sync_playwright() as p:
        engine = os.environ.get("PORTFOLIO_BROWSER", "chromium")
        assert engine in ("chromium", "firefox", "webkit"), engine
        print("Browser engine:", engine, flush=True)
        browser = getattr(p, engine).launch(headless=True)
        for width, height in [(1440, 900), (1024, 768), (851, 800), (768, 1024), (390, 844), (320, 720)]:
            context = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            # Deterministic offline-font fallback; remote font availability is a separate check.
            page.route("https://**/*", lambda route: route.abort())
            page.goto(URL, wait_until="networkidle")
            expect(page.locator("#career-metrics .metric-card")).to_have_count(5)
            expect(page.locator("#expertise-content .expertise-card")).to_have_count(8)
            expect(page.locator("#projects-content .project-card")).to_have_count(1)
            check(f"{width}: en seven experience records in career order", page.locator("#experience .timeline-item").evaluate_all("(items)=>items.map(x=>x.dataset.experienceId)") == ["gulf-skylines","4ei","tangis","moeed-shaker","saudi-turkish","wahaq","al-fahad"])
            check(f"{width}: en experience role and employer", page.locator("#experience .timeline-item h3").first.text_content() == "GIS, Surveying & UAV Manager" and page.locator("#experience .timeline-item .card > p").first.text_content() == "Gulf Skylines for Contracting Company")
            check(f"{width}: en experience details and metrics", page.locator("#experience .timeline-item details").count() == 7 and page.locator("#experience .metric-card").count() == 3)
            check(f"{width}: en qualification groups and exact titles", page.locator('[data-qualification-group="education"] .qualification strong').all_text_contents() == ["Bachelor of Arts in Geography (Surveying & Cartography Division)"] and page.locator('[data-qualification-group="credentials"] .qualification strong').all_text_contents() == ["Accreditation Certificate","Surveying Equipment Technical Training","Engineering Software Course"])
            check(f"{width}: en qualification dates match approved CV", page.locator('[data-qualification-id="ba-geography-assiut"] p').text_content().translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).endswith("Sep 2003 – Jul 2007") and page.locator('[data-qualification-id="esa-survey-equipment"] p').text_content().translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).endswith("2008") and page.locator('[data-qualification-id="esa-engineering-software"] p').text_content().translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).endswith("2008") and page.locator('[data-qualification-id="sce-accreditation"] p').text_content() == "Saudi Council of Engineers")
            check(f"{width}: en all seven additional expertise skills", all(name in page.locator("#expertise .expertise-card li").all_text_contents() for name in ["SAR–Optical Fusion","SDG 15.3.1","IUCN Ecosystem Typology","Dynamic World","CORINE Classification","Rapid Mapping & Damage Assessment","Geospatial Annotation"]))
            check(f"{width}: en four insight cards in category order", page.locator("#insights .insight-card").evaluate_all("(items)=>items.map(x=>x.dataset.insightId)") == ["ecosystem-restoration","gis-asset-study","vegetation-monitoring","geoai-workflows"] and page.locator("#insights .insight-card h3").all_text_contents() == ["Ecosystem Restoration Monitoring — FERM & SEPAL","GIS-Based Asset Management — Technical Study","Multi-Temporal Vegetation & Ecosystem Monitoring","GeoAI Earth Observation & Rapid Mapping — Applied Workflows"])
            check(f"{width}: en insights periods and expandable details", page.locator("#insights .insight-card .record-period").count() == 4 and page.locator("#insights .insight-card details").count() == 4 and page.locator("#insights a[download]").count() == 0)
            check(f"{width}: en contact five approved links", page.locator("#contact .contact-card").evaluate_all("(items)=>items.map(x=>x.getAttribute('href'))") == ["mailto:CEO.mohamedsaleh@gmail.com","tel:+966500354730","https://www.linkedin.com/in/seniorgis-mohamedomar/","https://github.com/SeniorGIS-MohamedOmar","https://bold-resonance-randharbi.roode7n.workers.dev/"])
            check(f"{width}: en contact email and phone visible", "CEO.mohamedsaleh@gmail.com" in page.locator("#contact").text_content() and "+966 500 354 730" in page.locator("#contact").text_content())
            check(f"{width}: EN rendered", page.locator("html").get_attribute("lang") == "en")
            check(f"{width}: no horizontal overflow", page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
            check(f"{width}: static mesh in reduced motion", page.locator("#hero-mesh").get_attribute("src").endswith("-static.svg"))
            check_mesh_ready(page)
            check(f"{width}: image loaded", page.locator("#hero-mesh").evaluate("(img)=>img.complete && img.naturalWidth > 0"))
            if width <= 850:
                page.locator(".nav-toggle").click()
                expect(page.locator("#navigation")).to_be_visible()
                page.keyboard.press("Escape")
                expect(page.locator("#navigation")).not_to_be_visible()
                check(f"{width}: mobile menu keyboard closure", page.locator(".nav-toggle").get_attribute("aria-expanded") == "false")
            if width in (1440, 390):
                page.screenshot(path=str(OUT / f"en-{width}.png"), full_page=True, animations="disabled")
            page.locator('[data-locale="ar"]').click()
            expect(page.locator("html")).to_have_attribute("dir", "rtl")
            expect(page.locator("#hero-name")).to_have_text("محمد عمر")
            check(f"{width}: ar seven experience records in career order", page.locator("#experience .timeline-item").evaluate_all("(items)=>items.map(x=>x.dataset.experienceId)") == ["gulf-skylines","4ei","tangis","moeed-shaker","saudi-turkish","wahaq","al-fahad"])
            check(f"{width}: ar experience role and employer", page.locator("#experience .timeline-item h3").first.text_content() == "مدير نظم المعلومات الجغرافية والمساحة والطائرات دون طيار" and page.locator("#experience .timeline-item .card > p").first.text_content() == "Gulf Skylines for Contracting Company")
            check(f"{width}: ar experience details and metrics", page.locator("#experience .timeline-item details").count() == 7 and page.locator("#experience .metric-card").count() == 3)
            check(f"{width}: ar qualification groups and exact titles", page.locator('[data-qualification-group="education"] .qualification strong').all_text_contents() == ["ليسانس الآداب في الجغرافيا (شعبة المساحة والخرائط)"] and page.locator('[data-qualification-group="credentials"] .qualification strong').all_text_contents() == ["شهادة الاعتماد المهني","التدريب الفني على أجهزة المساحة","دورة البرامج الهندسية"])
            check(f"{width}: ar qualification dates match approved CV", page.locator('[data-qualification-id="ba-geography-assiut"] p').text_content().translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).endswith("2007") and page.locator('[data-qualification-id="esa-survey-equipment"] p').text_content().translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).endswith("2008") and page.locator('[data-qualification-id="esa-engineering-software"] p').text_content().translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).endswith("2008") and page.locator('[data-qualification-id="sce-accreditation"] p').text_content() == "الهيئة السعودية للمهندسين")
            check(f"{width}: ar all seven additional expertise skills", all(name in page.locator("#expertise .expertise-card li").all_text_contents() for name in ["دمج بيانات الرادار والصور البصرية","مؤشر أهداف التنمية المستدامة SDG 15.3.1","تصنيف النظم البيئية وفق IUCN","تصنيف الغطاء الأرضي باستخدام Dynamic World","تصنيف الغطاء الأرضي وفق CORINE","إنتاج الخرائط السريع وتقييم الأضرار","وسم البيانات الجغرافية المكانية"]))
            check(f"{width}: ar four insight cards in category order", page.locator("#insights .insight-card").evaluate_all("(items)=>items.map(x=>x.dataset.insightId)") == ["ecosystem-restoration","gis-asset-study","vegetation-monitoring","geoai-workflows"] and page.locator("#insights .insight-card h3").all_text_contents() == ["رصد استعادة النظم البيئية — FERM وSEPAL","إدارة الأصول باستخدام GIS — دراسة فنية","الرصد الزمني للغطاء النباتي والنظم البيئية","مراقبة الأرض والخرائط السريعة بالذكاء الاصطناعي الجغرافي — منهجيات تطبيقية"])
            check(f"{width}: ar insights periods and expandable details", page.locator("#insights .insight-card .record-period").count() == 4 and page.locator("#insights .insight-card details").count() == 4 and page.locator("#insights a[download]").count() == 0)
            check(f"{width}: ar contact five approved links", page.locator("#contact .contact-card").evaluate_all("(items)=>items.map(x=>x.getAttribute('href'))") == ["mailto:CEO.mohamedsaleh@gmail.com","tel:+966500354730","https://www.linkedin.com/in/seniorgis-mohamedomar/","https://github.com/SeniorGIS-MohamedOmar","https://bold-resonance-randharbi.roode7n.workers.dev/"])
            check(f"{width}: ar contact email and phone visible", "CEO.mohamedsaleh@gmail.com" in page.locator("#contact").text_content() and "+966 500 354 730" in page.locator("#contact").text_content())
            check(f"{width}: Arabic RTL no overflow", page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
            launch=page.locator("#project-mqsio .project-launch")
            expect(launch).to_have_count(1)
            expect(launch).to_have_text("تجربة التطبيق مباشرةً ↗")
            check(f"{width}: ar five approved project sections", page.locator("#project-mqsio .project-objective h4").text_content() == "هدف المشروع" and page.locator("#project-mqsio > details > details > summary").all_text_contents() == ["المشكلة التي يعالجها","قيمة المشروع","دليل المستخدم","المعمارية التشغيلية"])
            check(f"{width}: ar updated MQSIO operational description", "يُستخدم MQSIO بالفعل في الأعمال الميدانية للمشروع." in page.locator("#project-mqsio").text_content() and all(os_name in page.locator("#project-mqsio .project-objective").text_content() for os_name in ["iOS","Android","Windows","macOS","Linux"]) and "Physical-device validation is not claimed" not in page.locator("#project-mqsio").text_content() and "لا ندّعي التحقق على أجهزة فعلية" not in page.locator("#project-mqsio").text_content())
            check(f"{width}: ar live application link", launch.get_attribute("href") == "https://geocamera-chi.vercel.app/" and launch.get_attribute("target") == "_blank" and launch.get_attribute("download") is None and "noopener" in launch.get_attribute("rel"))
            check(f"{width}: same record counts in AR", page.locator("#career-metrics .metric-card").count() == 5 and page.locator(".expertise-card").count() == 8)
            if PROFILE.get("portrait") and width>850:
                ar_portrait=page.locator(".portrait")
                ar_portrait.scroll_into_view_if_needed()
                page.wait_for_function("document.querySelector('.portrait').complete && document.querySelector('.portrait').naturalWidth > 0")
                page.wait_for_function("()=>{const a=document.querySelector('.portrait').getBoundingClientRect(),c=document.querySelector('.about-copy').getBoundingClientRect(),rtl=document.documentElement.dir==='rtl';return Math.abs((rtl?a.left-c.right:c.left-a.right)-24)<=1}")
                check(f"{width}: Arabic portrait-text gap 24px", True)
                check(f"{width}: Arabic portrait centered at 95 percent of adjacent copy height", ar_portrait.evaluate("(img)=>{const a=img.getBoundingClientRect(),c=img.closest('.about-layout').querySelector('.about-copy').getBoundingClientRect(),f=img.parentElement.getBoundingClientRect();return Math.abs(a.height-c.height*0.95)<=1 && Math.abs(a.top-c.top-c.height*0.025)<=1 && Math.abs(c.bottom-a.bottom-c.height*0.025)<=1 && Math.abs(a.right-f.right)<=1 && a.left>=f.left-1}"))
            if width in (1440, 390):
                page.screenshot(path=str(OUT / f"ar-{width}.png"), full_page=True, animations="disabled")
            page.goto(URL, wait_until="networkidle")
            expect(page.locator("html")).to_have_attribute("lang", "ar")
            check(f"{width}: language preference persisted", page.locator("html").get_attribute("dir") == "rtl")
            page.locator('[data-locale="en"]').click()
            page.locator(".primary-button").first.click()
            expect(page).to_have_url(URL + "?lang=en#projects")
            page.locator(".project-card > details > summary").click()
            expect(page.locator(".project-card > details")).to_have_attribute("open", "")
            launch=page.locator("#project-mqsio .project-launch")
            expect(launch).to_have_count(1)
            expect(launch).to_have_text("Launch Live Application ↗")
            check(f"{width}: en five approved project sections", page.locator("#project-mqsio .project-objective h4").text_content() == "Project Objective" and page.locator("#project-mqsio > details > details > summary").all_text_contents() == ["Problem Statement","Project Value","User Guide","Operational Architecture"])
            check(f"{width}: en updated MQSIO operational description", "MQSIO is already used in active project fieldwork." in page.locator("#project-mqsio").text_content() and all(os_name in page.locator("#project-mqsio .project-objective").text_content() for os_name in ["iOS","Android","Windows","macOS","Linux"]) and "Physical-device validation is not claimed" not in page.locator("#project-mqsio").text_content() and "لا ندّعي التحقق على أجهزة فعلية" not in page.locator("#project-mqsio").text_content())
            check(f"{width}: en live application link", launch.get_attribute("href") == "https://geocamera-chi.vercel.app/" and launch.get_attribute("target") == "_blank" and launch.get_attribute("download") is None and "noopener" in launch.get_attribute("rel"))
            page.locator("#experience .timeline-item details summary").first.click()
            check(f"{width}: experience details expand", page.locator("#experience .timeline-item details[open]").count() == 1)
            check(f"{width}: project details and CTA", page.locator(".project-card > details[open]").count() == 1)
            if PROFILE.get("cv"):
                path, digest = EXPECTED_ASSETS["cv"]
                check(f"{width}: approved CV path", PROFILE["cv"] == path)
                links = page.locator(".cv-actions a")
                expect(links).to_have_count(2)
                expect(page.locator("a[download]")).to_have_count(1)
                check(f"{width}: view and download same approved CV", all(link.get_attribute("href") == path for link in links.all()))
                response = page.request.get(URL + path)
                check(f"{width}: PDF served without byte changes", response.ok and hashlib.sha256(response.body()).hexdigest() == digest)
                with page.expect_download() as download:
                    page.locator("a[download]").click()
                downloaded = download.value.path()
                check(f"{width}: actual CV download exact bytes", hashlib.sha256(downloaded.read_bytes()).hexdigest() == digest)
            else:
                check(f"{width}: no CV download before linking", page.locator("a[download]").count() == 0)
            if PROFILE.get("portrait"):
                path, digest = EXPECTED_ASSETS["portrait"]
                check(f"{width}: approved portrait path", PROFILE["portrait"] == path)
                portrait = page.locator(".portrait")
                portrait.scroll_into_view_if_needed()
                page.wait_for_function("document.querySelector(\".portrait\").complete && document.querySelector(\".portrait\").naturalWidth > 0")
                expect(portrait).to_be_visible()
                expect(portrait).to_have_attribute("src", path)
                check(f"{width}: portrait loaded", portrait.evaluate("(img)=>img.complete && img.naturalWidth > 0"))
                check(f"{width}: portrait top headroom", portrait.evaluate("(img)=>{const s=getComputedStyle(img);const pad=parseFloat(s.paddingTop);return pad>=9.53 && pad<=15.53 && s.objectFit==='contain'}"))
                if width>850:
                    page.wait_for_function("()=>{const a=document.querySelector('.portrait').getBoundingClientRect(),c=document.querySelector('.about-copy').getBoundingClientRect(),rtl=document.documentElement.dir==='rtl';return Math.abs((rtl?a.left-c.right:c.left-a.right)-24)<=1}")
                    check(f"{width}: English portrait-text gap 24px", True)
                check(f"{width}: portrait centered at 95 percent of intro copy height or stacked on small screens", portrait.evaluate("(img)=>{const a=img.getBoundingClientRect(),copy=img.closest('.about-layout').querySelector('.about-copy'),c=copy.getBoundingClientRect(),frame=img.parentElement.getBoundingClientRect();if(innerWidth<=850)return a.bottom<=c.top+1;return Math.abs(a.height-c.height*0.95)<=1 && Math.abs(a.top-c.top-c.height*0.025)<=1 && Math.abs(c.bottom-a.bottom-c.height*0.025)<=1 && Math.abs(a.left-frame.left)<=1 && a.right<=frame.right+1}"))
                check(f"{width}: portrait fills frame width without side gaps or crop", portrait.evaluate("(img)=>{const s=getComputedStyle(img);const h=img.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom);const w=img.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight);return s.objectFit==='contain' && Math.abs(h-w*img.naturalHeight/img.naturalWidth)<=2}"))
                response = page.request.get(URL + path)
                check(f"{width}: portrait exact bytes", response.ok and hashlib.sha1(b"blob " + str(len(response.body())).encode("ascii") + b"\0" + response.body()).hexdigest() == digest)
            else:
                check(f"{width}: absent portrait hidden", page.locator(".portrait").count() == 0)
            check(f"{width}: empty section visibility", page.locator("#experience").is_visible() == any(x.get("publicApproved") is True for x in DATA["experience"]) and page.locator("#insights").is_visible() == any(x.get("publicApproved") is True and x.get("publicationStatus") == "published" for x in DATA["insights"]))
            check(f"{width}: no JS errors", not errors)
            context.close()
        context = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="no-preference")
        page = context.new_page()
        page.route("https://**/*", lambda route: route.abort())
        page.goto(URL, wait_until="networkidle")
        expect(page.locator("#career-metrics .metric-card")).to_have_count(5)
        expect(page.locator("#hero-mesh")).to_have_attribute("src", "assets/hero-mesh.svg")
        check_mesh_ready(page)
        page.locator("#motion-toggle").click()
        expect(page.locator("#hero-mesh")).to_have_attribute("src", "assets/hero-mesh-static.svg")
        check_mesh_ready(page)
        page.locator("#motion-toggle").click()
        expect(page.locator("#hero-mesh")).to_have_attribute("src", "assets/hero-mesh.svg")
        check_mesh_ready(page)
        check("Animation pause/resume", True)
        page.emulate_media(media="print")
        check("Print stylesheet hides portfolio content", not page.locator("#home").is_visible() and not page.locator("#projects").is_visible())
        browser.close()
finally:
    server.shutdown()
print(f"Browser acceptance: {len(passed)} checks passed.", flush=True)
