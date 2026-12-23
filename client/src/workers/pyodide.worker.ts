/**
 * Optional local Pyodide Web Worker (MPL-2.0 vendor bundle downloaded via scripts/fetch-pyodide.mjs).
 * Never fetches from external CDNs at runtime.
 * Works over plain HTTP LAN without requiring SharedArrayBuffer (hard termination via worker.terminate()).
 */
interface PyodideLike {
  loadPackage: (pkgs: string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
}

let pyodideInstance: PyodideLike | null = null;
let loadAttempted = false;

async function tryLoadLocalPyodide(): Promise<PyodideLike | null> {
  if (pyodideInstance) return pyodideInstance;
  if (loadAttempted) return null;
  loadAttempted = true;
  try {
    const check = await fetch('/vendor/pyodide/pyodide.mjs', { method: 'HEAD' });
    if (!check.ok) return null;
    const pyodideUrl = '/vendor/pyodide/pyodide.mjs';
    const mod = (await import(/* @vite-ignore */ pyodideUrl)) as {
      loadPyodide: (opts: { indexURL: string }) => Promise<PyodideLike>;
    };
    pyodideInstance = await mod.loadPyodide({ indexURL: '/vendor/pyodide/' });
    return pyodideInstance;
  } catch {
    return null;
  }
}

self.onmessage = async (event: MessageEvent<{ id: string; code: string; packages?: string[] }>) => {
  const { id, code, packages } = event.data;
  try {
    const py = await tryLoadLocalPyodide();
    if (!py) {
      self.postMessage({
        id,
        ok: true,
        available: false,
        fallback: true,
        output: 'Local Pyodide bundle not installed — using Lite TS Verifier Mode.',
      });
      return;
    }
    if (packages && packages.length > 0) {
      await py.loadPackage(packages);
    }
    const result = await py.runPythonAsync(code);
    self.postMessage({
      id,
      ok: true,
      available: true,
      fallback: false,
      output: String(result ?? ''),
    });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      available: true,
      fallback: false,
      output: (err as Error).message,
    });
  }
};
