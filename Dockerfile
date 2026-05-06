# Gunakan image Python yang ringan
FROM python:3.10-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements dan install
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy seluruh kode proyek
COPY . .

# Expose port (Hugging Face biasanya menggunakan 7860)
EXPOSE 7860

# Jalankan aplikasi menggunakan uvicorn
# Gunakan port 7860 dan host 0.0.0.0 agar bisa diakses secara publik
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
