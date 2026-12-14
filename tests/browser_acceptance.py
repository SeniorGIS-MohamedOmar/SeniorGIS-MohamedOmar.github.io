"""Browser acceptance suite for the isolated Portfolio V2 development branch."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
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

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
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
            check(f"{width}: EN rendered", page.locator("html").get_attribute("lang") == "en")
            check(f"{width}: no horizontal overflow", page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
            check(f"{width}: static mesh in reduced motion", page.locator("#hero-mesh").get_attribute("src").endswith("-static.svg"))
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
            check(f"{width}: Arabic RTL no overflow", page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
            check(f"{width}: same record counts in AR", page.locator("#career-metrics .metric-card").count() == 5 and page.locator(".expertise-card").count() == 8)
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
            check(f"{width}: project details and CTA", page.locator(".project-card > details[open]").count() == 1)
            check(f"{width}: missing CV and empty sections hidden", page.locator("a[download]").count() == 0 and not page.locator("#experience").is_visible() and not page.locator("#insights").is_visible())
            check(f"{width}: no JS errors", not errors)
            context.close()
        context = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="no-preference")
        page = context.new_page()
        page.route("https://**/*", lambda route: route.abort())
        page.goto(URL, wait_until="networkidle")
        expect(page.locator("#career-metrics .metric-card")).to_have_count(5)
        expect(page.locator("#hero-mesh")).to_have_attribute("src", "assets/hero-mesh.svg")
        page.locator("#motion-toggle").click()
        expect(page.locator("#hero-mesh")).to_have_attribute("src", "assets/hero-mesh-static.svg")
        page.locator("#motion-toggle").click()
        expect(page.locator("#hero-mesh")).to_have_attribute("src", "assets/hero-mesh.svg")
        check("Animation pause/resume", True)
        page.emulate_media(media="print")
        check("Print stylesheet hides portfolio content", not page.locator("#home").is_visible() and not page.locator("#projects").is_visible())
        browser.close()
finally:
    server.shutdown()
print(f"Browser acceptance: {len(passed)} checks passed.", flush=True)
