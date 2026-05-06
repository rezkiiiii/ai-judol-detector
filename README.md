# 🛡️ AI Spam Detector (Judol Detection)

<img width="1919" height="864" alt="image" src="https://github.com/user-attachments/assets/34d7e3cc-ca1c-4af7-a33f-32f759884819" />

Aplikasi berbasis web profesional untuk mendeteksi komentar spam promosi judi online (Judol) menggunakan model **AI IndoBERT v2**. Website ini dirancang dengan estetika **Glassmorphism** dan performa tinggi menggunakan **FastAPI**.

## ✨ Fitur Utama
- **🔍 Single Prediction:** Analisis instan untuk satu komentar dengan visualisasi Gauge Meter.
- **📁 Batch Analysis:** Upload file CSV/Excel untuk menganalisis ribuan komentar sekaligus.
- **🎥 YouTube Comment Fetcher:** Ambil dan analisis hingga 500 komentar langsung dari URL Video YouTube.
- **📊 Interactive Visualization:** Donut chart, tabel hasil yang bisa di-scroll, dan highlight kata kunci berbahaya.
- **🌓 Dark/Light Mode:** Antarmuka modern yang nyaman di mata dengan efek Glassmorphism.
- **🕒 History Management:** Menyimpan riwayat analisis secara lokal di browser Anda.

## 🚀 Teknologi (Tech Stack)
- **Backend:** [FastAPI](https://fastapi.tiangolo.com/) (Python)
- **AI Engine:** [IndoBERT v2](https://huggingface.co/indobenchmark/indobert-base-p2) (Fine-tuned for Classification)
- **Library AI:** PyTorch & Hugging Face Transformers
- **Frontend:** Vanilla HTML5, CSS3 (Glassmorphism logic), & JavaScript (SPA Architecture)
- **Integrasi:** YouTube Data API v3

## 📊 Sumber Dataset
Model ini dilatih menggunakan gabungan dataset dari Kaggle untuk memastikan akurasi deteksi pada berbagai variasi teks:
1. **Manually Annotated Dataset** oleh [Alexandro Kalindra](https://www.kaggle.com/alexandrokalindra/dataset-scraping-komentar-judi-online)
2. **Final Scraped Dataset** oleh [Alexandro Kalindra](https://www.kaggle.com/alexandrokalindra/dataset-scraping-komentar-judi-online)
3. **YouTube Comment Dataset** oleh [Kyyyy8](https://www.kaggle.com/kyyyy8/dataset-komentar-judi-online-di-youtube)

## 🛠️ Cara Menjalankan Secara Lokal

1. **Clone Repository:**
   ```bash
   git clone https://github.com/USERNAME-ANDA/ai-spam-detector.git
   cd ai-spam-detector
   ```

2. **Install Dependensi:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Jalankan Aplikasi:**
   ```bash
   uvicorn main:app --reload
   ```
   Buka `http://localhost:8000` di browser Anda.

## 🌐 Deployment (Hugging Face Spaces)
Proyek ini dikonfigurasi untuk berjalan di Hugging Face Spaces menggunakan Docker. Pastikan Anda telah mengatur `YOUTUBE_API_KEY` di bagian **Secrets** jika ingin menggunakan fitur YouTube secara otomatis.

## 📝 Catatan Model
Model ini menggunakan **IndoBERT v2** yang telah di-fine-tune untuk mendeteksi pola bahasa promosi judi online yang sering menggunakan simbol unik, emoji berlebihan, dan kata-kata slang.

---
Dibuat dengan ❤️ untuk ekosistem internet Indonesia yang lebih bersih.
