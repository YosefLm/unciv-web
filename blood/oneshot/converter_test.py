# Original: core/src/com/unciv/Constants.kt
# Original: core/src/com/unciv/utils/Randomness.kt
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import subprocess
from plan import ROOT
from direct import repeated_mask
from converter import emit, RULES, run_index, repeated_shape


class ConverterTest(unittest.TestCase):
    def test_repeated_mask(self):
        source='private val p = IntArray(8) { if (it < 4) base[it] else base[it - 4] }'
        self.assertEqual(repeated_mask(source,'base',4),3)
        for mutant in [source.replace('- 4','- 3'),source.replace('(8)','(4)'),source.replace('base','other')]:
            with self.assertRaises(ValueError):
                repeated_mask(mutant,'base',4)

    def test_shape_ranking(self):
        self.assertEqual(repeated_shape('FunctionExpression','operator fun plus(other: Int) = bits + other'),
                         ('FunctionExpression','operator','plus'))
        self.assertEqual(repeated_shape('Property','val list = arrayListOf<String>()'),
                         ('Property','call','arrayListOf'))
        self.assertIsNone(repeated_shape('EnumEntry','FIRE'))

    def test_specialized_lowering_rejects_mutations(self):
        fixtures = [
            ('TileMap.kt','--generate-lookup','getOrNull(x + radius, y - radius)','getOrNull(x + radius, y + radius)'),
            ('TileMap.kt','--generate-lookup','getOrNull(y - bottomY)','getOrNull(y + bottomY)'),
            ('TileMap.kt','--generate-neighbor','x1 - (x2 - radius)','x1 + (x2 - radius)'),
            ('pathingmap/PrioritizedNode.kt','--generate-priority','and RouteNode.UNDERESTIMATED_TOTAL_HI_MASK.inv()','or RouteNode.UNDERESTIMATED_TOTAL_HI_MASK.inv()'),
            ('HexMath.kt','--generate-hex','hour / 12f','hour / 6f'),
            ('mapgenerator/MapGenerationRandomness.kt','--generate-offsets','ushr 32','ushr 31'),
            ('pathingmap/FixedPointMovement.kt','--generate-movement','bits + other.bits','bits - other.bits'),
            ('pathingmap/FixedPointMovement.kt','--generate-movement','bits.compareTo(other.bits)','other.bits.compareTo(bits)'),
            ('pathingmap/FixedPointMovement.kt','--generate-movement','bits.coerceAtMost(max.bits)','bits.coerceAtLeast(max.bits)'),
            ('pathingmap/RouteNode.kt','--generate-route','TURNS_BIT_COUNT = 6','TURNS_BIT_COUNT = 7'),
            ('pathingmap/RouteNode.kt','--generate-route','TILE_IDX_OFFSET = 0','TILE_IDX_OFFSET = missing'),
            ('mapgenerator/Perlin.kt','--generate-interpolation','t * 6 - 15','t * (6 - 15)'),
        ]
        with TemporaryDirectory() as directory:
            for name,mode,before,after in fixtures:
                path=Path('core/src/com/unciv/logic/map') / name
                file=Path(directory) / path
                file.parent.mkdir(parents=True,exist_ok=True)
                source=(ROOT/path).read_text(encoding='utf8')
                self.assertIn(before,source)
                file.write_text(source.replace(before,after),encoding='utf8')
                with self.assertRaises(subprocess.CalledProcessError):
                    run_index(Path(directory),[],mode)

    def test_registry_and_group_guards(self):
        fixtures=[
            ('models/ruleset/unique/UniqueFlag.kt','--generate-flags','EnumSet.of(HiddenToUsers)','EnumSet.of(Missing)'),
            ('models/ruleset/unique/UniqueFlag.kt','--generate-flags','EnumSet.of(NoConditionals)','EnumSet.allOf(NoConditionals)'),
            ('models/UncivSound.kt','--generate-sounds','Bombard, Chimes, Choir','Chimes, Chimes, Choir'),
            ('models/UncivSound.kt','--generate-sounds','Silent = UncivSound("")','Silent = UncivSound("mute")'),
            ('Constants.kt','--generate-groups','arrayOf(forest, jungle)','arrayOf(forest, unknown)'),
            ('Constants.kt','--generate-groups','setOf(uppercaseAll, lowercaseAll)','setOf(uppercaseAll, uppercaseAll)'),
        ]
        with TemporaryDirectory() as directory:
            for name,mode,before,after in fixtures:
                path=Path('core/src/com/unciv') / name
                file=Path(directory) / path
                file.parent.mkdir(parents=True,exist_ok=True)
                source=(ROOT/path).read_text(encoding='utf8')
                self.assertIn(before,source)
                file.write_text(source.replace(before,after),encoding='utf8')
                with self.assertRaises(subprocess.CalledProcessError):
                    run_index(Path(directory),[],mode)

    def test_reject_partial_features(self):
        with TemporaryDirectory() as directory:
            source = Path(directory) / 'Fixture.kt'
            source.write_text("""
                const val malus = -50
                const val pressure = -60f
                const val calculated = -(1 + 2)
                object Sample {
                    private val matrix = arrayOf(intArrayOf(1,0),intArrayOf(-1,2))
                    private val ragged = arrayOf(intArrayOf(1),intArrayOf(2,3))
                    private val modified = arrayOf(intArrayOf(0))
                    fun mutate() { modified[0][0] += 1 }
                    private val escaped = arrayOf(intArrayOf(1))
                    fun leak() = escaped[0]
                    private val computed = arrayOf(intArrayOf(foo()))
                    private var writable = arrayOf(intArrayOf(0))
                    private val table = intArrayOf(12, 7, 35)
                    private val spread = intArrayOf(*table)
                    private val call = intArrayOf(foo())
                    private var mutable = intArrayOf(1)
                }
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
            self.assertEqual(report['emitted'],10)
            self.assertIn('_matrix: [i32; 4] = [1, 0, -1, 2]',code)
            self.assertIn('_table: [i32; 3] = [12, 7, 35]',code)
            self.assertIn('_malus: i32 = -50',code)
            self.assertIn('_pressure: f32 = -60.0',code)
            self.assertIn('_amount: i64 = 43\n',code)
            self.assertIn('_count: i64 = 1\n',code)
            self.assertIn('_rate: f32 = 3.0\n',code)
            self.assertIn('_Choice { A,B }',code)
            for name in ('modified','escaped','computed','writable','ragged','tooLarge','unsafe','composite','live','Complex','Method','add'):
                self.assertNotIn('_'+name,code)


if __name__ == '__main__':
    unittest.main()
