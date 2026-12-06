"""Server-side ReportLab PDF generator with bundled DejaVu fonts for Unicode & ₹ support."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
)

from ..schemas import Brief, FindingLabel

_FONTS_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
_FONTS_REGISTERED = False

LABEL_HEX: dict[FindingLabel, str] = {
    "STATED": "#047857",
    "ASSUMED": "#1D4ED8",
    "SUGGESTED_CONFIRM": "#B45309",
    "UNKNOWN": "#475569",
}


def _register_fonts() -> tuple[str, str]:
    """Register bundled DejaVuSans fonts once; fall back to Helvetica only if missing."""
    global _FONTS_REGISTERED
    regular_path = _FONTS_DIR / "DejaVuSans.ttf"
    bold_path = _FONTS_DIR / "DejaVuSans-Bold.ttf"

    if not _FONTS_REGISTERED and regular_path.exists() and bold_path.exists():
        pdfmetrics.registerFont(TTFont("DejaVuSans", str(regular_path)))
        pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", str(bold_path)))
        pdfmetrics.registerFontFamily(
            "DejaVuSans",
            normal="DejaVuSans",
            bold="DejaVuSans-Bold",
        )
        _FONTS_REGISTERED = True

    if _FONTS_REGISTERED:
        return "DejaVuSans", "DejaVuSans-Bold"
    return "Helvetica", "Helvetica-Bold"


def _draw_footer(canvas, doc) -> None:
    """Draw subtle footer with BriefReady branding and page number."""
    font_regular, _ = _register_fonts()
    canvas.saveState()
    canvas.setFont(font_regular, 8)
    canvas.setFillColor(colors.HexColor("#64748B"))
    canvas.drawString(18 * mm, 12 * mm, "BriefReady — Fill, Don't Ask")
    canvas.drawRightString(A4[0] - 18 * mm, 12 * mm, f"Page {doc.page}")
    canvas.restoreState()


def generate_brief_pdf(brief: Brief) -> bytes:
    """Render a 13-section BriefReady project brief into PDF bytes."""
    font_regular, font_bold = _register_fonts()
    buffer = BytesIO()

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=20 * mm,
        title=brief.title,
        author="BriefReady",
    )

    base_styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "BriefTitle",
        parent=base_styles["Title"],
        fontName=font_bold,
        fontSize=18,
        leading=24,
        textColor=colors.HexColor("#0F172A"),
        alignment=0,
        spaceAfter=4,
    )
    meta_style = ParagraphStyle(
        "BriefMeta",
        parent=base_styles["Normal"],
        fontName=font_regular,
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#475569"),
        spaceAfter=10,
    )
    section_heading_style = ParagraphStyle(
        "SectionHeading",
        parent=base_styles["Heading2"],
        fontName=font_bold,
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#1E1B4B"),
        spaceBefore=10,
        spaceAfter=3,
    )
    section_desc_style = ParagraphStyle(
        "SectionDesc",
        parent=base_styles["Normal"],
        fontName=font_regular,
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#64748B"),
        spaceAfter=4,
    )
    item_style = ParagraphStyle(
        "BriefItem",
        parent=base_styles["Normal"],
        fontName=font_regular,
        fontSize=10,
        leading=14.5,
        textColor=colors.HexColor("#1E293B"),
        leftIndent=8,
        spaceAfter=4,
    )
    empty_style = ParagraphStyle(
        "EmptyNote",
        parent=base_styles["Normal"],
        fontName=font_regular,
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#94A3B8"),
        leftIndent=8,
        spaceAfter=4,
    )

    story: list = [
        Paragraph(escape(brief.title), title_style),
        Paragraph(
            escape(f"Project Brief · ID {brief.brief_id} · Updated {brief.updated_at[:10]}"),
            meta_style,
        ),
        HRFlowable(width="100%", thickness=1, color=colors.HexColor("#E2E8F0")),
        Spacer(1, 6),
    ]

    for section in brief.sections:
        story.append(
            Paragraph(escape(f"{section.number}. {section.title}"), section_heading_style)
        )
        if section.description:
            story.append(Paragraph(escape(section.description), section_desc_style))

        if not section.items:
            placeholder = (
                "Not provided by client."
                if section.key == "budget"
                else "No items recorded."
            )
            story.append(Paragraph(escape(placeholder), empty_style))
        else:
            for item in section.items:
                label_color = LABEL_HEX.get(item.label, "#475569")
                badge_html = (
                    f'<font name="{font_bold}" color="{label_color}">'
                    f"[{escape(item.label)}]</font> "
                )
                story.append(Paragraph(f"• {badge_html}{escape(item.text)}", item_style))

        story.append(Spacer(1, 3))

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    return buffer.getvalue()
