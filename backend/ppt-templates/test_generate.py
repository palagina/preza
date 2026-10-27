import contextlib
import io
import unittest
from unittest.mock import patch

from pptx import Presentation
from pptx.oxml.ns import qn
from lxml import etree

import generate


class GenerateTests(unittest.TestCase):
    def payload(self, template_id):
        return {
            "templateId": template_id,
            "slides": [
                {
                    "layout": "title_slide",
                    "title": "Test title",
                    "content": ["Test subtitle"],
                    "speakerNotes": "Title notes",
                },
                {
                    "layout": "title_and_content",
                    "title": "Test content",
                    "content": ["First point", "Second point"],
                    "speakerNotes": "Content notes",
                },
            ],
        }

    def assert_deck(self, output):
        deck = Presentation(output)
        self.assertEqual(len(deck.slides), 2)
        for slide, title, content, notes in zip(
            deck.slides,
            ["Test title", "Test content"],
            [["Test subtitle"], ["First point", "Second point"]],
            ["Title notes", "Content notes"],
        ):
            text = "\n".join(
                shape.text for shape in slide.shapes if shape.has_text_frame
            )
            for expected in [title, *content]:
                self.assertIn(expected, text)
            self.assertEqual(slide.notes_slide.notes_text_frame.text, notes)
        body_paragraphs = [
            paragraph
            for shape in deck.slides[1].shapes if shape.has_text_frame
            for paragraph in shape.text_frame.paragraphs
            if paragraph.text in {"First point", "Second point"}
        ]
        self.assertEqual(len(body_paragraphs), 2)
        for paragraph in body_paragraphs:
            self.assert_bullet(paragraph)

    def assert_bullet(self, paragraph):
        properties = paragraph._p.find(qn("a:pPr"))
        self.assertIsNotNone(properties)
        self.assertEqual(properties.find(qn("a:buChar")).get("char"), "\u2022")
        self.assertEqual(properties.find(qn("a:buFont")).get("typeface"), "Arial")
        self.assertIsNone(properties.find(qn("a:buNone")))
        self.assertIsNone(properties.find(qn("a:buAutoNum")))
        self.assertGreater(int(properties.get("marL")), 0)
        self.assertLess(int(properties.get("indent")), 0)

    def test_bullets_override_hidden_template_markers_and_normalize_content(self):
        prs = Presentation()
        slide = prs.slides.add_slide(prs.slide_layouts[1])
        body = slide.placeholders[1]
        properties = body.text_frame.paragraphs[0]._p.get_or_add_pPr()
        etree.SubElement(properties, qn("a:buNone"))
        generate.set_placeholder_bullets(body, [
            "\u2022 **First point**\n- Second point",
            "Third point",
        ])
        self.assertEqual(
            [paragraph.text for paragraph in body.text_frame.paragraphs],
            ["First point", "Second point", "Third point"],
        )
        for paragraph in body.text_frame.paragraphs:
            self.assert_bullet(paragraph)
        self.assertTrue(body.text_frame.paragraphs[0].runs[0].font.bold)

    def test_all_templates_preserve_slide_count_text_and_notes(self):
        for mapping in sorted(generate.MAPPINGS_DIR.glob("*.json")):
            with self.subTest(template=mapping.stem):
                logs = io.StringIO()
                with contextlib.redirect_stderr(logs):
                    output = generate.generate(self.payload(mapping.stem))
                self.assertNotIn("ERROR", logs.getvalue())
                self.assert_deck(output)

    def test_fallback_removes_partial_slide_and_preserves_previous_slides(self):
        original_render = generate.render_slide

        def fail_second_slide(prs, slide_data, layout_map):
            if slide_data["title"] == "Test content":
                prs.slides.add_slide(prs.slide_layouts[0])
                raise ValueError("Simulated rendering failure")
            return original_render(prs, slide_data, layout_map)

        logs = io.StringIO()
        with patch.object(generate, "render_slide", side_effect=fail_second_slide):
            with contextlib.redirect_stderr(logs):
                output = generate.generate(self.payload("executive_green"))
        self.assertIn("Fallback succeeded for slide 2", logs.getvalue())
        self.assert_deck(output)


if __name__ == "__main__":
    unittest.main()
