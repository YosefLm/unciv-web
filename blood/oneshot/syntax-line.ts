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
