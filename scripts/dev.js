/**
 * Starts the Next.js dev server on FRONTEND_PORT from the shared root .env.
 *
 * package.json must not hardcode the port: `npm run dev` and start.bat both
 * come through here, so .env stays the only place the frontend port is set.
 *
 * Robustness features:
 * - Kills any existing process on the port before starting
 * - Clears .next cache on startup (prevents stale module errors)
 * - Retries up to 3 times on cache corruption crashes
 * - Handles OneDrive reparse points, MODULE_NOT_FOUND, webpack-runtime errors
 */
const fs = require('fs')
const path = require('path')
const { spawn, execSync } = require('child_process')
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

// Kill any process already listening on the dev port
function killPort(p) {
  try {
    if (process.platform === 'win32') {
      const out = execSync(`netstat -ano | findstr :${p}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      const pids = [...out.matchAll(/LISTENING\s+(\d+)/g)].map(m => m[1])
      for (const pid of pids) {
        try { execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' }) } catch {}
      }
    } else {
      try { execSync(`lsof -ti:${p} | xargs kill -9`, { stdio: 'ignore' }) } catch {}
    }
  } catch {}
}

// Clear .next cache directory
function clearCache() {
  try {
    if (fs.existsSync(distDir)) {
      fs.rmSync(distDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
      console.log('[dev] Cleared .next cache')
    }
  } catch (error) {
    console.warn('[dev] Could not clear .next:', error.message)
  }
}

// Detect cache corruption crashes that warrant a retry with cleared cache
function isCacheCorruptionCrash(stderr) {
  const patterns = [
    /EINVAL/i.test(stderr) && /readlink/i.test(stderr),                    // OneDrive reparse points
    /Cannot find module.*webpack-runtime/i.test(stderr),                    // Missing webpack runtime
    /Cannot find module.*chunks\/vendor-chunks/i.test(stderr),             // Missing vendor chunks
    /Cannot find module.*\/\d+\.js/i.test(stderr),                         // Missing chunk files
    /MODULE_NOT_FOUND/i.test(stderr),                                     // Generic module not found
    /e\[o\] is not a function/i.test(stderr),                              // Corrupted webpack runtime
    /Cannot find module '\.\/682\.js'/i.test(stderr),                     // Specific chunk missing
  ]
  return patterns.some(p => p)
}

function runDev() {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [nextBin, 'dev', '-p', port], {
      cwd: projectRoot,
      env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=4096' },
      stdio: ['inherit', 'inherit', 'pipe'],
    })

    let recentStderr = ''
    child.stderr.on('data', chunk => {
      process.stderr.write(chunk)
      recentStderr = (recentStderr + chunk.toString()).slice(-128 * 1024)
    })

    child.on('exit', (code, signal) => resolve({ code, signal, stderr: recentStderr }))
  })
}

async function main() {
  // Clear cache on startup to prevent stale module errors
  clearCache()

  // Kill any existing process on the port
  killPort(port)

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    console.log(`[dev] Starting Next.js dev server (attempt ${attempt}/3)...`)
    const { code, signal, stderr } = await runDev()

    if (signal) {
      // Ctrl+C and friends: leave the cache alone and stop
      process.kill(process.pid, signal)
      return
    }

    // Exit cleanly if successful
    if (code === 0) {
      process.exit(0)
    }

    // Retry with cache clear on cache corruption crashes
    if (attempt < 3 && isCacheCorruptionCrash(stderr)) {
      console.warn(`\n[dev] Detected cache corruption - clearing .next and retrying (${3 - attempt} retries left)...\n`)
      clearCache()
      killPort(port)
      // Small delay to let port release
      await new Promise(r => setTimeout(r, 500))
      continue
    }

    // Non-recoverable error or max retries reached
    process.exit(code ?? 1)
  }
}

main()
