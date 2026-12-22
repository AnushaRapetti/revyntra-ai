'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DB_PATH = process.env.REVYNTRA_DB || path.join(__dirname, '..', 'data', 'db.json');
let db = { users: [], workspaces: [], leaks: [], connectors: [], outbox: [], activity: [] };
function load() {
  try { db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); } catch { save(); }
  for (const k of ['users','workspaces','leaks','connectors','outbox','activity']) db[k] ||= [];
  return db;
}
function save() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const tmp = DB_PATH + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}
const id = p => p + '_' + crypto.randomBytes(9).toString('hex');
const now = () => new Date().toISOString();
function log(workspaceId, text) { db.activity.unshift({ id: id('act'), workspaceId, text, at: now() }); db.activity = db.activity.slice(0, 500); }
module.exports = { load, save, id, now, log, get db() { return db; } };
