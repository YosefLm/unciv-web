// Original: web/BUILDING.md
import {test,expect} from 'bun:test'
import {compactMarkdown} from './minify'
import {read,root} from './worker'
import {join} from 'node:path'
test('formatting-only changes preserve all visible names, literals and fenced examples',()=>{
 const docs=JSON.parse(read(join(root,'web/build/blood-docs-0.0.25.json')))
 const files=Object.keys(docs).filter(k=>/^(docs|pkg|std)\/.+\.md$/.test(k))
 expect(files.length).toBe(147)
 const examples=(s:string)=>s.match(/^ *(?:\x60{3}|~{3})[^\n]*\n[\s\S]*?^ *(?:\x60{3}|~{3}) *$/gm)??[]
 const visible=(s:string)=>s.replace(/[\s\x60*]/g,'')
 for(const k of files){
  const source=docs[k].replace(/\r\n?/g,'\n'),compact=compactMarkdown(source)
  expect(visible(compact)===visible(source)).toBe(true)
  expect(examples(compact)).toEqual(examples(source))
 }
})
test('keep spaces in literal spans and keep list, quote and table boundaries',()=>{
 const source='Read \x60std.Map\x60\nand **values**.\n\n- \x60"a  b"\x60\n- 2\n> Warning\n| a | b |\n~~~\n  x\n\n  y\n~~~'
 expect(compactMarkdown(source)).toBe('Read std.Map and values.\n- \x60"a  b"\x60\n- 2\n> Warning\n| a | b |\n~~~\n  x\n\n  y\n~~~')
})
