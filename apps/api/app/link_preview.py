"""Server-side "link preview" fetch for News link-shares — reads a page's
Open Graph tags so an admin pasting a source_url doesn't have to manually
re-download an image/description. See app/routers/news.py's
POST /news/link-preview.

This is the only place in the app where an authenticated user can trigger an
arbitrary outbound HTTP request from the server, so every fetch here is
SSRF-guarded: scheme allow-listed to http/https, every resolved IP checked
against private/loopback/link-local/reserved/multicast ranges before
connecting, and redirects re-validated hop by hop (a redirect to an internal
address is the classic bypass for a naive "check the URL, then fetch" guard).

Known residual limitation: the pre-connection DNS check and the actual
connection `requests` makes are two separate resolutions, so a DNS server
returning a public IP for the check and a private IP (with a very short TTL)
for the real connection could theoretically slip through ("DNS rebinding").
Closing that fully would mean resolving once and connecting to the pinned IP
directly (a custom transport adapter). Given this endpoint requires an
authenticated admin/lab_head session already — not an anonymous caller — the
private-IP/loopback/redirect checks here are judged sufficient for the
threat model; documented rather than silently accepted.
"""

import ipaddress
import socket
from dataclasses import dataclass
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse

import requests

from .config import settings

_USER_AGENT = "Mozilla/5.0 (compatible; MediatronBot/1.0; +https://mediatron.tn)"
_MAX_REDIRECTS = 5
_CONNECT_TIMEOUT = 3
_READ_TIMEOUT = 8
_REDIRECT_STATUSES = (301, 302, 303, 307, 308)


class LinkPreviewError(Exception):
    """Message is safe to show the admin directly."""


def _validate_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise LinkPreviewError("Only http:// and https:// links are supported.")
    if not parsed.hostname:
        raise LinkPreviewError("That link doesn't look valid.")

    try:
        addrinfo = socket.getaddrinfo(parsed.hostname, None)
    except socket.gaierror:
        raise LinkPreviewError("Couldn't resolve that link's host.")

    for family, _type, _proto, _canonname, sockaddr in addrinfo:
        ip = ipaddress.ip_address(sockaddr[0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
            raise LinkPreviewError("That link points to a private/internal address, which isn't allowed.")


def fetch_resource(url: str, *, max_bytes: int, accept_content_types: set[str]) -> bytes:
    """SSRF-guarded GET, reused by routers/news.py to download the
    extracted image/PDF after extract_link_preview() finds their URLs."""
    for _ in range(_MAX_REDIRECTS + 1):
        _validate_url(url)
        try:
            resp = requests.get(
                url,
                stream=True,
                allow_redirects=False,
                timeout=(_CONNECT_TIMEOUT, _READ_TIMEOUT),
                headers={"User-Agent": _USER_AGENT},
            )
        except requests.RequestException as exc:
            raise LinkPreviewError(f"Couldn't reach that link ({exc.__class__.__name__}).")

        try:
            if resp.status_code in _REDIRECT_STATUSES:
                location = resp.headers.get("Location")
                if not location:
                    raise LinkPreviewError("That link redirected without a destination.")
                url = urljoin(url, location)
                continue

            if resp.status_code != 200:
                raise LinkPreviewError(f"That link returned an error (HTTP {resp.status_code}).")

            content_type = (resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            if content_type not in accept_content_types:
                raise LinkPreviewError(
                    f"Expected {' or '.join(sorted(accept_content_types))}, got {content_type or 'unknown content'}."
                )

            data = bytearray()
            for chunk in resp.iter_content(8192):
                data.extend(chunk)
                if len(data) > max_bytes:
                    raise LinkPreviewError("That link's content is too large.")
            return bytes(data)
        finally:
            resp.close()

    raise LinkPreviewError("Too many redirects.")


class _MetaTagParser(HTMLParser):
    """Pulls Open Graph / Twitter-card meta tags, <title>, and the first PDF
    link out of an HTML page — deliberately not a full DOM parser (no new
    dependency needed for what's just tag-attribute scraping)."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tags: dict[str, str] = {}
        self.pdf_href: str | None = None
        self._in_title = False
        self._title = ""

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_dict = {k.lower(): (v or "") for k, v in attrs}
        if tag == "meta":
            key = attr_dict.get("property") or attr_dict.get("name")
            content = attr_dict.get("content")
            if key and content:
                self.tags.setdefault(key.lower(), content)
        elif tag == "title":
            self._in_title = True
        elif tag == "a" and self.pdf_href is None:
            href = attr_dict.get("href", "")
            if href.lower().split("?")[0].endswith(".pdf"):
                self.pdf_href = href

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self._title += data

    @property
    def title(self) -> str | None:
        return self._title.strip() or None


@dataclass
class LinkPreviewResult:
    title: str | None
    description: str | None
    site_name: str | None
    image_url: str | None
    document_url: str | None


def extract_link_preview(url: str) -> LinkPreviewResult:
    html_bytes = fetch_resource(
        url,
        max_bytes=settings.link_preview_max_html_bytes,
        accept_content_types={"text/html", "application/xhtml+xml"},
    )
    html_text = html_bytes.decode("utf-8", errors="replace")

    parser = _MetaTagParser()
    try:
        parser.feed(html_text)
    except Exception:
        raise LinkPreviewError("Couldn't parse that page's content.")

    tags = parser.tags
    title = tags.get("og:title") or parser.title
    description = tags.get("og:description") or tags.get("description")
    site_name = tags.get("og:site_name")
    image_url = tags.get("og:image") or tags.get("twitter:image")
    document_url = None

    if image_url:
        image_url = urljoin(url, image_url)
    elif parser.pdf_href:
        document_url = urljoin(url, parser.pdf_href)

    if not any([title, description, image_url, document_url]):
        raise LinkPreviewError(
            "Couldn't find a preview on that page — some sites (notably Facebook/Instagram) "
            "block automated previews. You can still fill in the details and attach a cover "
            "image manually below."
        )

    return LinkPreviewResult(
        title=title,
        description=description,
        site_name=site_name,
        image_url=image_url,
        document_url=document_url,
    )
