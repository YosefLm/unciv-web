// Original: web/BUILDING.md
import native from './native'
import tools from './tools'
import {existsSync} from 'node:fs'

export default function translation(pi:any){
 native(pi)
 if(existsSync('coverage.txt'))tools(pi,true)
 else if(existsSync('task.json'))tools(pi)
}
