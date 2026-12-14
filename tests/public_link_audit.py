"""Public endpoint reachability only; no account authentication or content changes."""
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[1]
data=json.loads((root/"data/portfolio.json").read_text(encoding="utf-8"))
targets={"GitHub Pages preview":"https://seniorgis-mohamedomar.github.io/preview-v2/","GitHub Pages production":"https://seniorgis-mohamedomar.github.io/","Cloudflare":data["contact"]["website"],"LinkedIn current":data["contact"]["linkedin"],"GitHub profile":data["contact"]["github"],"MQSIO":next(x["liveUrl"] for x in data["projects"] if x["id"]=="mqsio")}
def probe(item):
    name,url=item
    try:
        with urlopen(Request(url,headers={"User-Agent":"Portfolio QA/2.0","Accept":"text/html,*/*"}),timeout=15) as response:
            return {"name":name,"status":response.status,"final_url":response.geturl(),"result":"HTTP reachable; content and functionality not certified"}
    except HTTPError as e:
        return {"name":name,"status":e.code,"result":"HTTP error; may be access restriction"}
    except (URLError,TimeoutError,OSError) as e:
        return {"name":name,"result":"Unverified","reason":str(e)}
with ThreadPoolExecutor(max_workers=4) as pool:
    for result in pool.map(probe,targets.items()):
        print(json.dumps(result,ensure_ascii=False),flush=True)
