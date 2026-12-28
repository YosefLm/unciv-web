# Original: core/src/com/unciv/Constants.kt
# Original: core/src/com/unciv/utils/Randomness.kt
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from converter import emit, RULES, run_index


class ConverterTest(unittest.TestCase):
    def test_reject_partial_features(self):
        with TemporaryDirectory() as directory:
            source = Path(directory) / 'Fixture.kt'
            source.write_text("""
                const val number = 42
                const val tooLarge = 999999999999999999999999
                const val unsafe = "$number items"
                const val composite = number + 1
                const val flag = true
                const val amount = 43L
                const val rate = 3f
                const val count: Long = 1
                val live get() = number
                enum class Choice { A, B }
                enum class Complex(val cost: Int) { A(1) }
                enum class Method { A; fun action() = 1 }
                fun add(x: Int) = x + 2
            """, encoding='utf8')
            rows = []
            for row in run_index(Path(directory),[source.name],'--converter').splitlines():
                path,line,kind,name,value = row.split('\t')
                self.assertEqual(path,source.name)
                rows.append((int(line),kind,name,value))
            code,report=emit([source.name],{source.name:rows},RULES)
            self.assertEqual(report['emitted'],6)
            self.assertIn('_amount: i64 = 43\n',code)
            self.assertIn('_count: i64 = 1\n',code)
            self.assertIn('_rate: f32 = 3.0\n',code)
            self.assertIn('_Choice { A,B }',code)
            for name in ('tooLarge','unsafe','composite','live','Complex','Method','add'):
                self.assertNotIn('_'+name,code)


if __name__ == '__main__':
    unittest.main()
