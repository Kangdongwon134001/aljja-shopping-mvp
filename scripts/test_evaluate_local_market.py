import io
import unittest
from xml.sax.saxutils import escape
from zipfile import ZipFile

from evaluate_local_market import analyze


def sheet(rows):
    items = []
    for i, row in enumerate(rows, 1):
        cells = "".join(f'<c r="{col}{i}" t="inlineStr"><is><t>{escape(value)}</t></is></c>'
                        for col, value in row.items())
        items.append(f'<row r="{i}">{cells}</row>')
    return ('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            '<sheetData>' + "".join(items) + '</sheetData></worksheet>')


def workbook():
    first = [{"C": "2026.10 현재", "K": "세대수"},
             {"B": "시흥시", "D": "1,000", "K": "400"},
             {"B": "은행동", "D": "100", "K": "40"}]
    second = [{"E": "1인"}, {"B": "합계", "D": "400", "E": "120"},
              {"B": "은행동", "D": "40", "E": "12"}]
    buffer = io.BytesIO()
    with ZipFile(buffer, "w") as book:
        book.writestr("xl/worksheets/sheet1.xml", sheet(first))
        book.writestr("xl/worksheets/sheet2.xml", sheet(second))
    return buffer.getvalue()


class MarketTests(unittest.TestCase):
    def test_counts_and_period(self):
        result = analyze(workbook(), ["은행동"])
        self.assertEqual(result["period"], "2026.10")
        self.assertEqual(result["city"]["households"], 400)
        self.assertEqual(result["area_total"]["one_person_households"], 12)

    def test_missing_area_is_not_zero(self):
        with self.assertRaises(ValueError):
            analyze(workbook(), ["없는동"])


if __name__ == "__main__":
    unittest.main()
