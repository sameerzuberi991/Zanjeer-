import express from 'express';
import cors from 'cors';
import webhookRouter from './routes/webhook.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (_req, res) => res.json({ ok: true, service: 'zanjeer-server' }));
app.use('/webhook', webhookRouter);

export default app;
