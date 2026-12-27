// Original: web/BUILDING.md
// Prompt-only compact Markdown. Keep examples, paths, warnings and signatures intact.
export function compactMarkdown(text:string){
 const output:string[]=[]
 let fence='',paragraph=false,blank=false
 for(const line of text.replace(/\r\n?/g,'\n').split('\n')){
  if(fence){
   output.push(line)
   const end=line.trim()
   if(end.length>=fence.length&&[...end].every(c=>c===fence[0]))fence=''
   continue
  }
  const start=/^\s*(\x60{3,}|~{3,})/.exec(line)
  if(start){
   fence=start[1];output.push(line);paragraph=false;blank=false;continue
  }
  if(!line.trim()){
   blank=true;paragraph=false;continue
  }
  if(/^(?: {4}|\t)/.test(line)){
   if(blank)output.push('')
   output.push(line);paragraph=false;blank=false;continue
  }
  const prose=/^[\p{L}\p{N}(\x60*]/u.test(line)&&!/^(\d+[.)]|\*)\s/.test(line)&&!line.includes('|')
  const hardBreak=/(?: {2}|\\)$/.test(line)
  const raw=hardBreak?line:line.trimEnd()
  // Remove only paired formatting delimiters. Keep spans containing literals,
  // escapes, whitespace, markup or punctuation that could merge with prose.
  const plain=raw.replace(/(?<![\w\\\x60])\x60([a-zA-Z_][a-zA-Z_0-9.:/()<>-]*)\x60(?![\w\x60])/g,'$1')
   .replace(/(?<![\w\\*])\*\*([\w][\w .:/-]*)\*\*(?![\w*])/g,'$1')
  const compact=/\x60/.test(plain)||hardBreak?plain:plain.replace(/(\S)[ \t]{2,}(?=\S)/g,'$1 ')
  if(paragraph&&prose&&!blank)output[output.length-1]+=' '+compact
  else output.push(compact)
  paragraph=prose&&!hardBreak
  blank=false
 }
 return output.join('\n')
}
