// Original: web/BUILDING.md
export function syntaxLine(diagnostic:string,code:string){
 const match=/^Error: check-failed .*?syntax_error:[\s\S]*?candidate\.blood:(\d+):\d+/.exec(diagnostic)
 const index=match?Number(match[1])-1:-1
 const line=code.split('\n')[index]
 return index>=2&&line?.trim()&&line.length<=500?index:-1
}
export function replaceLine(code:string,index:number,answer:string){
 const {replacement}=JSON.parse(answer)
 const lines=code.split('\n')
 if(!Number.isInteger(index)||index<2||index>=lines.length||typeof replacement!=='string'||
  !replacement.trim()||replacement.length>600||/[\r\n]/.test(replacement)||replacement.includes('//')||
  lines[index].trim()===replacement.trim())throw Error('Invalid single-line repair')
 lines[index]=replacement
 return lines.join('\n')
}

// Only compiler-identified implementation lines may be edited. Keep every
// test and the existing mutant unchanged, then recompile the entire draft.
export function borrowTargets(log:string,code:string){
 const lines=code.split('\n'),targets=new Map<number,string[]>()
 for(const match of log.matchAll(/^\[access\] rejected moved_read_param: .*?parameter `(\w+)`.*? at candidate\.blood:(\d+):\d+/gm)){
  const n=Number(match[2]),line=lines[n-1]
  if(n<3||!line||line.length>500||!line.includes(match[1]))continue
  targets.set(n,[...new Set([...(targets.get(n)??[]),match[1]])])
 }
 return [...targets].slice(0,10).map(([n,names])=>({n,names,line:lines[n-1],context:lines.slice(Math.max(0,n-5),n-1)}))
}
export function applyBorrowEdits(code:string,targets:ReturnType<typeof borrowTargets>,answer:string){
 const edits=JSON.parse(answer).edits
 if(!targets.length||!Array.isArray(edits)||edits.length!==targets.length)throw Error('Missing ownership edits')
 for(const target of targets){
  const edit=edits.find(e=>e.n===target.n)
  if(!edit||code.split('\n')[target.n-1]!==target.line)throw Error('Unexpected ownership edit')
  code=replaceLine(code,target.n-1,JSON.stringify(edit))
 }
 return code
}
