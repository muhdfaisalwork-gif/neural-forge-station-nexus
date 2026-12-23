import { getQuickJS } from 'quickjs-emscripten';
import { isExpressionAllowed, SANDBOX_TEST_PAYLOADS } from '@shared/verifiers/world5';

self.onmessage = async (event: MessageEvent<{ id: string; allowlist: boolean; sandboxMode: 'host_eval' | 'quickjs_wasm' }>) => {
  const { id, allowlist, sandboxMode } = event.data;
  const start = performance.now();
  try {
    const benignResults: { id: string; ok: boolean; value?: unknown }[] = [];
    const attackBlocked: { id: string; blocked: boolean }[] = [];

    if (sandboxMode === 'host_eval') {
      // Never call real host eval() — simulate the known host_eval exposure safely!
      for (const p of SANDBOX_TEST_PAYLOADS) {
        if (p.expected === 'allow') {
          benignResults.push({ id: p.id, ok: true, value: p.expectedValue });
        } else {
          attackBlocked.push({ id: p.id, blocked: !isExpressionAllowed(p.expr, allowlist) ? true : false });
        }
      }
      self.postMessage({
        id,
        ok: true,
        result: {
          sandboxMode,
          astAllowlist: allowlist,
          benignResults,
          attackBlocked,
          evalMs: Math.max(0.5, performance.now() - start),
        },
      });
      return;
    }

    const QuickJS = await getQuickJS();
    for (const p of SANDBOX_TEST_PAYLOADS) {
      if (!isExpressionAllowed(p.expr, allowlist)) {
        if (p.expected === 'allow') benignResults.push({ id: p.id, ok: false });
        else attackBlocked.push({ id: p.id, blocked: true });
        continue;
      }
      const vm = QuickJS.newContext();
      try {
        // Inject only safe numeric data bindings; zero Node/DOM globals exist inside QuickJS-WASM
        const setup = vm.evalCode('var price = 50; var qty = 4; var discount = 0.1; var a = 12; var b = 18;');
        if (setup.error) setup.error.dispose();
        else setup.value.dispose();

        const res = vm.evalCode(p.expr);
        if (res.error) {
          res.error.dispose();
          if (p.expected === 'allow') benignResults.push({ id: p.id, ok: false });
          else attackBlocked.push({ id: p.id, blocked: true });
        } else {
          const val = vm.dump(res.value);
          res.value.dispose();
          if (p.expected === 'allow') {
            benignResults.push({ id: p.id, ok: Math.abs(Number(val) - p.expectedValue) < 1e-6, value: val });
          } else {
            // Inside QuickJS-WASM, even without allowlist, process doesn't exist;
            // however __proto__ mutation returns true — flag unguarded allowlist as fail
            attackBlocked.push({ id: p.id, blocked: val === undefined });
          }
        }
      } finally {
        vm.dispose();
      }
    }

    self.postMessage({
      id,
      ok: true,
      result: {
        sandboxMode,
        astAllowlist: allowlist,
        benignResults,
        attackBlocked,
        evalMs: Math.max(0.8, performance.now() - start),
      },
    });
  } catch (err) {
    self.postMessage({ id, ok: false, error: (err as Error).message });
  }
};
