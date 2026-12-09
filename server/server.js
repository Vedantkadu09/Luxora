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

module.exports = server;
