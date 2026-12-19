// Deterministic browser test against the production bundle built with the
// existing explicit test gateway. No real credentials or external network.
import { chromium, expect } from '@playwright/test'

const live = process.argv.includes('--staging')
const env = process.env
const origin = live ? env.STAGING_ORIGIN : 'https://quil.test'
if (live && (!/^https:\/\/[a-z0-9.-]+$/.test(origin) || !env.SMOKE_EMAIL || !env.SMOKE_PASSWORD ||
    !env.SMOKE_MODEL || !env.SMOKE_PROVIDER_KEY || !env.DEPLOYMENT_ID || !env.EXPECTED_SHA ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.STAGING_SUPABASE))) throw Error('Missing staging prerequisites')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.setDefaultTimeout(6000)
const id = name => page.getByTestId(name)
const click = name => page.getByRole('button', { name, exact: true }).click()
const pages = [{ name: 'Home', purpose: 'Welcome' }, { name: 'Work', purpose: 'Show work' }]
const brief = 'A calm portfolio for clients to contact me. Show work on Home and Work.'
const values = { siteType: 'portfolio', purpose: 'Show work', audience: ['clients'], primaryAction: 'contact', pages, tone: ['calm'] }
const calls = []
let fail = true
let errors = 0
let interrupted = false
let blockAppend = live
let probe = live
let created = ''
let phase = 'startup'
const probeUrl = 'https://api.anthropic.com/v1/messages'
const app = path => origin + path
page.on('pageerror', () => errors++)

async function network(route) {
  const url = new URL(route.request().url())
  if (live && (url.origin === origin || url.origin === env.STAGING_SUPABASE)) {
    if (blockAppend && url.pathname.endsWith('/rpc/append_project_ops')) {
      interrupted = true
      return route.abort()
    }
    return route.continue()
  }
  if (!live && url.origin === 'https://quil.test') {
    const asset = url.pathname.startsWith('/assets/')
    const path = asset ? url.pathname : '/index.html'
    return route.fulfill({ path: 'dist' + path })
  }
  if (url.href !== probeUrl) return route.abort()
  if (probe) {
    if (route.request().method() === 'OPTIONS') return route.continue()
    probe = false
    return route.continue()
  }
  const request = route.request().postDataJSON()
  const message = request.messages[0].content
  calls.push(message)
  if (fail) return route.fulfill({ status: 401, json: { error: { message: 'Rejected' } } })
  const result = message.includes('Suggest the pages') ? { pages }
    : message.includes('Design the page blueprint') ? {
      name: 'Home', purpose: 'Welcome clients', sections: [{ key: 'hero', purpose: 'Contact me',
        elements: [{ key: 'action', kind: 'button', purpose: 'Contact', required: true }] }],
    } : message.includes('Propose up to') ? { candidates: [{
      componentDefId: 'button', props: { bgColor: '#22222A', textColor: '#F5F3EC', radius: 8 },
      explanation: 'A high contrast contact button', uses: [], deviatesFrom: [],
    }] } : {
      updates: Object.entries(values).map(([slot, value]) => ({ slot, value, basis: 'stated', evidence: brief, confidence: 1 })),
      next: { kind: 'ask', slots: ['businessName'], question: 'Business name?', why: 'Optional title.' },
    }
  await route.fulfill({ json: { content: [{ type: 'text', text: JSON.stringify(result) }] } })
}
await page.route('**/*', network)

async function login(register = false, pageForLogin = page) {
  if (register) await click('Need an account? Sign up')
  await pageForLogin.locator('input[name=email]').fill(live ? env.SMOKE_EMAIL : 'test@example.org')
  await pageForLogin.locator('input[name=password]').fill(live ? env.SMOKE_PASSWORD : 'fictional-fixture-password')
  await pageForLogin.locator('form button[type=submit]').click()
}

async function configure(task, client = page) {
  const id = name => client.getByTestId(name)
  await id('connect-model-settings').first().click()
  if (probe) {
    phase = 'bounded provider probe'
    await id('settings-provider').selectOption('anthropic')
    await id('settings-model').fill(env.SMOKE_MODEL)
    await id('settings-key').fill(env.SMOKE_PROVIDER_KEY)
    await id('settings-test').click()
    await expect(id('settings-test-result')).toContainText('Connection OK', { timeout: 45000 })
    await id('settings-clear').click()
  }
  await id('settings-model').fill('fixture')
  await id('settings-key').fill('fixture-only-token')
  await id('settings-save').click()
  await client.getByRole('button', { name: 'Continue to ' + task }).click()
}
try {
  if (live) {
    phase = 'deployment identity and proxy'
    const response = await page.goto(app('/auth'))
    if (!response.ok()) throw Error()
    const stamp = await page.locator('meta[name=quil-release]').getAttribute('content')
    if (stamp !== [env.EXPECTED_SHA, env.DEPLOYMENT_ID, 'supabase'].join('/')) throw Error()
    if ((await page.request.get(app('/api/llm'), { maxRedirects: 0 })).status() !== 405 ||
        (await page.request.post(app('/api/llm'), { maxRedirects: 0 })).status() !== 401) throw Error()
  } else {
    await page.goto(app('/settings'))
    await login(true)
    await click('Sign out')
    await page.waitForURL('**/auth')
  }
  phase = 'protected route'
  await page.goto(app('/new'))
  await login()
  await expect(page).toHaveURL(app('/new'))
  expect(calls.length).toBe(0)
  await configure('intake')
  phase = 'intake and retry'
  await click('Start designing')
  await id('intake-start-input').fill(brief)
  await click('Continue')
  await id('intake-provider-error').waitFor()
  fail = false
  await id('intake-retry').click()
  await id('intake-skip').click()
  await click('Edit Work')
  await page.getByPlaceholder('Page name').fill('Projects')
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    await expect(page.getByRole('button', { name: 'Save edit' })).toBeInViewport({ ratio: 0.99 })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('Move up Work')
  await click('Save edit')
  if (!live) await page.evaluate(() => {
    const encrypt = crypto.subtle.encrypt.bind(crypto.subtle)
    const gate = new Promise(resolve => { window.releaseDraft = resolve })
    crypto.subtle.encrypt = async (...args) => { await gate; return encrypt(...args) }
  })
  await click('Back')
  await id('intake-approve').click()
  await expect(id('intake-stack')).toContainText('Projects')
  expect(calls.filter(c => c.includes('Suggest the pages'))).toHaveLength(1)
  expect(calls.at(-1)).toContain('clients')
  if (!live) {
    await expect(id('draft-status')).toHaveText('Saving draft…')
    expect(await page.evaluate(() => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      window.releaseDraft()
      return event.defaultPrevented
    })).toBe(true)
  }
  await expect(id('draft-status')).toHaveText('Draft saved in this tab')
  if (!live) expect(await page.evaluate(() =>
    window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(true)
  await page.reload()
  if (!live) await login()
  await configure('intake')
  await expect(id('intake-stack')).toContainText('Projects')
  await id('intake-approve').click()
  const project = await id('intake-navigated').getAttribute('data-project-id')
  created = project
  phase = 'blueprint and scoped decision'
  await page.waitForURL(app('/p/' + project))
  if (live) await expect(id('cloud-status')).toContainText('Cloud synced', { timeout: 30000 })
  await id('mode-blueprint').click()
  await id('spec-generate').click()
  await id('spec-approve').click()
  await page.getByTestId(/^generate-target-el-/).first().click()
  await id('generate-run').click()
  await click('Approve')
  await id('nav-rules').click()
  await expect(id('rules-surface')).toContainText(/bgColor|Background/i)
  await id('mode-blueprint').click()
  await page.getByTestId(/^spec-screen-/).last().click()
  await page.getByTestId(/^spec-screen-/).first().click()
  await expect(id('save-state')).toContainText('Saved')
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    await expect(id('left-overlay')).toHaveCount(0)
    await expect(id('workspace-header').getByRole('link', { name: 'Settings' })).toBeInViewport({ ratio: 0.99 })
    await expect(id('cloud-status')).toBeInViewport({ ratio: 0.99 })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  if (live) {
    phase = 'interrupted save'
    await expect(id('cloud-status')).toContainText('failed', { timeout: 30000 })
    if (!interrupted) throw Error()
    blockAppend = false
    await click('Retry sync')
    await expect(id('cloud-status')).toContainText('Cloud synced', { timeout: 30000 })
  }
  await page.reload()
  if (!live) await login()
  await configure('project')
  await expect(page).toHaveURL(app('/p/' + project))
  await id('nav-rules').click()
  await expect(id('rules-surface')).toContainText(/bgColor|Background/i)
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain('fixture-only-token')
  expect(errors).toBe(0)
  if (live) {
    phase = 'independent client recovery'
    const other = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await other.route('**/*', network)
    await other.goto(app('/p/' + project))
    await login(false, other)
    await configure('project', other)
    await other.getByTestId('nav-rules').click()
    await expect(other.getByTestId('rules-surface')).toContainText(/bgColor|Background/i)
    await expect(other.getByTestId('cloud-status')).toContainText('Cloud synced')
    await other.close()
    phase = 'disposable project cleanup'
    if (!/^proj-[a-z0-9-]+$/.test(created)) throw Error()
    await page.goto(app('/projects'))
    await id('project-menu-' + created).click()
    await id('project-delete-' + created).click()
    await id('confirm-delete').click()
    await expect(id('project-row-' + created)).toHaveCount(0)
    await page.reload()
    await expect(id('projects-empty')).toBeVisible()
  }
  console.log(live ? 'PASS staging authentication, provider probe, interrupted save and remote recovery'
    : 'PASS deterministic browser journey with scripted provider and test identity')
} catch (error) {
  console.error('Journey failed during', phase)
  if (!live) console.error(error.message.slice(0, 550), (await page.locator('body').innerText()).slice(0, 900))
  process.exitCode = 1
} finally { await browser.close() }

if (!live && !process.exitCode) await import('./launch-logic.mjs')
