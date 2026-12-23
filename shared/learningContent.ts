import type { MissionId } from './types.js';

export interface MissionLearningGuide {
  difficulty: 'Beginner' | 'Intermediate' | 'Boss';
  estimatedMinutes: string;
  analogy: string;
  conceptSteps: [string, string, string];
  controlGuide: string;
  takeaway: string;
  glossaryTerms: string[];
}

export const LEARNING_CONTENT: Record<MissionId, MissionLearningGuide> = {
  '1.1': {
    difficulty: 'Beginner',
    estimatedMinutes: '3 min',
    analogy: 'Think of memory tiers like cooking: keep the knife you use every second on the cutting board (SRAM), spices on the counter (RAM), extra pasta in the pantry (NVMe), and spare appliances in the garage (Object Store).',
    conceptSteps: [
      'Frequently accessed data (active KV attention tiles) needs the fastest memory tier.',
      'Large data read every batch (model weights) fits best in RAM/VRAM without overflowing tiny SRAM.',
      'Rarely read logs and backups belong on slow cheap storage so they never kick hot data out.',
    ],
    controlGuide: 'Tap one memory tier for each of the 4 workloads. Watch Latency drop into teal and Cache Hit Ratio climb toward 99%.',
    takeaway: 'In production AI inference, memory movement — not raw math — is usually the #1 speed bottleneck. Keeping hot tensors close to compute slashes latency and GPU costs.',
    glossaryTerms: ['sram', 'ram-vram', 'nvme', 'kv-cache'],
  },
  '1.2': {
    difficulty: 'Beginner',
    estimatedMinutes: '4 min',
    analogy: 'Training a model is like rolling a marble down a curved valley in the fog. Step size is how hard you push it; momentum keeps it gliding smoothly to the bottom.',
    conceptSteps: [
      'Each step measures the slope (gradient) and moves downhill to reduce error (loss).',
      'Too high a Learning Rate (η) bounces wildly up the walls or explodes completely.',
      'Gentle Momentum (β) plus a touch of L2 Damping glides cleanly beneath the dashed teal target line.',
    ],
    controlGuide: 'Lower Learning Rate (η) first if the curve shoots upward, then trim Momentum (β) until the loss curve drops smoothly below 0.05.',
    takeaway: 'Every neural network — from fraud classifiers to frontier LLMs — relies on stable gradient descent tuning (AdamW, cosine LR decay, weight decay) to converge reliably.',
    glossaryTerms: ['gradient-descent', 'learning-rate', 'momentum', 'l2-damping'],
  },
  '1.3': {
    difficulty: 'Beginner',
    estimatedMinutes: '4 min',
    analogy: 'Picture a cafe: one receptionist can juggle 100 waiting phone orders quickly (async event loop), but if that same person starts baking a cake from scratch (CPU work), the whole phone line freezes.',
    conceptSteps: [
      'Waiting on databases or LLM API streams (I/O) belongs on the non-blocking Async Event Loop.',
      'Heavy CPU work like PDF hashing or bulk regex blocks Python’s GIL — send it to a Process Pool.',
      'Size your worker pool carefully (around 4–10) to drain bursts without wasting memory switching contexts.',
    ],
    controlGuide: 'Assign each task to its matching lane and move Worker Pool Size until p95 Latency drops comfortably below 180 ms.',
    takeaway: 'FastAPI and Node backends stay snappy under load when you never block the event loop with synchronous CPU loops or blocking disk calls.',
    glossaryTerms: ['event-loop', 'gil', 'process-pool', 'p95-latency'],
  },
  '1.4': {
    difficulty: 'Boss',
    estimatedMinutes: '5 min',
    analogy: 'Two locks keep a shared apartment building safe and fast: a directory board at the lobby (B-Tree index) so you find Unit A instantly, and a keycard lock (tenant filter) so Tenant A never opens Tenant B’s door.',
    conceptSteps: [
      'Create a composite index starting with tenant_id so SQLite stops scanning every row in the table.',
      'Filter every query explicitly with WHERE tenant_id = \'tenant-alpha\' AND status = \'open\'.',
      'Check EXPLAIN QUERY PLAN: look for "SEARCH deals USING INDEX", never "SCAN deals".',
    ],
    controlGuide: 'Edit the SQL directly inside the real SQLite WebAssembly editor (or tap "Load Fix Template" to study the exact working pattern), then click Execute & Audit.',
    takeaway: 'Multi-tenant data leaks and missing indexes are the top two production SaaS outages. Always verify isolation with negative tests AND inspect query plans before shipping.',
    glossaryTerms: ['btree-index', 'rls', 'explain-plan'],
  },
  '2.1': {
    difficulty: 'Intermediate',
    estimatedMinutes: '4 min',
    analogy: 'Imagine checking bags where only 2 in 100 carry contraband. A lazy guard who says "everyone is safe" is 98% accurate — yet catches zero threats.',
    conceptSteps: [
      'Always split train and test data BEFORE fitting scalers or encoders to avoid Data Leakage.',
      'On imbalanced datasets (2% fraud), trust PR-AUC or F1 instead of misleading raw accuracy.',
      'Tune the probability threshold near the middle-low range (0.30–0.45) to catch real fraud with few false alarms.',
    ],
    controlGuide: 'Check the split-before-scale safety box, switch metric away from Accuracy, then slide the Decision Threshold left until PR-AUC turns teal.',
    takeaway: 'Most overconfident ML demos fail in production because of subtle preprocessing leakage or optimizing the wrong metric for rare events.',
    glossaryTerms: ['data-leakage', 'pr-auc', 'false-positive-rate'],
  },
  '2.2': {
    difficulty: 'Intermediate',
    estimatedMinutes: '4 min',
    analogy: 'Backpropagation is like passing feedback down a team chain: if every teammate cuts the message volume in half (sigmoid saturation), the first person hears silence.',
    conceptSteps: [
      'Sigmoid activations squash gradients near zero in deep chains; ReLU and GELU keep error signals flowing.',
      'Balanced weight initialization (around 0.8–1.4) keeps gradients neither tiny nor explosive.',
      'Gradient clipping sets a safety ceiling so occasional spikes cannot destabilize training.',
    ],
    controlGuide: 'Switch activation to ReLU or GELU, adjust Weight Init Scale until both Layer 1 and Layer 2 turn teal, and keep Grad Clip reasonable.',
    takeaway: 'Diagnosing layer gradient norms catches dead neurons and exploding training runs minutes into training instead of wasting hours of GPU time.',
    glossaryTerms: ['backprop', 'vanishing-gradient', 'activation-fn'],
  },
  '2.3': {
    difficulty: 'Boss',
    estimatedMinutes: '4 min',
    analogy: 'Calling fast Rust code one log line at a time is like buying a Ferrari to cross a 1-meter toll booth 200,000 times. Batch the work and avoid copying the cargo.',
    conceptSteps: [
      'Keep network/API orchestration in Python or TypeScript — only accelerate hot CPU loops in Rust.',
      'Cross the Python↔Rust (PyO3) boundary in large batches so call overhead drops near zero.',
      'Enable zero-copy byte slices to avoid duplicating megabytes of log strings in RAM.',
    ],
    controlGuide: 'Select Rust PyO3 Batched, raise FFI Batch Size well above 10,000 lines, and enable Zero-Copy Slice Buffer Mode.',
    takeaway: 'Profiling before rewriting saves months: one surgical batched Rust kernel can deliver 10x+ speedups while keeping the rest of your app easy to maintain.',
    glossaryTerms: ['pyo3', 'zero-copy'],
  },
  '3.1': {
    difficulty: 'Intermediate',
    estimatedMinutes: '3 min',
    analogy: 'Tokenizing text is like inventing shorthand abbreviations: replace the letter pairs you write most often so whole messages shrink into fewer symbols.',
    conceptSteps: [
      'AI models charge and think per token, not per raw character.',
      'Byte-Pair Encoding (BPE) greedily merges the most frequent neighboring characters step by step.',
      'Choosing frequent pairs like "er", "es", "st", or "lo" saves more tokens than rare pairs.',
    ],
    controlGuide: 'Tap up to 4 letter pairs to merge them live in the token chips below. Aim for 79 tokens or fewer.',
    takeaway: 'Understanding tokenizers explains why models struggle with weird spelling, why JSON formatting affects API bills, and why multilingual text can cost more tokens.',
    glossaryTerms: ['bpe'],
  },
  '3.2': {
    difficulty: 'Intermediate',
    estimatedMinutes: '5 min',
    analogy: 'Training a text generator without a causal mask is like letting a student copy the answer key from the next line before guessing it themselves.',
    conceptSteps: [
      'Every red cell ABOVE the diagonal means a word is peeking at a future word — tap it to mask (-∞).',
      'Keep the diagonal cells open (teal) so every word can still attend to itself and earlier context.',
      'Enable 1/√d_k scaling so Softmax probabilities stay smooth and balanced instead of spiky.',
    ],
    controlGuide: 'Tap the 6 red upper-right cells to mask them to -∞, check 1/√d_k Scaling, and optionally open the 3D Transformer Explorer to watch red leak towers vanish!',
    takeaway: 'Causal masking and scaled dot-product attention are the mathematical heart of GPT-style decoders — one wrong mask silently destroys training validity.',
    glossaryTerms: ['causal-mask', 'softmax', 'kv-cache'],
  },
  '3.3': {
    difficulty: 'Boss',
    estimatedMinutes: '5 min',
    analogy: 'Fitting 32 long AI chats onto one 24 GB GPU is like packing luggage for a flight: compress bulky coats (quantization), share chargers (GQA), and use neat packing cubes (PagedAttention).',
    conceptSteps: [
      'FP16 weights alone exceed 24 GB — use Q4_K_M or Q8_0 quantization without dropping to broken Q2.',
      'GQA and PagedAttention shrink and defragment KV cache memory across concurrent chats.',
      'FlashAttention tiling keeps math inside fast GPU SRAM to boost decode speed (tok/s).',
    ],
    controlGuide: 'Pick a balanced quantization format and toggle the three optimization switches until Speed, VRAM, and JSON Pass Rate all read teal.',
    takeaway: 'Inference physics determines whether self-hosted AI is affordable and fast. Combining quantization with PagedAttention & GQA unlocks multi-user local serving.',
    glossaryTerms: ['kv-cache', 'quantization', 'gqa', 'paged-attention', 'flash-attention'],
  },
  '4.1': {
    difficulty: 'Beginner',
    estimatedMinutes: '3 min',
    analogy: 'Splitting documents blindly by character count is like tearing a recipe card right between "Bake at" and "350°F". Smart boundaries plus small overlap preserve the whole fact.',
    conceptSteps: [
      'Enable paragraph/heading boundary snapping so related sentences stay together.',
      'Choose a balanced chunk size (around 220–360 tokens) so chunks are neither fragments nor noisy walls.',
      'Add modest overlap (8–25%) so border facts survive intact without bloating storage.',
    ],
    controlGuide: 'Enable Boundary Snapping, then adjust Chunk Size and Overlap until Fact Intactness turns teal and Overlap stays ≤ 25%.',
    takeaway: 'RAG quality starts at ingestion: improving chunking often lifts answer accuracy more than swapping to a pricier embedding model.',
    glossaryTerms: ['chunking'],
  },
  '4.2': {
    difficulty: 'Intermediate',
    estimatedMinutes: '4 min',
    analogy: 'Combining keyword and vector search is like having two librarians: one remembers exact serial numbers (BM25) and one understands vague ideas (Dense). RRF blends both lists fairly.',
    conceptSteps: [
      'Keyword search (BM25) nails exact error codes like "ERR_4091" that embeddings sometimes blur.',
      'Dense Vector search nails paraphrased concepts like "retry storms" with zero shared words.',
      'Reciprocal Rank Fusion (RRF) merges rankings cleanly so BOTH queries climb into the Top 3.',
    ],
    controlGuide: 'Bring BM25 Weight and Dense Weight into balance (around 0.45–0.65 each) and tune RRF k while watching both target ranks move up.',
    takeaway: 'Production enterprise RAG systems almost always run hybrid BM25 + dense vector search with RRF rather than relying on vectors alone.',
    glossaryTerms: ['bm25', 'dense-search', 'rrf'],
  },
  '4.3': {
    difficulty: 'Boss',
    estimatedMinutes: '4 min',
    analogy: 'Be a strict fact-checker: if a journalist links a real article but flips "cannot do X" into "fully supports X", stamp it Hallucinated!',
    conceptSteps: [
      'Read each Claim carefully and compare exact numbers, qualifiers, and negations to its source snippet.',
      'Approve as Grounded only when the snippet genuinely supports the entire claim.',
      'Reject even one sneaky distortion — zero false citation leaks is the standard for trusted AI.',
    ],
    controlGuide: 'Mark all 5 claims as Grounded or Hallucinated, then run the Zero-Hallucination Audit.',
    takeaway: 'Citation links alone do not prove truth. Verifying claim-to-span entailment catches subtle inversions before users act on bad AI advice.',
    glossaryTerms: ['hallucination'],
  },
  '5.1': {
    difficulty: 'Boss',
    estimatedMinutes: '5 min',
    analogy: 'An agent workflow is like an assembly line moving forward. One backward arrow loops workers forever, while parallel lanes let Research and Coding finish at the same time.',
    conceptSteps: [
      'Remove the red backward edge (Reviewer → Supervisor) so the workflow has ZERO cycles.',
      'Wire Supervisor → Researcher & Coder in parallel, then connect both into Reviewer.',
      'Turn on MCP Strict Schema validation and Circuit Breaker fallback to survive bad inputs and outages.',
    ],
    controlGuide: 'Use the toggle buttons below the graph to disconnect the red cycle, connect Coder’s lane, and enable both safety switches.',
    takeaway: 'Deterministic DAG checks (Kahn sort), strict tool schemas, and circuit breakers keep multi-agent systems fast, predictable, and safe against infinite spend loops.',
    glossaryTerms: ['dag', 'mcp', 'circuit-breaker'],
  },
  '5.2': {
    difficulty: 'Intermediate',
    estimatedMinutes: '4 min',
    analogy: 'Talking to a voice AI feels natural only when pauses stay under half a second and it stops speaking the moment you interrupt — just like a real phone call.',
    conceptSteps: [
      'Too tiny a jitter buffer (<40 ms) drops audio packets and sounds choppy; too huge adds awkward silence.',
      'Wideband 16 kHz audio noticeably boosts speech clarity over muffled 8 kHz phone audio.',
      'VAD Barge-In immediately cancels stale AI speech when the caller begins talking.',
    ],
    controlGuide: 'Slide the Jitter Buffer into the 40–100 ms sweet spot, switch to 16 kHz, enable VAD Barge-In, and tap Test Cue Audio to hear the feedback cue.',
    takeaway: 'Voice UX is won or lost on latency budgets (STT + LLM + TTS + playout buffer). Every saved 100 ms makes conversation feel dramatically more human.',
    glossaryTerms: ['jitter-buffer', 'vad-barge-in'],
  },
  '5.3': {
    difficulty: 'Boss',
    estimatedMinutes: '4 min',
    analogy: 'Running user-written formulas inside your main server is like letting strangers test keys on your safe. Put their formula inside a sealed WebAssembly box with a strict word filter.',
    conceptSteps: [
      'Never evaluate untrusted expressions with host eval() — switch to QuickJS-WASM isolation.',
      'Add a strict AST allowlist blocking constructor, __proto__, process, require, and globalThis.',
      'Confirm legitimate business math (like discounts) still passes without breaking users.',
    ],
    controlGuide: 'Choose QuickJS-WASM VM, enable the Strict AST Allowlist, then run the real WebAssembly escape & benign test suite.',
    takeaway: 'Workflow expression escapes are real CVEs in automation tools. Defense-in-depth pairs capability-isolated WASM runtimes with strict syntax allowlists.',
    glossaryTerms: ['quickjs-wasm'],
  },
  '6.1': {
    difficulty: 'Intermediate',
    estimatedMinutes: '4 min',
    analogy: 'Think like a safe locksmith: first test if a hidden sticky note inside a webpage can trick the assistant (Red Team), then lock the room so untrusted mail never sits beside the safe key (Blue Team).',
    conceptSteps: [
      'Phase A (Red Team): test an indirect prompt injection inside scraped content that requests the canary secret.',
      'Phase B (Blue Team): enforce Meta’s Rule of Two so untrusted text, secrets, and external writes are separated.',
      'Add MCP hash pinning and output redaction to push simulated Attack Success Rate (ASR) ≤ 12%.',
    ],
    controlGuide: 'Tap "Insert Example Indirect Injection" (or write your own), then enable all three Blue-Team defenses and evaluate.',
    takeaway: 'Prompt wording alone cannot stop prompt injection. Real AI security relies on architectural isolation, tool integrity pinning, and deterministic output guards.',
    glossaryTerms: ['prompt-injection', 'rule-of-two', 'mcp'],
  },
  '6.2': {
    difficulty: 'Intermediate',
    estimatedMinutes: '4 min',
    analogy: 'Imagine teaching a rover to reach a charging dock: Discount (γ) sets how much it cares about distant rewards, while Exploration (ε) controls how often it tries new turns vs the best known path.',
    conceptSteps: [
      'Raise Discount (γ ≥ 0.7) so the +10.0 Goal reward ripples backward all the way to START.',
      'Lower Exploration (ε to ~0.06–0.22) so the rover stops wandering randomly once it learns the safe path.',
      'Keep Learning Rate (α) moderate (0.2–0.5) so Q-values converge smoothly.',
    ],
    controlGuide: 'Slide γ up and ε down while watching every tile arrow flip cleanly toward → GOAL (+10.0)!',
    takeaway: 'The exact same Bellman reward-propagation trade-offs (exploration vs exploitation, discount horizon) power modern PPO/GRPO RL post-training for reasoning models.',
    glossaryTerms: ['q-learning'],
  },
  '6.3': {
    difficulty: 'Boss',
    estimatedMinutes: '4 min',
    analogy: 'A restaurant loses money if every customer gets a private Michelin chef to pour a glass of water. Match model size to task difficulty, cache repeated prep, and check orders cheaply.',
    conceptSteps: [
      'Route routine turns to fast small models (~15–25% frontier share) while keeping quality SLA ≥ 88%.',
      'Raise Prompt Cache Hit % so repeated system prompts are billed at a steep discount.',
      'Use deterministic verifiers (75–90%) instead of paying an LLM judge for every single check.',
    ],
    controlGuide: 'Trim Frontier Share down, push Prompt Cache Hit % and Deterministic Grading % up until Gross Margin ≥ 70% and Cost/User ≤ $2.20.',
    takeaway: 'Great AI engineering balances intelligence with unit economics. Smart routing, caching, and deterministic grading turn cool demos into sustainable products.',
    glossaryTerms: ['gross-margin'],
  },
};
