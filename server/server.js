const app = require('./app');
const { env, isSupabaseConfigured } = require('./config/env');

const server = app.listen(env.port, () => {
  console.log(`LUXORA server running at http://localhost:${env.port}`);
  if (!isSupabaseConfigured()) {
    console.log(
      'Notice: Supabase keys are not configured in .env yet (copy .env.example to .env when ready).'
    );
  }
});

let shuttingDown = false;

function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Closing LUXORA HTTP server gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error('Forced shutdown after timeout waiting for open connections.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  server.close((err) => {
    clearTimeout(forceTimer);
    if (err) {
      console.error('Error during HTTP server shutdown:', err);
      process.exit(1);
    }
    console.log('LUXORA HTTP server closed cleanly.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

module.exports = server;
