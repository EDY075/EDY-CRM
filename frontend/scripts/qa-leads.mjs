import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
const server = await preview({preview:{host:'127.0.0.1',port:4361,strictPort:true}})
const browser = await chromium.launch({channel:'chrome'})
try {
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const company={id:'1',nome:'Café Amarelo',cidade:'São Paulo',bairro:'Saúde',uf:'SP',nicho:'Padaria',etapa:'novo',atualizado_em:'2026-12-01',possiveis_duplicatas:[]}
  await page.route('**/api/**', r=>{
    const path=new URL(r.request().url()).pathname
    const json=path.endsWith('/sessao')?{workspaces:[],ator:{id:'teste',modo:'local'}}:
      path.endsWith('/empresas')?[company,{...company,id:'2',nome:'Azul',bairro:'Centro'}]:
      path.endsWith('/lotes')?[]:{items:[],osm_habilitado:true}
    return r.fulfill({json})
  })
  await page.goto('http://127.0.0.1:4361/rota-inexistente')
  const main=page.locator('#ed-main')
  await main.getByText('Erro 404').waitFor()
  await main.getByText('Voltar às empresas').click()
  await page.waitForURL('**/leads')
  const field=page.getByLabel('Buscar empresas',{exact:true})
  await field.waitFor()
  await page.keyboard.press('Control+k')
  assert(await field.evaluate(el=>el===document.activeElement))
  await field.fill('saude cafe')
  await main.getByText(company.nome,{exact:true}).waitFor()
  assert.equal(await main.locator('tbody tr').count(),1)
  await field.fill('inexistente')
  await main.getByText('Nenhum registro com esses filtros').waitFor()
  const clear=main.getByRole('button',{name:'Limpar filtros'})
  for(const width of [320,360,390,430,599,601,639,641,768,820,844,899,901,1024,1065,1199,1201,1280,1366,1440,1536,1920,2560,3840]){
    await page.setViewportSize({width,height:width===844?390:800})
    for(const scale of [100,200]){
      await page.evaluate(v=>document.documentElement.style.fontSize=v+'%',scale)
      assert(await clear.evaluate(b=>b.getBoundingClientRect().right<=innerWidth+1 && b.scrollWidth<=b.clientWidth+1),[width,scale].join('/'))
    }
  }
  await clear.click()
  assert.equal(await field.inputValue(),'')
  assert.equal(await main.locator('tbody tr').count(),2)
  assert.deepEqual(errors,[])
  console.log('OK • 404, busca, atalho, retorno de resultados e 48 verificações de layout')
} finally {
  await browser.close()
  server.httpServer.close()
}
