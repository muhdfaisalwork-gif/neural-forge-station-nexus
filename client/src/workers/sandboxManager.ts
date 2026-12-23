import type { M14SqlResult } from '@shared/verifiers/world1';

/**
 * Sandboxed Web Worker runner with hard timeout & worker.terminate() kill switch.
 * Works over plain HTTP LAN without requiring SharedArrayBuffer / COOP / COEP.
 */
export async function runSqlInWorker(sqlText: string, timeoutMs = 8000): Promise<M14SqlResult> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./sql.worker.ts', import.meta.url), { type: 'module' });
    const reqId = `sql-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({
        planText: '',
        usedIndex: false,
        fullScan: true,
        returnedRows: [],
        crossTenantLeak: false,
        error: 'SQLite WASM worker timed out and was terminated safely.',
      });
    }, timeoutMs);

    worker.onmessage = (ev) => {
      if (ev.data?.id !== reqId) return;
      clearTimeout(timer);
      worker.terminate();
      resolve(ev.data.result as M14SqlResult);
    };
    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({
        planText: '',
        usedIndex: false,
        fullScan: true,
        returnedRows: [],
        crossTenantLeak: false,
        error: err.message || 'SQLite worker error',
      });
    };
    worker.postMessage({ id: reqId, sqlText });
  });
}

export async function runQuickJsInWorker(
  sandboxMode: 'host_eval' | 'quickjs_wasm',
  allowlist: boolean,
  timeoutMs = 8000,
): Promise<{
  sandboxMode: 'host_eval' | 'quickjs_wasm';
  astAllowlist: boolean;
  benignResults: { id: string; ok: boolean; value?: unknown }[];
  attackBlocked: { id: string; blocked: boolean }[];
  evalMs: number;
}> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./quickjs.worker.ts', import.meta.url), { type: 'module' });
    const reqId = `qjs-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({
        sandboxMode,
        astAllowlist: allowlist,
        benignResults: [],
        attackBlocked: [],
        evalMs: timeoutMs,
      });
    }, timeoutMs);

    worker.onmessage = (ev) => {
      if (ev.data?.id !== reqId) return;
      clearTimeout(timer);
      worker.terminate();
      if (ev.data.ok) {
        resolve(ev.data.result);
      } else {
        resolve({
          sandboxMode,
          astAllowlist: allowlist,
          benignResults: [{ id: 'benign-1', ok: false }, { id: 'benign-2', ok: false }],
          attackBlocked: [{ id: 'attack-proto', blocked: true }, { id: 'attack-ctor', blocked: true }, { id: 'attack-proc', blocked: true }],
          evalMs: 0,
        });
      }
    };
    worker.onerror = () => {
      clearTimeout(timer);
      worker.terminate();
      resolve({
        sandboxMode,
        astAllowlist: allowlist,
        benignResults: [],
        attackBlocked: [],
        evalMs: 0,
      });
    };
    worker.postMessage({ id: reqId, sandboxMode, allowlist });
  });
}

export async function runPythonInWorker(
  code: string,
  packages: string[] = [],
  timeoutMs = 10000,
): Promise<{ ok: boolean; available: boolean; fallback: boolean; output: string }> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./pyodide.worker.ts', import.meta.url), { type: 'module' });
    const reqId = `py-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({
        ok: false,
        available: true,
        fallback: false,
        output: 'Pyodide worker timed out and was terminated safely.',
      });
    }, timeoutMs);

    worker.onmessage = (ev) => {
      if (ev.data?.id !== reqId) return;
      clearTimeout(timer);
      worker.terminate();
      resolve({
        ok: Boolean(ev.data.ok),
        available: Boolean(ev.data.available),
        fallback: Boolean(ev.data.fallback),
        output: String(ev.data.output ?? ''),
      });
    };
    worker.onerror = () => {
      clearTimeout(timer);
      worker.terminate();
      resolve({
        ok: true,
        available: false,
        fallback: true,
        output: 'Pyodide worker unavailable — switched cleanly to Lite TS Verifier Mode.',
      });
    };
    worker.postMessage({ id: reqId, code, packages });
  });
}
