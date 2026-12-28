const app = require('./api/index');
const { getDb, DB_PATH } = require('./lib/db');

const PORT = Number(process.env.PORT || 3000);

(async () => {
  await getDb();
  app.listen(PORT, () => {
    console.log(`\n  MOCHIZZA Artisan Kitchen is live!`);
    console.log(`  Local URL:  http://localhost:${PORT}`);
    console.log(`  Admin URL:  http://localhost:${PORT}/admin`);
    console.log(`  SQLite DB:  ${DB_PATH}\n`);
  });
})();
