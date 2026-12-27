// Original: settings.gradle.kts
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {digest,generate,log,read,save} from './worker'

// Kotlin PSI and JS both use UTF-16 offsets. Never infer function ends by
// counting braces in comments, templates, multiline strings or local classes.
const parser=String.raw`// Original: settings.gradle.kts
import java.nio.file.*;
import org.jetbrains.kotlin.cli.jvm.compiler.*;
import org.jetbrains.kotlin.config.CompilerConfiguration;
import org.jetbrains.kotlin.com.intellij.openapi.util.Disposer;
import org.jetbrains.kotlin.com.intellij.psi.PsiErrorElement;
import org.jetbrains.kotlin.com.intellij.psi.util.PsiTreeUtil;
import org.jetbrains.kotlin.psi.*;
class Split {
  static void emit(KtNamedFunction fn, String owner) {
    var r=fn.getTextRange();
    System.out.println(r.getStartOffset()+" "+r.getEndOffset()+" "+owner);
  }
  public static void main(String[] args) throws Exception {
    var disposable=Disposer.newDisposable();
    try {
      var config=new CompilerConfiguration();
      org.jetbrains.kotlin.cli.FrontendConfigurationKeysKt.setExtensionsStorage(config,
          new org.jetbrains.kotlin.compiler.plugin.CompilerPluginRegistrar.ExtensionStorage());
      var env=KotlinCoreEnvironment.createForProduction(disposable,config,EnvironmentConfigFiles.JVM_CONFIG_FILES);
      var file=new KtPsiFactory(env.getProject(),false).createFile("source.kt",Files.readString(Path.of(args[0])));
      if(PsiTreeUtil.findChildOfType(file,PsiErrorElement.class)!=null) return;
      boolean skeleton=false;
      for(var d:file.getDeclarations()){
        if(d instanceof KtNamedFunction f) emit(f,"-");
        else {
          skeleton=true;
          if(d instanceof KtClassOrObject c && c.getName()!=null && c.getName().matches("[A-Za-z_][A-Za-z0-9_]*"))
            for(var m:c.getDeclarations()) if(m instanceof KtNamedFunction f && f.hasBody()) emit(f,c.getName());
        }
      }
      System.out.println(skeleton?"skeleton":"functions");
    } finally {Disposer.dispose(disposable);}
  }
}`
const classpath=String.raw`import os,plan
from pathlib import Path
cache=Path(os.getenv("GRADLE_USER_HOME", Path.home()/".gradle"))/"caches/modules-2/files-2.1"
print(os.pathsep.join(str(sorted(cache.glob(f"*/{a}/{v}/*/{a}-{v}.jar"))[0]) for a,v in plan.JARS.items()))`
type Part={id:number,owner:string,text:string}
export function partition(kt:string,dir:string){
 const code=kt.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
 const file=join(dir,'source.kt'),java=join(dir,'Split.java')
 save(file,code)
 save(java,parser)
 const opts={cwd:import.meta.dir,windowsHide:true,timeout:60000,encoding:'utf8' as const}
 const cp=execFileSync('python',['-B','-X','utf8','-c',classpath],opts).trim()
 const lines=execFileSync('java',['-Dfile.encoding=UTF-8','-cp',cp,java,file],opts).trim().split(/\r?\n/)
 const mode=lines.pop()
 if(!lines.length||!['skeleton','functions'].includes(mode!))return
 const parts:Part[]=[]
 let skeleton='',offset=0
 for(const line of lines){
  const [a,b,owner]=line.split(' '),start=Number(a),end=Number(b)
  if(!owner||!(offset<=start&&start<end&&end<=code.length))return
  skeleton+=code.slice(offset,start)
  const id=parts.length+1
  parts.push({id,owner,text:code.slice(start,end)})
  skeleton+='\n// Function '+id+' translated separately\n'
  offset=end
 }
 skeleton+=code.slice(offset)
 return {parts,skeleton,hasSkeleton:mode==='skeleton'}
}

function body(answer:string,header:string,ids:number[]){
 const code=answer.replace(/\r\n/g,'\n').trim()
 if(!code.startsWith(header+'\n'))return
 const rest=code.slice(header.length).trim()
 if(!rest||/^\s*(?:namespace\b|\/\/ Original:|BLOCKED\b)|```/m.test(rest))return
 const marks=[...rest.matchAll(/^\/\/ Unit (\d+)\s*$/gm)]
 if(marks.length!==ids.length)return
 for(const [i,m] of marks.entries()){
  if(Number(m[1])!==ids[i])return
  const unit=rest.slice(m.index!+m[0].length,marks[i+1]?.index)
  if(!/^\s*(?:pub\s+)?fn\s+/m.test(unit))return
 }
 if(!ids.length&&!/^\s*(?:pub\s+)?(?:struct|enum|const|fn|type|trait|interface)\s+/m.test(rest))return
 return rest
}

export async function splitDraft(model:string,source:string,kt:string,context:string,base:string,request=generate):Promise<string>{
 const dir=join(base,'parts',digest(JSON.stringify([source,kt])).slice(0,16))
 const parsed=partition(kt,dir)
 if(!parsed)return 'BLOCKED No safe Kotlin declaration boundaries'
 const {parts,skeleton,hasSkeleton}=parsed
 const header='// Original: '+source+'\nnamespace candidate'
 const prefix=header+'\n'+context+'\n'
 const prompts:{prompt:string,ids:number[]}[]=[]
 const fits=(s:string)=>Buffer.byteLength(s)<=14500
 if(hasSkeleton){
  const prompt=prefix+'Translate the non-function skeleton only. Do not emit methods for the removed functions or repeat their placeholder comments.\n'+skeleton
  if(!fits(prompt))return 'BLOCKED Oversized non-function declarations'
  prompts.push({prompt,ids:[]})
 }
 const instruction=prefix+'Translate each complete function below, in order. Emit its exact // Unit N line immediately before its Blood function. Owner - means top-level. Use Owner.method for members, self first. Do not emit any owner types or duplicate other declarations.\n'
 let prompt=instruction+(hasSkeleton?'':'Kotlin package and imports:\n'+skeleton+'\n')
 let ids:number[]=[]
 for(const p of parts){
  const addition='\n// Unit '+p.id+'\n// Owner '+p.owner+'\n'+p.text+'\n'
  if(ids.length&&!fits(prompt+addition)){
   prompts.push({prompt,ids})
   prompt=instruction
   ids=[]
  }
  if(!fits(prompt+addition))return 'BLOCKED Oversized complete function '+p.id
  prompt+=addition
  ids.push(p.id)
 }
 prompts.push({prompt,ids})
 const results=[header]
 const system=read(join(import.meta.dir,'handoff.md'))
 for(const [i,item] of prompts.entries()){
  const key=digest(JSON.stringify([model,system,item.prompt]))
  const part=join(dir,key.slice(0,16))
  const path=join(part,'answer.json')
  log('Declaration batch',i+1,'/',prompts.length,source)
  const cached=existsSync(path)?JSON.parse(read(path)):null
  const response=cached?.key===key?cached:await request(part,model,item.prompt)
  const content=body(response.answer,header,item.ids)
  if(!content)return 'BLOCKED Missing or invalid declarations in batch '+(i+1)
  if(!cached)save(path,{...response,key})
  results.push(content)
 }
 return results.join('\n\n')+'\n'
}
