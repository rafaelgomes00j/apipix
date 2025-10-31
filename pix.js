

// api/pix.js
export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', 'https://josycarmen.shop');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      amount, description, reference, productHash, payment_method, customer,
      tracking, splits, postback_url, orderbump
    } = req.body || {};

    if (!amount || !description || !reference || !productHash || !customer) {
      return res.status(400).json({ error: 'Campos obrigatórios ausentes.' });
    }

    const payload = {
      amount,
      description,
      reference,
      productHash,
      customer,
      payment_method: payment_method || 'pix',
    };
    if (postback_url) payload.postback_url = postback_url;
    if (tracking) payload.tracking = tracking;
    if (Array.isArray(splits) && splits.length) payload.splits = splits;
    if (orderbump) payload.orderbump = orderbump;

    const resp = await fetch('https://multi.paradisepags.com/api/v1/transaction.php', {
      method: 'POST',
      headers: {
        'X-API-Key': process.env.PARADISE_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await resp.json();

    if (!resp.ok) {
      return res.status(resp.status).json({ error: 'Falha Paradise', details: data });
    }
    if (!data || (!data.qr_code && !data.qr_code_base64)) {
      return res.status(502).json({ error: 'Resposta inesperada da Paradise', details: data });
    }

    return res.status(200).json({
      status: data.status || null,
      transaction_id: data.transaction_id || null,
      id: data.id || reference,
      qr_code: data.qr_code || null,
      qr_code_base64: data.qr_code_base64 || null,
      amount: data.amount || amount,
      acquirer: data.acquirer || null,
      attempts: data.attempts || null,
      expires_at: data.expires_at || null,
    });
  } catch (e) {
    return res.status(500).json({ error: 'Falha ao gerar PIX', details: e.message || e });
  }
}