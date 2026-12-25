export const FIREBASE_SETUP_GUIDE_MD = `# MülkYönet — Firebase Giriş ve Bulut Kayıt Kurulum Rehberi

Bu rehber, **MülkYönet** uygulamasını şifreli giriş ve otomatik bulut veritabanı (Firebase Firestore) ile **her cihazda ve tarayıcıda veri kaybı olmadan** kullanmanız için adım adım hazırlanmıştır.

---

## 1. Mevcut Otomatik Kurulum Bilgileri

Bu proje AI Studio üzerinden Firebase’e zaten bağlanmıştır:

- **Proje Kimliği (Project ID):** \`synthetic-byway-rsmzh\`
- **Yetkili Auth Alanı:** \`synthetic-byway-rsmzh.firebaseapp.com\`
- **Firestore Veritabanı Kimliği:** \`ai-studio-mlkynetgayrimenk-483f4b2b-fd72-4eec-a646-df48883d2362\`
- **Konfigürasyon Dosyası:** \`firebase-applet-config.json\`
- **Güvenlik Kuralları:** \`firestore.rules\` (her kullanıcı yalnızca kendi kayıtlarını görebilir ve değiştirebilir)

> **Google ile Giriş Yap** seçeneği şu an hemen çalışmaya hazırdır.

---

## 2. E-posta ve Şifre ile Girişi Açma (İsteğe Bağlı)

Uygulamada Google hesabı yerine **e-posta + şifre** ile giriş yapmak isterseniz:

1. https://console.firebase.google.com/ adresine girin ve \`synthetic-byway-rsmzh\` projesini açın.
2. Sol menüden **Build → Authentication** bölümüne tıklayın.
3. **Sign-in method** sekmesine geçin.
4. **Add new provider → Email/Password** seçeneğini seçin.
5. İlk anahtarı (**Enable**) açıp **Save** deyin.
6. Artık giriş ekranından yeni hesap oluşturabilir ve doğrulama e-postasını onayladıktan sonra giriş yapabilirsiniz.

---

## 3. Kendi Siteniz veya GitHub Pages Alan Adını Yetkilendirme

Uygulamayı kendi alan adınızda (\`ornek.com\`) veya GitHub Pages’te (\`kullanici.github.io\`) yayınladığınızda giriş penceresinin çalışması için:

1. Firebase Console → **Authentication → Settings → Authorized domains** bölümüne girin.
2. **Add domain** butonuna basın.
3. Alan adınızı ekleyin (örnek: \`kullanici.github.io\` veya \`seninsiten.com\`).

---

## 4. Kendi Web Sitenizde veya GitHub Pages’te Yayınlama

Proje \`vite.config.ts\` içinde \`base: './'\` ayarıyla hazırlandı; hem kök alan adında hem de alt klasörde sorunsuz çalışır.

1. Bilgisayarınızda terminal açıp proje klasöründe şu komutları çalıştırın:
   - \`npm install\`
   - \`npm run build\`
2. Oluşan **\`dist\`** klasörünün içindeki tüm dosyaları:
   - **Kendi siteniz / hosting:** cPanel → Dosya Yöneticisi → \`public_html\` içine yükleyin.
   - **GitHub Pages:** \`dist\` içeriğini deponuzda **Settings → Pages** üzerinden yayınlayın.

---

## 5. Kendi Sıfır Firebase Projenizi Kullanmak İsterseniz

1. Firebase Console’dan **Add project** ile yeni proje oluşturun.
2. **Build → Firestore Database → Create database** ile veritabanını başlatın.
3. **Build → Authentication** altından **Google** ve/veya **Email/Password** sağlayıcılarını açın.
4. **Project settings → Your apps → Web** bölümünden aldığınız \`firebaseConfig\` bilgilerini proje kökündeki \`firebase-applet-config.json\` dosyasına yazın (standart veritabanı için \`firestoreDatabaseId\` değerini \`"(default)"\` yapın).
5. Proje kökündeki **\`firestore.rules\`** dosyasının içeriğini Firebase Console → **Firestore Database → Rules** sekmesine yapıştırıp **Publish** butonuna basın.

---

## 6. Ekstra Güvenlik: Düzenli Excel Yedeği

Tüm değişiklikleriniz bulutta otomatik kaydedilse de ekstra güvenlik için üst menüdeki **Excel İndir → Basit Excel (.xlsx)** seçeneğiyle istediğiniz zaman güncel verilerinizi bilgisayarınıza indirebilirsiniz.
`;
