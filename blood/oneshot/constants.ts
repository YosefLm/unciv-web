// Original: core/src/com/unciv/Constants.kt
// Expectations come from the pinned Kotlin declarations, independent of any candidate.
// These are source-value checks. Consumers such as CityFounder have separate JUnit fixtures.
export const abi = 'Public UPPER_SNAKE_CASE constants. ALL and VEGETATION use [str; 2] in Kotlin order. STRING_SPLIT_CHARACTER is a single-codepoint str. Float values use f32.'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

export function pinnedAssertions(file:string){
 const block=readFileSync(join(import.meta.dir,'../rules',file),'utf8')
 const assertions=block.split(/\r?\n/).map(line=>line.trim()).filter(line=>line.startsWith('assert '))
 if(!assertions.length)throw Error('Missing source assertions in '+file)
 return assertions.join('\n')
}
export const test=pinnedAssertions('constant_values_tests.blood')
