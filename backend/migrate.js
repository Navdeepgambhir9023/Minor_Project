require('dotenv').config();
const { query } = require('./src/config/db');
const fs = require('fs');
const path = require('path');

async function migrate() {
  console.log('🔄 Running schema migration on Neon DB...');
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf-8');

  try {
    await query(sql);
    console.log('✅ Schema applied successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  }
}

migrate();
