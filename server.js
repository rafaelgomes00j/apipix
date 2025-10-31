import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const PARADISE_API_KEY = process.env.PARADISE_API_KEY;

if (!PARADISE_API_KEY) {
  console.warn('\n[WARN] PARADISE_API_KEY não definido no .env. A API PIX não funcionará.');
}

// Servir arquivos estáticos do diretório do projeto
app.use(express.static(__dirname));

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/gerar-pix', async (req, res) => {
  try {
    if (!PARADISE_API_KEY) {
      return res.status(500).json({ error: 'Chave da API não configurada no servidor.' });
    }

    const {
      amount,
      description,
      reference,
      productHash,
      customer,
      tracking,
      splits,
      postback_url,
      orderbump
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
      payment_method: 'pix',
    };

    if (postback_url) payload.postback_url = postback_url;
    if (tracking) payload.tracking = tracking;
    if (Array.isArray(splits) && splits.length > 0) payload.splits = splits;
    if (orderbump) payload.orderbump = orderbump;

    const url = 'https://multi.paradisepags.com/api/v1/transaction.php';

    console.log('[GERAR_PIX] Enviando para Paradise:', JSON.stringify(payload));
    const { data } = await axios.post(url, payload, {
      headers: {
        'X-API-Key': PARADISE_API_KEY,
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    });

    console.log('[GERAR_PIX] Resposta Paradise:', JSON.stringify(data));
    // Esperado: { status, transaction_id, id, qr_code, qr_code_base64, ... }
    if (!data || (!data.qr_code && !data.qr_code_base64)) {
      return res.status(502).json({ error: 'Resposta inesperada da Paradise', data });
    }

    return res.json({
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
  } catch (err) {
    const details = err?.response?.data || err.message || 'Erro desconhecido';
    const status = err?.response?.status || 500;
    console.error('[GERAR_PIX][ERRO]', status, details);
    return res.status(status).json({
      error: 'Falha ao gerar PIX',
      details,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
