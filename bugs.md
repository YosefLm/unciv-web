<!-- Original: web/BUGS.md -->
# Blood migration bug log

Source links refer to the original [fork revision](https://github.com/YosefLm/unciv-web/tree/0e86d0865585e269b1a9498ce88ea579792104a1) or the corresponding local files. The original browser report remains in [web/BUGS.md](web/BUGS.md).

## B001 · Language options differed by 304 channel bytes

**Original rendering variability, controlled in E2E.** Open Gameplay, Display, Automation and Language in order. The first differing channel was red at (621,638) in the ê in Português. The difference was confined to a 12×16 region. Two runs of the original alone also differed.

[DisplayTab.kt lines 100–103](https://github.com/YosefLm/unciv-web/blob/0e86d0865585e269b1a9498ce88ea579792104a1/core/src/com/unciv/ui/popups/options/DisplayTab.kt#L100-L103) renders FPS digits even for the offscreen label. The font [packs glyphs on demand](core/src/com/unciv/ui/components/fonts/NativeBitmapFontData.kt) and [regenerates mipmaps](core/src/com/unciv/ui/components/fonts/MipmappedFontTexture.kt). At 5 FPS the glyph landed at (223,672) and at 60 FPS at (104,836), with the same source raster. Different positions changed the sampled pixels.

[The harness](blood/parity/run.cjs) now provides 60 to this label only, in both browser contexts. The [seven-view run](web/build/validation/blood/parity-3se0l2lz) matched both RGBA and PNG bytes. Live FPS remains variable. This does not guarantee two different machines will produce the same screenshot at arbitrary times.

## B002 · Opening tile highlight sampled in different phases

**Test timing issue, fixed.** After Quickstart, screenshots taken every 600 ms could repeatedly observe one phase of the opening blink. The [map holder](https://github.com/YosefLm/unciv-web/blob/0e86d0865585e269b1a9498ce88ea579792104a1/core/src/com/unciv/ui/screens/worldscreen/worldmap/WorldMapHolder.kt#L664-L671) alternates visibility every 300 ms. The [capture loop](blood/parity/run.cjs) waits for the animation and then samples off-cycle. The game animation is unchanged.

## B003 · Battle damage rounding differed before conversion to integer

**Port arithmetic issue, fixed in the browser.** Computing powers with Blood library functions or using reciprocal division can differ from browser Math.pow. The generated version of [BattleDamage.kt](core/src/com/unciv/logic/battle/BattleDamage.kt) uses browser powers. [Blood damage](blood/battle/damage.blood) now imports the same operation from [the host](blood/stage.mjs). Run the battle test in [wasm.test.mjs](blood/wasm.test.mjs) for exact pre-rounding comparisons.

## B004 · Windows build failed with CreateProcess error 206

**Toolchain limitation, workaround verified.** The external TeaVM compiler command exceeded the Windows command length. [run.ps1](blood/run.ps1) uses the in-process setting described in [BUILDING.md](web/BUILDING.md) with an 8 GiB JVM heap. The original build completed with that setting.

## B005 · Trade.set copies individual offers

**Deferred port difference.** [Trade.kt lines 44–48](https://github.com/YosefLm/unciv-web/blob/0e86d0865585e269b1a9498ce88ea579792104a1/core/src/com/unciv/logic/trade/Trade.kt#L44-L48) adds existing offer objects to new lists. [Blood Trade.set](blood/deals/trade.blood) currently clones the owned lists. Mutating an offer after assigning a trade can therefore affect both trades in Kotlin and only one in Blood. This standalone package has not replaced the live trade subsystem. Add a cross-language mutation fixture before cutover.

## B006 · City context in building filters

**Deferred upstream TODO.** [CityCivFilterTests.testBuildingFilters](tests/src/com/unciv/logic/filter/CityCivFilterTests.kt) expects the Culture count to stay at one after adding the conditional building. The original test attributes this to missing city context. [The Blood test](blood/pending/city/filters_tests.blood) preserves that expectation pending game fixtures.

## B007 · Defensive pact assertion checks the same direction twice

[DefensivePactTests](tests/src/com/unciv/logic/civilization/DefensivePactTests.kt) repeats the check from B to A on both sides of an OR in “Civs with Defensive Pacts are called in”. Preserved for parity in the [civilization tests](blood/pending/civilization).

## B008 · Float movement operations scale the packed value twice

[FixedPointMovement.kt lines 47 and 53](https://github.com/YosefLm/unciv-web/blob/0e86d0865585e269b1a9498ce88ea579792104a1/core/src/com/unciv/logic/map/pathingmap/FixedPointMovement.kt#L47-L53) passes an operation on raw bits into the movement constructor. Starting at 1.0, multiplying by 0.5f or dividing by 2.0f yields 450 bits, or 15.0. [Blood preserves these overloads](blood/movement/fixed_point.blood).

## B009 · Removing a queue value ignores the requested value

[LongPriorityQueue.remove](core/src/com/unciv/utils/LongPriorityQueue.kt) fills the root hole whenever the queue is nonempty. It never checks the requested value. The [Blood queue](blood/queue/queue.blood) preserves this behavior. [Removal tests](blood/queue/removal_tests.blood) cover an absent value and the small-input removeAll branch.
## B010 · Victory fixture assumes insertion order

[The Blood entry point test](blood/victory/availability_tests.blood#L90) checks the first victory by name and separately checks enabled membership. [The original](tests/src/com/unciv/models/ruleset/VictoryAvailabilityTests.kt) checks ruleset membership independently of order. The current single-victory fixture passes. Revisit when integrating the full ruleset. The [validation case](blood/victory/availability_tests.blood) now exercises target checks and civilization filters.

## B011 · Conditional validation covers a subset of errors

[TranslationTests](tests/src/com/unciv/logic/TranslationTests.kt) runs the full validator. [The Blood test](blood/translations/conditional_tests.blood) checks conditional syntax and unknown types, so unexpected errors from other validator passes can go undetected. Ordering checks read properties directly. Recheck loaded locales after full ruleset integration.

## B012 · Generated object names in validation tests

[The validator fixtures](blood/basics/validator_tests.blood) assign replacement and resource names directly. [The Kotlin tests](tests/src/com/unciv/uniques/RulesetValidatorTests.kt) create objects through TestGame. Revisit identity and default values when the TestGame factories are available.

## B013 · Identical offers on opposite sides of a trade

[DiplomacyTurnManager.nextTurnTrades](core/src/com/unciv/logic/civilization/diplomacy/DiplomacyTurnManager.kt#L247) uses a set union. If both sides have equal timed offers, only the first offer decrements. The [Blood regression test](blood/deals/trade_turn_tests.blood) preserves the differing durations.

## B014 · OdMap fixture and codec coverage

[OdMap tests](blood/saves/odmap_tests.blood) load terrain definitions directly and generate PNG fixtures without LibGDX. [The importer](blood/saves/od_import.blood) supports classic ZIP and non-interlaced 8-bit RGB or RGBA maps. Compare with [Kotlin import](core/src/com/unciv/logic/map/OdMapImport.kt) after full map initialization and ruleset loading are available.

## B015 · Shared policy branches after removal

[Ruleset merging](core/src/com/unciv/models/ruleset/Ruleset.kt#L309) mutates shared branch members when removing policies, potentially leaving stale entries in the base ruleset. [The source tests](tests/src/com/unciv/models/ruleset/TestComplexRulesetMerging.kt#L40) disable several reference checks. [Blood policy merging](blood/basics/merge_policy.blood) preserves the sharing.

## B016 · Template spacing check skips some malformed lines

[The source reader](core/src/com/unciv/models/translations/TranslationFileReader.kt) treats lines missing the full separator as comments. [The template test](tests/src/com/unciv/logic/TranslationTests.kt#L351) skips those lines before checking for missing spaces. [Blood](blood/translations/template_tests.blood) preserves the original filtering.

## B017 · Gold refund assertion checks the first trade

[GoldGiftingTests.kt](tests/src/com/unciv/logic/civilization/diplomacy/GoldGiftingTests.kt#L124) creates a 900-gold refund but evaluates the original offer before accepting the refund. [The Blood assertion](blood/deals/gifts_tests.blood#L128) retains this behavior. Neither assertion verifies the refund offer's acceptability.

## B018 · Translation diagnostics can stop on mismatched group counts

[Blood group translation](blood/translations/translation_extensions.blood#L149) asserts that the parameter counts agree. [The source diagnostic](tests/src/com/unciv/logic/TranslationTests.kt#L1098) handles a [Kotlin exception](core/src/com/unciv/models/translations/TranslationExtensions.kt#L287) and continues. Input equality alone cannot establish identical translated output.

## B019 · Defensive pact checks one direction twice

[DefensivePactTests](tests/src/com/unciv/logic/civilization/DefensivePactTests.kt#L39) checks the same relationship on both sides of an OR. [Blood](blood/deals/pact_tests.blood) preserves the original and tests symmetry separately.

## B020 · TestGame assigns terrain before replacing the map

[makeHexagonalMap](tests/src/com/unciv/testing/TestGame.kt#L119) updates the old map. [The Blood fixture](blood/filters/tile_filter_tests.blood) follows the resulting default land choice.

## B021 · Translation writer uses explicit fields

[Blood](blood/translations/translation_writer.blood) reads selected tables and field lists in place of [Kotlin reflection](core/src/com/unciv/models/translations/TranslationFileWriter.kt). Unknown and deprecated unique handling and exact file layout remain unverified.

## B022 · A single explored tile at the origin looks empty

[ExploredRegion.isEmpty](core/src/com/unciv/logic/civilization/ExploredRegion.kt) uses zero bounds as its empty sentinel. Adding the next tile can overwrite an origin-only region. [The original ignored test](tests/src/com/unciv/logic/civilization/ExploredRegionTests.kt) remains [pending](blood/pending/hex/region_tests.blood). [Blood](blood/hex/region.blood) preserves the original behavior.

[LongPriorityQueue.addAll(Collection)](core/src/com/unciv/utils/LongPriorityQueue.kt#L103) bubbles indices in reverse through the former last index. In the compiled Kotlin class, adding 4, 3, 2, 1 to an empty queue produces [1, 4, 2, 3], leaving 4 above 3. Adding an empty collection then changes it to [1, 3, 2, 4]. Both calls return false. The [Blood regression](blood/queue/comparator_tests.blood) preserves these results. The LongArray overload walks forward.

[Constants.stringSplitCharacter](core/src/com/unciv/Constants.kt#L112) is U+241F, although its source comment says U+241. The [Blood assertion](blood/rules/constant_values_tests.blood#L73) checks the actual character.

[LongPriorityQueue.clone](core/src/com/unciv/utils/LongPriorityQueue.kt#L271) passes size as the source start index to copyInto. It copies the unused tail and can exceed the destination capacity.

[LongPriorityQueue.Iterator](core/src/com/unciv/utils/LongPriorityQueue.kt#L311) starts at index -1 with removal enabled. A remove before next can call fillHole(-1). next checks the previous index before advancing, so calling it after the last element can access the first unused slot or exceed the array bounds.
