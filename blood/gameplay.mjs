// Original: core/src/com/unciv/logic/civilization/managers/TechManager.kt
// Original: core/src/com/unciv/logic/battle/BattleDamage.kt
// Original: core/src/com/unciv/logic/city/managers/CityPopulationManager.kt
// Original: core/src/com/unciv/logic/city/CityStats.kt
import assert from 'node:assert/strict';

// Fail closed on changed compiler output, including inlined branches.
export function integrateGameplay(app) {
    function substitute(before, after, count = 1) {
        const parts = app.split(before);
        assert.equal(parts.length - 1, count, 'Unexpected TeaVM sites for ' + before);
        app = parts.join(after);
    }

    // Original: core/src/com/unciv/logic/map/HexMath.kt
    // Kotlin's generated HexCoord hash uses the same wrapping multiply-add as withHash.
    const hash = 'culm_HexCoord_hashCode = $this => {\n    return ';
    substitute(hash + '($this.$x2 * 31 | 0) + $this.$y2 | 0;',
        hash + 'uncivBlood.identifiers_with_hash($this.$x2, $this.$y2);');

    substitute('var$7 / (1.0 + var$8 / var$10 * 0.30000001192092896)',
        'uncivBlood.research_discount(var$7, var$8, var$10)', 5);
    substitute('($count$iv - 1 | 0) * $mapSizePredef.$techCostPerCityModifier',
        'uncivBlood.research_cities($count$iv, $mapSizePredef.$techCostPerCityModifier)', 2);
    substitute('$techCost.$element1 * (1.0 + $cityModifier.$element1)',
        'uncivBlood.research_total($techCost.$element1, $cityModifier.$element1)');
    substitute('return (var$4 - var$5 | 0) - $spareScience | 0;',
        'return uncivBlood.research_remaining(var$4, var$5, $spareScience);');
    substitute('($this.$scienceFromResearchAgreements / 3 | 0) * var$3.$element1',
        'uncivBlood.research_agreement($this.$scienceFromResearchAgreements, var$3.$element1)');
    const science = '($rt_nullCheck(($rt_nullCheck(($rt_nullCheck($techName)).$stats)).$statsForNextTurn)).$science';
    substitute('Math.ceil($remainingCost / ' + science + ')',
        'uncivBlood.research_turns($remainingCost, ' + science + ')');
    const rawCost = '($rt_nullCheck($rt_castToClass(var$3, cumrt_Technology))).$cost1';
    substitute('jl_Math_min($extraScienceLeftOver, jl_Math_max0(var$7, ' + rawCost + '))',
        'uncivBlood.research_overflow($extraScienceLeftOver, var$7, ' + rawCost + ')');

    substitute('1.0 - (100 - culb_MapUnitCombatant_getHealth(var$2) | 0) / 300.0',
        'uncivBlood.battle_health(culb_MapUnitCombatant_getHealth(var$2))');
    const start = 'culb_BattleDamage_damageModifier = ($this, $attackerToDefenderRatio, $damageToAttacker, $randomnessFactor) => {';
    const section = app.split(start);
    assert.equal(section.length, 2);
    const body = section[1].split('\n},')[0];
    const power = 'jl_Math_pow((jl_Math_pow(var$4, var$6) + 3.0) / 4.0, 4.0)';
    assert.ok(body.includes(power) && body.trimEnd().endsWith('return (24.0 + 12.0 * $randomnessFactor) * $ratioModifier;'));
    substitute(start + body, start +
        '\n    return uncivBlood.battle_damage($attackerToDefenderRatio, $damageToAttacker, $randomnessFactor);');

    // Preserve both null checks and TeaVM's reassignment of the capital local.
    // The two population reads are in one uninterrupted continuation.
    const trade = [
        'var$2 = ($rt_nullCheck(($rt_nullCheck($capitalForTradeRoutePurposes)).$population)).$population0 * 0.15000000596046448;',
        '$capitalForTradeRoutePurposes = $rt_nullCheck($this.$city2);',
        '$stats.$gold = var$2 + ($rt_nullCheck($capitalForTradeRoutePurposes.$population)).$population0 * 1.100000023841858 - 1.0;'
    ];
    substitute(trade.join('\n            '), [
        trade[0].split(' * ')[0] + ';',
        trade[1],
        '$stats.$gold = uncivBlood.city_trade_gold(var$2, ($rt_nullCheck($capitalForTradeRoutePurposes.$population)).$population0);'
    ].join('\n            '));

    substitute('(15 + (8 * var$1 | 0) | 0) + Math.floor(jl_Math_pow(var$1, 1.5))',
        'uncivBlood.city_food_base($this.$population0)');
    substitute('$rt_doubleToInt($rt_imul($foodNeededToGrow, $food) / 100.0)',
        'uncivBlood.city_food_carry($foodNeededToGrow, $food)');
    substitute('return !($food >= 4.0) ? (!($food >= 2.0) ? ($food >= 1.0 ? 1.0 : 0.0) : 2.0) : 2.0 + $rt_doubleToInt($food / 4.0);',
        'return uncivBlood.city_excess_production($food);');
    // Original: core/src/com/unciv/models/ruleset/Speed.kt
    // Original: core/src/com/unciv/logic/GameInfo.kt
    substitute('($this.$turns + ($rt_imul(var$4, var$7) / 100 | 0) | 0) + $turnOffset | 0',
        'uncivBlood.calendar_turn($this.$turns, var$4, var$7, $turnOffset)');
    for (const end of ['var$10', '$turnOffset']) {
        substitute('var$8 + (' + end + ' - var$4 | 0) * var$9',
            'uncivBlood.calendar_year(var$8, var$4, ' + end + ', var$9)');
    }

    // Original: web/dependencies.lock.properties
    // The platform owns the clock and canvas. Blood performs the numeric conversions.
    substitute('$rt_doubleToInt = n => Math.abs(n) < 2147483648 ? n | 0 : $rt_saturateToInt(n),',
        '$rt_doubleToInt = uncivBlood.backend_int,');
    substitute('Long_toNumber(Long_asIntN(64, $currTimeStamp - $this.$lastTimeStamp)) / 1000.0',
        'uncivBlood.backend_delta(Long_toNumber(Long_asIntN(64, $currTimeStamp - $this.$lastTimeStamp)))');
    substitute('if (var$2 > 1.0) {\n        $this.$fps = var$3;',
        'if (uncivBlood.backend_sample(var$2)) {\n        $this.$fps = var$3;');
    for (const dim of ['$width', '$height']) {
        substitute('$rt_doubleToInt(' + dim + ' * $density)', 'uncivBlood.backend_pixels(' + dim + ', $density)');
    }
    substitute('96.0 * cgxgtbw_WebGraphics_getNativeScreenDensity($this)',
        'uncivBlood.backend_ppi(cgxgtbw_WebGraphics_getNativeScreenDensity($this))');
    return app;
}
