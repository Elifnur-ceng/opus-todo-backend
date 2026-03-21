# Opus Todo — Backend Kurulum Rehberi

## Gereksinimler
- Node.js 18+ (https://nodejs.org)
- MongoDB Atlas hesabı (ücretsiz — https://cloud.mongodb.com)

---

## Adım 1 — MongoDB Atlas kurulumu

1. https://cloud.mongodb.com adresine git ve ücretsiz hesap aç
2. **"Create a cluster"** → **M0 Free** seç
3. Kullanıcı adı ve şifre belirle (kaydet!)
4. **"Connect"** → **"Drivers"** → bağlantı string'ini kopyala:
   ```
   mongodb+srv://KULLANICI:SIFRE@cluster0.xxxxx.mongodb.net/
   ```
5. **Network Access** → **"Add IP Address"** → **"Allow access from anywhere"** (0.0.0.0/0)

---

## Adım 2 — Proje kurulumu

```bash
# 1. Klasöre gir
cd opus-todo-backend

# 2. Bağımlılıkları yükle
npm install

# 3. .env dosyasını oluştur
cp .env.example .env
```

**`.env` dosyasını düzenle:**
```env
MONGO_URI=mongodb+srv://KULLANICI:SIFRE@cluster0.xxxxx.mongodb.net/opus-todo
JWT_SECRET=buraya_en_az_32_karakter_rastgele_yaz
PORT=5000
```

---

## Adım 3 — Frontend dosyalarını kopyala

`public/` klasörüne şu dosyaları kopyala:
- `index.html`  (todo-v2-index.html → public/index.html)
- `style.css`   (todo-v2-style.css  → public/style.css)
- `script.js`   (bu klasördeki public/script.js — backend versiyonu)

---

## Adım 4 — Çalıştır

```bash
# Geliştirme modu (otomatik yeniden başlatma)
npm run dev

# Production modu
npm start
```

Tarayıcıda aç: **http://localhost:5000**

---

## Production'a Deploy (ücretsiz)

### Railway (Önerilen)
```bash
# Railway CLI yükle
npm install -g @railway/cli

# Giriş yap
railway login

# Proje oluştur ve deploy et
railway init
railway up

# Environment variables ekle (Railway dashboard'dan)
# MONGO_URI ve JWT_SECRET ekle
```

### Render
1. https://render.com → New Web Service
2. GitHub repo'nu bağla
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Environment Variables: `MONGO_URI`, `JWT_SECRET`, `PORT=10000`

---

## API Endpointleri

| Method | Endpoint | Açıklama |
|--------|----------|----------|
| POST | /api/auth/register | Kayıt ol |
| POST | /api/auth/login | Giriş yap |
| GET  | /api/auth/me | Mevcut kullanıcı |
| GET  | /api/tasks | Görevleri listele |
| POST | /api/tasks | Görev ekle |
| PUT  | /api/tasks/:id | Görev güncelle |
| DELETE | /api/tasks/:id | Görev sil |

Tüm `/api/tasks` istekleri `Authorization: Bearer <token>` header'ı gerektirir.
