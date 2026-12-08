const { Connection, PublicKey, Transaction, TransactionInstruction, clusterApiUrl } = solanaWeb3;
const MEMO = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
const conn = new Connection(clusterApiUrl('devnet'), 'confirmed');
const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; };
const today = () => new Date().toLocaleDateString('en-CA');
let wallet, owner, viewing;

$('p').oninput = () => { $('pv').textContent = $('p').value; };
$('d').value = today();
$('d').min = today();

$('connect').onclick = async () => {
  wallet = window.phantom?.solana || window.solflare;
  if (!wallet) return say('Install Phantom or Solflare, then reload.');
  try {
    await wallet.connect();
    owner = viewing = wallet.publicKey.toString();
    $('who').textContent = short(owner);
    $('form').hidden = false;
    await load();
  } catch (e) { say('Could not connect: ' + e.message); }
};

const short = a => a.slice(0, 4) + '...' + a.slice(-4);

async function send(data) {
  const key = new PublicKey(owner);
  const bytes = new TextEncoder().encode(JSON.stringify({ a: 'sello', ...data }));
  const tx = new Transaction().add(new TransactionInstruction({
    programId: MEMO, data: bytes, keys: [{ pubkey: key, isSigner: true, isWritable: false }]
  }));
  const latest = await conn.getLatestBlockhash();
  tx.recentBlockhash = latest.blockhash;
  tx.feePayer = key;
  say('Approve in your wallet...');
  const signed = await wallet.signTransaction(tx);
  const sig = await conn.sendRawTransaction(signed.serialize());
  say('Confirming...');
  await confirmed(sig);
  say('Sealed: ' + sig);
  await load();
}

// Poll over HTTP instead of relying on a websocket subscription.
async function confirmed(sig) {
  for (let i = 0; i < 40; i++) {
    const st = (await conn.getSignatureStatuses([sig])).value[0];
    if (st?.err) throw new Error('Transaction failed');
    if (st && st.confirmationStatus !== 'processed') return;
    await new Promise(r => setTimeout(r, 1500));
  }
  throw new Error('Not confirmed yet. Reload in a minute.');
}

async function run(button, data) {
  button.disabled = true;
  try { await send(data); }
  catch (e) { say('Error: ' + e.message); }
  button.disabled = false;
}

$('seal').onclick = () => {
  const q = $('q').value.trim(), d = $('d').value;
  if (!q || !d) return say('Write a forecast and pick a date.');
  const why = $('why').value.trim();
  run($('seal'), { q, p: Number($('p').value), d, ...(why && { why }) });
};

// The chain is the database: read memos, keep only those the wallet itself paid for and signed.
async function load() {
  const sigs = await conn.getSignaturesForAddress(new PublicKey(viewing), { limit: 40 });
  const items = [];
  for (const s of sigs.reverse()) {
    if (s.err || !s.memo || !s.memo.includes('"sello"')) continue;
    let m;
    try { m = JSON.parse(s.memo.slice(s.memo.indexOf('{'))); } catch { continue; }
    const tx = await conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
    const msg = tx?.transaction.message;
    const payer = (msg?.staticAccountKeys || msg?.accountKeys)?.[0]?.toString();
    if (payer === viewing) items.push({ ...m, sig: s.signature, time: s.blockTime });
  }
  render(items);
}

function render(items) {
  const forecasts = items.filter(i => typeof i.q === 'string' && i.p >= 1 && i.p <= 99);
  for (const f of forecasts) {
    const r = items.find(i => i.r === f.sig && (i.o === 0 || i.o === 1)); // first resolution wins
    if (r) f.result = r;
  }
  const done = forecasts.filter(f => f.result);
  const brier = done.reduce((t, f) => t + (f.p / 100 - f.result.o) ** 2, 0) / done.length;
  $('board').hidden = false;
  $('score').textContent = done.length
    ? `Brier score ${brier.toFixed(3)} (${done.length} resolved, lower is better)`
    : 'No resolved forecasts yet';
  explain(forecasts, done, brier);
  $('share').href = '?wallet=' + viewing;
  $('list').replaceChildren(...forecasts.reverse().map(card));
}

// Every number shown here is computed from the on-chain records listed below.
function explain(all, done, brier) {
  const lines = [];
  const n = done.length;
  if (n) {
    const sided = done.filter(f => f.p !== 50);
    const right = sided.filter(f => (f.p > 50) === (f.result.o === 1)).length;
    lines.push(`Right side of 50% in ${right} of ${sided.length} resolved forecasts.`);
    lines.push(`Always answering 50% scores 0.250. This record is ${brier < 0.25 ? 'better than' : brier > 0.25 ? 'worse than' : 'equal to'} that.`);
    for (const [lo, hi] of [[1, 33], [34, 66], [67, 99]]) {
      const g = done.filter(f => f.p >= lo && f.p <= hi);
      if (!g.length) continue;
      const said = Math.round(g.reduce((t, f) => t + f.p, 0) / g.length);
      lines.push(`Said ${lo}-${hi}% (average ${said}%): happened ${g.filter(f => f.result.o).length} of ${g.length}.`);
    }
  }
  const overdue = all.filter(f => !f.result && f.d < today()).length;
  lines.push(`Past due and not resolved: ${overdue}.`);
  if (n < 20) lines.push(`Only ${n} resolved: too few to judge skill.`);
  lines.push('Outcomes are reported by the wallet owner and are not independently verified.');
  $('explain').replaceChildren(...lines.map(t => el('div', t)));
}

function el(tag, text) { const e = document.createElement(tag); e.textContent = text; return e; }

function link(text, sig) {
  const a = el('a', text);
  a.href = `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function card(f) {
  const li = document.createElement('li');
  li.append(el('b', f.q), el('div', `${f.p}% confidence, resolves ${f.d}, sealed ${new Date(f.time * 1000).toLocaleString()}`), link('Proof', f.sig));
  if (typeof f.why === 'string') li.append(el('div', 'Reason given: ' + f.why));
  const days = Math.round((Date.parse(f.d) - Date.parse(new Date(f.time * 1000).toLocaleDateString('en-CA'))) / 864e5);
  li.append(el('div', days > 0 ? `Sealed ${days} day(s) before the resolution date` : 'Same-day forecast: the outcome may already have been partly known'));
  if (f.result) {
    const p = f.p / 100, o = f.result.o;
    li.append(el('div', 'Self-reported outcome: ' + (o ? 'It happened' : 'It did not happen')),
      el('div', `Score: (${p.toFixed(2)} - ${o})² = ${((p - o) ** 2).toFixed(3)} (0 is perfect, 1 is worst)`),
      link('Resolution proof', f.result.sig));
  } else if (owner === viewing && f.d <= today()) {
    const row = document.createElement('div');
    for (const [text, o] of [['It happened', 1], ['It did not', 0]]) {
      const b = el('button', text);
      b.onclick = () => run(b, { r: f.sig, o });
      row.append(b);
    }
    li.append(row);
  }
  return li;
}

const shared = new URLSearchParams(location.search).get('wallet');
if (shared) {
  viewing = shared;
  say('Viewing track record of ' + short(shared));
  load().catch(e => say('Could not load: ' + e.message));
}
