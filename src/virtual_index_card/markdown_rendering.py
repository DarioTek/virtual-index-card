"""Safe Markdown and LaTeX math rendering for card sides."""

from __future__ import annotations

import re

from latex2mathml.converter import convert as latex_to_mathml
from markdown_it import MarkdownIt
from markupsafe import Markup, escape

# Raw HTML is disabled so card content cannot inject arbitrary markup. Markdown-It
# validates link protocols before emitting anchors (e.g. javascript: is rejected).
_MARKDOWN = MarkdownIt("default", {"html": False, "linkify": False, "typographer": False})
_MATH_DELIMITERS = re.compile(
    r"\$\$(.+?)\$\$|\\\[(.+?)\\\]|\\\((.+?)\\\)|(?<!\\)\$(?!\$)(.+?)(?<!\\)\$(?!\$)",
    re.DOTALL,
)


def _replace_math(source: str) -> tuple[str, dict[str, Markup]]:
    """Replace supported LaTeX delimiters with safe MathML placeholders."""
    rendered: dict[str, Markup] = {}
    parts: list[str] = []
    cursor = 0

    for index, match in enumerate(_MATH_DELIMITERS.finditer(source)):
        parts.append(source[cursor : match.start()])
        latex = next(group for group in match.groups() if group is not None).strip()
        display = match.group(1) is not None or match.group(2) is not None
        token = f"VICMATHPLACEHOLDER{index}END"
        try:
            mathml = latex_to_mathml(latex, display="block" if display else "inline")
        except Exception:
            # Leave malformed math visible as text rather than failing card rendering.
            parts.append(match.group(0))
        else:
            rendered[token] = Markup(mathml)
            parts.append(token)
        cursor = match.end()

    parts.append(source[cursor:])
    return "".join(parts), rendered


def render_inline_markdown(text: str) -> Markup:
    """Render inline Markdown and LaTeX math to safe HTML."""
    source, math_tokens = _replace_math(text)
    html = _MARKDOWN.renderInline(source)
    for token, mathml in math_tokens.items():
        html = html.replace(token, str(mathml))
    return Markup(html)


def render_markdown(text: str) -> Markup:
    """Render Markdown and LaTeX math to safe HTML for review display."""
    source, math_tokens = _replace_math(text)
    html = _MARKDOWN.render(source)
    for token, mathml in math_tokens.items():
        html = html.replace(token, str(mathml))
    return Markup('<div class="markdown-content">{}</div>').format(Markup(html))
