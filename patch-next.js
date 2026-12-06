const fs = require('fs')
const path = require('path').resolve(__dirname, 'node_modules/next/dist/export/worker.js')
let content = fs.readFileSync(path, 'utf8')

const target = "    const exportPageSpan = (0, _trace.trace)('export-page-worker', input.parentSpanId);"
const replacement = `    // ZIZASTAY_PATCH: skip /_global-error prerender (Next.js 16 Turbopack bug)
    if (input && input.exportPath && input.exportPath.path === '/_global-error') {
      return { duration: 0 };
    }
    const exportPageSpan = (0, _trace.trace)('export-page-worker', input.parentSpanId);`

if (content.includes('ZIZASTAY_PATCH')) {
  console.log('Already patched')
} else if (content.includes(target)) {
  content = content.replace(target, replacement)
  fs.writeFileSync(path, content)
  console.log('Patched successfully')
} else {
  console.log('Target not found, content around exportPageSpan:')
  const idx = content.indexOf('exportPageSpan')
  console.log(JSON.stringify(content.substring(idx - 10, idx + 80)))
}
