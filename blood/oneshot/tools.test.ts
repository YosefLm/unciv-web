// Original: tests/build.gradle.kts
import {expect,test} from 'bun:test'
import {existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import install from './tools'

function mockPi() {
    const tools = new Map<string,any>()
    install({registerTool(tool:any) { tools.set(tool.name, tool) }})
    async function call(name:string, args:object):Promise<string> {
        return (await tools.get(name).execute('fixture',args)).content[0].text
    }
    return {tools,call}
}

test('Pi repair tools scope inputs and enforce a shared budget across real Blood checks', async () => {
    const base = resolve(import.meta.dir,'../../web/build/oneshot')
    mkdirSync(base,{recursive:true})
    const dir = mkdtempSync(join(base,'tools-test-'))
    const cwd = process.cwd()
    const previous = process.env.BLOOD_TOOL
    try {
        process.env.BLOOD_TOOL = join(import.meta.dir,'toolcheck.ts')
        process.chdir(dir)
        writeFileSync('source.kt','fun value() = 17')
        writeFileSync('interfaces.txt','pub fn value() -> i32')
        writeFileSync('task.json',JSON.stringify({source:'Sample.kt',test:'assert value() == 17'}))
        writeFileSync('tests.txt','assert value() == 17' + ' '.repeat(4500) + 'end-marker')
        writeFileSync('readable.json',JSON.stringify({'Examples.kt':join(dir,'source.kt')}))
        const {tools,call} = mockPi()
        expect(await call('read_input',{part:'files'})).toContain('Examples.kt')
        expect(await call('read_input',{part:'file',name:'Examples.kt'})).toContain('fun value')
        expect(await call('read_input',{part:'file',name:'../task.json'})).toBe('File not assigned')
        expect(await call('read_input',{part:'docs',name:'../skills/SKILL.md'})).toBe('Unknown document')
        expect(await call('read_input',{part:'docs',prefix:'pkg/ui/',query:'window'})).toContain('pkg/ui/')
        expect(await call('read_input',{part:'docs',name:'std/os/net.blood',query:'fn'})).toContain('std/os/net.blood:')
        const limited:string[]=[]
        install({registerTool(t:any){limited.push(t.name)}},true)
        expect(limited).toEqual(['read_input'])
        expect(await call('read_input',{part:'tests'})).toContain('assert value() == 17')
        expect(await call('read_input',{part:'tests',page:1})).toContain('end-marker')
        expect([...tools.keys()].sort()).toEqual(['blood_check','blood_test','read_input'])
        for (const tool of tools.values()) expect(tool.parameters.additionalProperties).toBe(false)
        expect(tools.get('read_input').parameters.properties.part.enum).toEqual(['source','interfaces','tests','files','file','docs'])
        expect(await call('read_input',{part:'source',path:'task.json'})).toBe('fun value() = 17')
        expect(await call('read_input',{part:'interfaces'})).toBe('pub fn value() -> i32')
        expect(await call('read_input',{part:'./task.json'})).not.toContain('assert')
        expect(await mockPi().call('blood_check',{code:'x'.repeat(40001)})).toContain('Limit reached')
        expect(existsSync('attempt-1')).toBe(false)
        const code = 'pub fn value() -> i32 { 17 }'
        expect(await call('blood_check',{code:code.replace('17','false')})).toContain('check-failed')
        expect(await call('blood_test',{code:code.replace('17','18')})).toContain('test-failed')
        expect(await call('blood_test',{code})).toContain('contract-pass')
        expect(await call('blood_check',{code})).toContain('Limit reached')
        expect(existsSync('attempt-4')).toBe(false)
    } finally {
        process.chdir(cwd)
        if (previous === undefined) delete process.env.BLOOD_TOOL
        else process.env.BLOOD_TOOL = previous
        rmSync(dir,{recursive:true,force:true})
    }
}, 320000)
