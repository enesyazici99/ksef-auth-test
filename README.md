# KSeF Authentication Test Application

Bu uygulama, KSeF (Krajowy System e-Faktur) test ortamında token ile kimlik doğrulama işlemini kolaylaştırır.

## Kurulum

1. Bağımlılıkları yükleyin:
```bash
npm install
```

2. Sunucuyu başlatın:
```bash
npm start
```

Veya geliştirme modunda (auto-restart):
```bash
npm run dev
```

3. Tarayıcınızda açın:
```
http://localhost:3000
```

## Kullanım

1. **KSeF Token'ınızı girin** - Test portal'dan aldığınız token'ı yapıştırın
2. **Challenge Al** butonuna tıklayın
3. **Kimlik Doğrula** - Token otomatik şifrelenir ve gönderilir
4. **Durum Kontrolü** - Otomatik olarak kontrol edilir
5. **Access Token** - Başarılı doğrulama sonrası alınır

## Test Bilgileri

- **NIP:** 5272741322
- **Ortam:** KSeF Test (ksef-test.mf.gov.pl)
- **Token:** Test portal'dan alınmalı

## Özellikler

- ✅ Token şifreleme (RSA-OAEP SHA-256)
- ✅ CORS proxy (backend üzerinden)
- ✅ Otomatik durum kontrolü
- ✅ Token'ları localStorage'a kaydetme
- ✅ Görsel arayüz ile adım adım takip
- ✅ Hata yönetimi

## API Endpoints

- `GET /api/challenge` - Challenge al
- `POST /api/encrypt-token` - Token şifrele
- `POST /api/auth/ksef-token` - Kimlik doğrula
- `GET /api/auth/status/:referenceNumber` - Durum kontrol
- `POST /api/auth/token/redeem` - Access token al

## Güvenlik Notları

- Token'ınızı güvende tutun
- Bu uygulama sadece TEST ortamı içindir
- Production'da farklı public key kullanılmalı