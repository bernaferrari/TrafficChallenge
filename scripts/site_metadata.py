"""Static HTML metadata for unfurlers, search engines and installed shortcuts."""
from html import escape, unescape
import json
import re

ORIGIN = "https://traffic-challenge.vercel.app"
REPOSITORY = "https://github.com/bernaferrari/TrafficChallenge"
NAME = "Traffic Challenge"
SUMMARY = ("Build a real-time strategy pathfinder in Rust or WebAssembly. Race planners, "
           "inspect traffic replays and test up to 100,000 units at 30 Hz.")
ALT = "Traffic Challenge. Orange and blue tanks navigate opposite lanes through a narrow crossing."


def metadata(title, description, url):
    image = ORIGIN + "/social.png"
    tags = {
        "og:type": "website", "og:site_name": NAME, "og:locale": "en_US",
        "og:title": title, "og:description": description, "og:url": url,
        "og:image": image, "og:image:secure_url": image, "og:image:type": "image/png",
        "og:image:width": "1200", "og:image:height": "630", "og:image:alt": ALT,
        "twitter:card": "summary_large_image", "twitter:title": title,
        "twitter:description": description, "twitter:image": image, "twitter:image:alt": ALT,
        "description": description, "theme-color": "#0c0e11", "color-scheme": "dark",
        "robots": "index,follow,max-image-preview:large", "application-name": NAME,
    }
    lines = [f'<link rel="canonical" href="{url}">',
             '<link rel="icon" href="./favicon.ico" sizes="16x16 32x32 48x48">',
             '<link rel="icon" href="./favicon.svg" sizes="any" type="image/svg+xml">',
             '<link rel="apple-touch-icon" href="./apple-touch-icon.png" sizes="180x180">',
             '<link rel="manifest" href="./site.webmanifest">']
    for key, value in tags.items():
        attr = "property" if key.startswith("og:") else "name"
        lines.append(f'<meta {attr}="{key}" content="{escape(value)}">')
    if url == ORIGIN + "/":
        app = {"@context": "https://schema.org", "@type": "WebApplication",
               "name": NAME, "description": SUMMARY, "url": url, "image": image,
               "sameAs": REPOSITORY, "operatingSystem": "Any", "applicationCategory": "DeveloperApplication",
               "browserRequirements": "JavaScript and WebAssembly for the live playground"}
        lines.append('<script type="application/ld+json">' + json.dumps(app) + '</script>')
    return "\n".join(lines)


def write(site, samples, planner):
    pages = []
    for path in sorted(site.glob("*.html")):
        page = path.read_text(encoding="utf-8")
        title = unescape(re.search(r"<title>(.*?)</title>", page)[1])
        url = ORIGIN + "/" + ("" if path.name == "index.html" else path.name)
        description = SUMMARY
        if path.name.endswith(".replay.html"):
            key = path.name.removesuffix(".replay.html")
            sample = samples[key]
            course = sample["scene"]["name"].replace("-", " ").title()
            policy = planner(key, sample).title()
            title = f"{course} · {policy} replay · {NAME}"
            description = f"Watch {policy} route {len(sample['scene']['agents'])} units on {course}. Inspect turns, congestion and tick times in the recorded run."
        elif path.name.endswith(".match.html"):
            course = path.name.removesuffix(".match.html").replace("-", " ").title()
            title = f"{course} · Planner comparison · {NAME}"
            description = f"Compare recorded planners side by side on {course}. Scrub through both runs on the same clock."
        elif path.name != "index.html":
            description = f"Explore {title.split(' · ')[0]} for {NAME}. Compare arrivals, movement quality, tick times and resource limits."
        # Keep the replay data and executable scripts byte-for-byte intact.
        head, body = page.split("</head>", 1)
        head = re.sub(r"<title>.*?</title>", f"<title>{escape(title)}</title>", head, count=1)
        path.write_text(head + "\n" + metadata(title, description, url) + "\n</head>" + body, encoding="utf-8")
        pages.append(f"  <url><loc>{url}</loc></url>")
    (site / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {ORIGIN}/sitemap.xml\n")
    (site / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(pages) + "\n</urlset>\n")
    manifest = dict(name=NAME, short_name=NAME, start_url="./", scope="./", display="standalone",
                    description=SUMMARY, theme_color="#0c0e11", background_color="#0c0e11",
                    icons=[dict(src=f"./icon-{size}.png", sizes=f"{size}x{size}", type="image/png",
                                purpose="any maskable") for size in (192, 512)])
    (site / "site.webmanifest").write_text(json.dumps(manifest, indent=2) + "\n")


def verify(site):
    """Catch missing or malformed static preview assets before publishing a release."""
    from struct import unpack
    from xml.etree import ElementTree

    dimensions = {"social.png": (1200, 630), "apple-touch-icon.png": (180, 180),
                  "icon-192.png": (192, 192), "icon-512.png": (512, 512)}
    for name, size in dimensions.items():
        with (site / name).open("rb") as image:
            header = image.read(24)
        if (len(header) != 24 or not header.startswith(b"\x89PNG\r\n\x1a\n")
                or unpack(">II", header[16:24]) != size):
            raise ValueError(f"incorrect PNG or dimensions for {name}")
    for icon in ("favicon.svg", "social.svg"):
        if not ElementTree.parse(site / icon).getroot().tag.endswith("}svg"):
            raise ValueError(f"invalid SVG for {icon}")
    if not (site / "favicon.ico").read_bytes().startswith(b"\0\0\1\0"):
        raise ValueError("invalid ICO favicon")

    origin = ORIGIN + "/"
    locations = [node.text for node in ElementTree.parse(site / "sitemap.xml").iterfind(".//{*}loc")]
    expected = []
    for path in sorted(site.glob("*.html")):
        url = origin if path.name == "index.html" else origin + path.name
        expected.append(url)
        with path.open(encoding="utf-8") as page:
            head = page.read(16384).partition("</head>")[0]
        for tag in (f'rel="canonical" href="{url}"', f'property="og:url" content="{url}"',
                    f'property="og:image" content="{origin}social.png"', 'property="og:title"',
                    'name="twitter:card" content="summary_large_image"', 'href="./favicon.svg"'):
            if head.count(tag) != 1:
                raise ValueError(f"{path.name} requires one {tag}")
    if sorted(locations) != sorted(expected) or origin not in expected:
        raise ValueError("sitemap and published pages disagree")
