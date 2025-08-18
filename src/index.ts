import { startServer } from './app.js'

startServer().catch((error) => {
  console.error('Failed to start application:', error)
  process.exit(1)
})

