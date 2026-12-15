"""Safe CommonMark rendering for plain-text card sides."""

from __future__ import annotations

from markdown_it import MarkdownIt
from markupsafe import Markup

# Raw HTML is disabled so card content can never inject arbitrary markup. Markdown-It
# also validates link protocols before emitting anchors (e.g. javascript: is rejected).
_MARKDOWN = MarkdownIt("default", {"html": False, "linkify": False, "typographer": False})


def render_markdown(text: str) -> Markup:
    """Render user-authored Markdown to safe HTML for review display."""
    return Markup('<div class="markdown-content">{}</div>').format(
        Markup(_MARKDOWN.render(text))
    )
