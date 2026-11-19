/**
 * Starts the Next.js dev server on FRONTEND_PORT from the shared root .env.
 *
 * package.json must not hardcode the port: `npm run dev` and start.bat both
 * come through here, so .env stays the only place the frontend port is set.
 *
 * Next 14 on Windows aborts with `EINVAL ... readlink .next/...` when the build
 * cache holds OneDrive reparse points. That crash exits cleanly (code 0), so it
 * is detected from its stderr and recovered by wiping .next and starting once
 * more - no manual cache wipe needed.
 */
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const { loadEnvConfig } = require('@next/env')

const projectRoot = path.resolve(__dirname, '..')
loadEnvConfig(projectRoot)

const port = process.env.FRONTEND_PORT

if (!port) {
  console.error('FRONTEND_PORT is not set. Add it to the .env file at the project root.')
  process.exit(1)
}

const nextBin = require.resolve('next/dist/bin/next')
const distDir = path.join(projectRoot, '.next')

function runDev() {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [nextBin, 'dev', '-p', port], {
      cwd: projectRoot,
      env: process.env,
      // stderr is scanned for the OneDrive crash, but still shown to the user
      stdio: ['inherit', 'inherit', 'pipe'],
    })

    let recentStderr = ''
    child.stderr.on('data', chunk => {
      process.stderr.write(chunk)
      recentStderr = (recentStderr + chunk.toString()).slice(-64 * 1024)
    })

    child.on('exit', (code, signal) => resolve({ code, signal, stderr: recentStderr }))
  })
}

const isOneDriveCacheCrash = stderr => /EINVAL/i.test(stderr) && /readlink/i.test(stderr)

async function main() {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const { code, signal, stderr } = await runDev()

    if (signal) {
      // Ctrl+C and friends: leave the cache alone and stop
      process.kill(process.pid, signal)
      return
    }

    if (attempt === 1 && isOneDriveCacheCrash(stderr)) {
      console.warn('\n[dev] Next hit the OneDrive .next cache error - clearing the cache and restarting once.\n')
      try {
        fs.rmSync(distDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
      } catch (error) {
        console.error('[dev] Could not clear .next:', error.message)
        process.exit(code ?? 1)
      }
      continue
    }

    process.exit(code ?? 0)
  }
}

main()
