const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const PORT = 3000;
const db = new DatabaseSync(path.join(__dirname, 'Banka_autoincrement.db'));

const posaljiJson = (res, status, podaci) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(podaci));
};

const procitajBody = (req) => new Promise((resolve, reject) => {
  let telo = '';
  req.on('data', c => telo += c);
  req.on('end', () => {
    if (!telo) return resolve({});
    try { resolve(JSON.parse(telo)); } catch (e) { reject(e); }
  });
  req.on('error', reject);
});

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = url.pathname;

  if (req.method === 'GET' && p === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'));
  }

  if (req.method === 'GET' && p === '/api/filijale') {
    const q = (url.searchParams.get('q') || '').trim();
    const rows = q
      ? db.prepare('SELECT * FROM Filijala WHERE Naziv LIKE ? OR Adresa LIKE ? OR CAST(IdFil AS TEXT) LIKE ?')
          .all(`%${q}%`, `%${q}%`, `%${q}%`)
      : db.prepare('SELECT * FROM Filijala').all();
    return posaljiJson(res, 200, rows);
  }

  if (req.method === 'POST' && p === '/api/filijale') {
    const { Naziv = '', Adresa = '' } = await procitajBody(req);
    if (!Naziv.trim()) return posaljiJson(res, 400, { greska: 'Naziv je obavezan.' });
    const info = db.prepare('INSERT INTO Filijala (Naziv, Adresa) VALUES (?, ?)').run(Naziv.trim(), Adresa.trim());
    return posaljiJson(res, 201, { IdFil: Number(info.lastInsertRowid), Naziv: Naziv.trim(), Adresa: Adresa.trim() });
  }

  const m = p.match(/^\/api\/filijale\/(\d+)$/);
  if (m) {
    const id = Number(m[1]);
    if (req.method === 'PUT') {
      const { Naziv = '', Adresa = '' } = await procitajBody(req);
      if (!Naziv.trim()) return posaljiJson(res, 400, { greska: 'Naziv je obavezan.' });
      const info = db.prepare('UPDATE Filijala SET Naziv = ?, Adresa = ? WHERE IdFil = ?').run(Naziv.trim(), Adresa.trim(), id);
      if (!info.changes) return posaljiJson(res, 404, { greska: 'Nije pronađeno.' });
      return posaljiJson(res, 200, { IdFil: id, Naziv: Naziv.trim(), Adresa: Adresa.trim() });
    }
    if (req.method === 'DELETE') {
      const info = db.prepare('DELETE FROM Filijala WHERE IdFil = ?').run(id);
      if (!info.changes) return posaljiJson(res, 404, { greska: 'Nije pronađeno.' });
      return posaljiJson(res, 200, { obrisano: true });
    }
  }

  posaljiJson(res, 404, { greska: 'Nije pronađeno.' });
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));