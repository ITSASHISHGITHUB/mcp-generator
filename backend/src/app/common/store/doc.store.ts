import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname } from 'path';

/** Tiny SQLite document store (collections of JSON docs) - the default persistence. */
export class DocStore {
  private db: Database.Database;
  constructor(file = process.env.SQLITE_PATH || (process.env.DATA_DIR || './data') + '/generator.db') {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new Database(file);
    this.db.pragma('journal_mode = WAL');
    this.db.exec('CREATE TABLE IF NOT EXISTS docs(col TEXT, id TEXT, ts INTEGER, json TEXT, PRIMARY KEY(col,id))');
  }
  get<T>(col: string, id: string): T | undefined {
    const r: any = this.db.prepare('SELECT json FROM docs WHERE col=? AND id=?').get(col, id);
    return r ? JSON.parse(r.json) : undefined;
  }
  put(col: string, id: string, doc: unknown, keep = 50) {
    this.db.prepare('INSERT INTO docs VALUES(?,?,?,?) ON CONFLICT(col,id) DO UPDATE SET json=excluded.json, ts=excluded.ts').run(col, id, Date.now(), JSON.stringify(doc));
    this.db.prepare('DELETE FROM docs WHERE col=? AND id NOT IN (SELECT id FROM docs WHERE col=? ORDER BY ts DESC LIMIT ?)').run(col, col, keep);
  }
}
