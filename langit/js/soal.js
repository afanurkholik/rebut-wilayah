// Pembaca soal, sama persis dengan Rebut Wilayah supaya format soal guru tidak berubah.
export const SAMPLE = `1. Ibu kota provinsi Jawa Barat adalah ...
A. Semarang
*B. Bandung
C. Surabaya
D. Serang

2. Hasil dari 12 × 8 adalah ...
A. 86
B. 92
*C. 96
D. 108

3. Hewan yang berkembang biak dengan bertelur disebut ...
*A. Ovipar
B. Vivipar
C. Ovovivipar
D. Herbivora

4. Planet yang paling dekat dengan Matahari adalah ...
A. Venus
B. Mars
*C. Merkurius
D. Bumi

5. Sila keempat Pancasila dilambangkan dengan gambar ...
A. Bintang
B. Pohon beringin
*C. Kepala banteng
D. Padi dan kapas

6. Bahasa Inggris dari "perpustakaan" adalah ...
A. Bookstore
*B. Library
C. Classroom
D. Laboratory

7. Perubahan wujud dari cair menjadi gas disebut ...
A. Membeku
B. Mencair
*C. Menguap
D. Mengembun

8. Pecahan 3/4 jika diubah ke persen menjadi ...
A. 34%
B. 70%
*C. 75%
D. 80%

9. Alat musik angklung berasal dari daerah ...
*A. Jawa Barat
B. Bali
C. Sumatra Barat
D. Papua

10. Bagian tumbuhan yang menyerap air dari tanah adalah ...
A. Daun
B. Batang
*C. Akar
D. Bunga

11. Bangun datar yang memiliki 3 sisi disebut ...
A. Persegi
*B. Segitiga
C. Lingkaran
D. Trapesium

12. 1 jam sama dengan ... menit
A. 30
*B. 60
C. 100
D. 120`;

export function parseQuestions(text) {
  const qs = [], errs = []; let skipped = 0;
  const raw = (text || '').replace(/\r/g, '');
  const lines = raw.split('\n');
  if (lines.some(l => l.includes('\t'))) {
    lines.forEach((l, i) => {
      if (!l.trim()) return;
      let f = l.split('\t').map(s => s.trim()); while (f.length && !f[f.length - 1]) f.pop();
      if (i === 0 && /^(no\.?|nomor|soal|pertanyaan)$/i.test(f[0])) return;
      if (/^\d+\.?$/.test(f[0]) && f.length > 2) f = f.slice(1);
      if (f.length <= 2) { skipped++; return; }
      const key = f[f.length - 1], o = f.slice(1, -1).filter(Boolean).slice(0, 4);
      const c = /^[A-Da-d]$/.test(key) ? key.toUpperCase().charCodeAt(0) - 65 : o.findIndex(x => x.toLowerCase() === key.toLowerCase());
      if (o.length < 2 || c < 0 || c >= o.length) { errs.push(`Baris ${i + 1}: kunci "${key}" tidak cocok.`); return; }
      qs.push({ q: f[0], o, c });
    });
    return { qs, errs, skipped };
  }
  let n = 0;
  raw.split(/\n\s*\n/).forEach(b => {
    const ls = b.split('\n').map(s => s.trim()).filter(Boolean); if (!ls.length) return; n++;
    const qp = [], o = []; let c = -1, ans = null;
    for (const l of ls) {
      const ma = l.match(/^(jawaban|jawab|kunci|jwb)\s*[:=]\s*(.+)$/i); if (ma) { ans = ma[2].trim(); continue; }
      const mo = l.match(/^(\*)?\s*([A-Da-d])\s*[.)]\s*(.+)$/);
      if (mo && qp.length && mo[2].toUpperCase().charCodeAt(0) - 65 === o.length) { let t = mo[3].trim(), st = !!mo[1]; if (/\*$/.test(t)) { st = true; t = t.replace(/\s*\*$/, ''); } if (st) c = o.length; o.push(t); continue; }
      qp.push(l);
    }
    if (qp.length) qp[0] = qp[0].replace(/^\d+\s*[.)]\s*/, '');
    const q = qp.join(' ').trim();
    if (!q) { errs.push(`Soal ${n}: teks soal kosong.`); return; }
    if (o.length >= 2) {
      if (c < 0 && ans) c = /^[A-Da-d]$/.test(ans) ? ans.toUpperCase().charCodeAt(0) - 65 : o.findIndex(x => x.toLowerCase() === ans.toLowerCase());
      if (c < 0 || c >= o.length) { errs.push(`Soal ${n}: belum ada kunci jawaban.`); return; }
      qs.push({ q, o, c });
    } else if (ans) skipped++;
    else errs.push(`Soal ${n}: tidak ada pilihan jawaban.`);
  });
  return { qs, errs, skipped };
}
