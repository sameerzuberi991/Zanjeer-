import 'dotenv/config';
import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (_req, res) => res.json({ ok: true, service: 'zanjeer-server' }));

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`zanjeer-server listening on :${port}`));
