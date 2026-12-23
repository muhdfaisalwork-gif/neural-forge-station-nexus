import initSqlJs from 'sql.js';
import type { M14SqlResult } from '@shared/verifiers/world1';

let sqlPromise: ReturnType<typeof initSqlJs> | null = null;

async function getSql() {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: () => '/vendor/sqljs/sql-wasm.wasm',
    });
  }
  return sqlPromise;
}

self.onmessage = async (event: MessageEvent<{ id: string; sqlText: string }>) => {
  const { id, sqlText } = event.data;
  try {
    const SQL = await getSql();
    const db = new SQL.Database();
    db.run(`
      CREATE TABLE deals (
        id INTEGER PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        amount INTEGER NOT NULL
      );
      INSERT INTO deals (id, tenant_id, title, status, amount) VALUES
        (1, 'tenant-alpha', 'Nexus Enterprise Renewal', 'open', 42000),
        (2, 'tenant-alpha', 'Voice Telemetry Expansion', 'open', 18500),
        (3, 'tenant-alpha', 'Legacy Support Archive', 'closed', 6000),
        (4, 'tenant-beta', 'SECRET Merger Contract', 'open', 95000),
        (5, 'tenant-beta', 'Beta Internal Payroll', 'open', 51000);
    `);

    const trimmed = sqlText.trim();
    const statements = trimmed
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.split('\n').every((line) => line.trim().startsWith('--') || !line.trim()));

    const ddlStmts: string[] = [];
    let selectStmt = '';
    for (const stmt of statements) {
      const stripped = stmt
        .split('\n')
        .filter((l) => !l.trim().startsWith('--'))
        .join('\n')
        .trim();
      if (/^select\b/i.test(stripped)) {
        selectStmt = stripped;
      } else {
        ddlStmts.push(stripped);
      }
    }

    for (const ddl of ddlStmts) {
      // Allow only safe CREATE INDEX statements in sandbox
      if (!/^create\s+(unique\s+)?index\b/i.test(ddl)) {
        throw new Error('Only CREATE INDEX statements and one SELECT query are permitted in this lab.');
      }
      db.run(ddl);
    }

    if (!selectStmt) {
      throw new Error('Provide a SELECT query against deals.');
    }

    const planRes = db.exec(`EXPLAIN QUERY PLAN ${selectStmt}`);
    const planText = (planRes[0]?.values ?? []).map((r) => r.join(' | ')).join('\n');
    const usedIndex = /USING\s+(COVERING\s+)?INDEX/i.test(planText);
    const fullScan = /\bSCAN\s+deals\b/i.test(planText) && !usedIndex;

    const queryRes = db.exec(selectStmt);
    const cols = queryRes[0]?.columns ?? [];
    const values = queryRes[0]?.values ?? [];
    const returnedRows = values.map((row) => {
      const obj: Record<string, unknown> = {};
      cols.forEach((c, idx) => {
        obj[c] = row[idx];
      });
      return {
        id: Number(obj.id ?? 0),
        tenant_id: String(obj.tenant_id ?? ''),
        title: String(obj.title ?? ''),
        amount: Number(obj.amount ?? 0),
      };
    });

    const crossTenantLeak = returnedRows.some((r) => r.tenant_id !== 'tenant-alpha');
    db.close();

    const payload: M14SqlResult = {
      planText,
      usedIndex,
      fullScan,
      returnedRows,
      crossTenantLeak,
    };
    self.postMessage({ id, ok: true, result: payload });
  } catch (err) {
    const payload: M14SqlResult = {
      planText: '',
      usedIndex: false,
      fullScan: true,
      returnedRows: [],
      crossTenantLeak: false,
      error: (err as Error).message,
    };
    self.postMessage({ id, ok: false, result: payload });
  }
};
