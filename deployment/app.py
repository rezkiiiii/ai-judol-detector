import streamlit as st
import torch, json
from transformers import AutoTokenizer, AutoModelForSequenceClassification

MODEL_DIR = "/kaggle/working/deployment/model"
with open("/kaggle/working/deployment/config.json") as f: cfg = json.load(f)

@st.cache_resource
def load():
    tok = AutoTokenizer.from_pretrained(MODEL_DIR)
    mdl = AutoModelForSequenceClassification.from_pretrained(MODEL_DIR, num_labels=2, id2label=cfg['id2label'], label2id=cfg['label2id'])
    mdl.eval()
    dev = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    mdl.to(dev)
    return mdl, tok, dev

st.set_page_config(page_title="Deteksi Spam Judol", page_icon="🛡️")
st.title("🛡️ Deteksi Spam Judi Online")
model, tokenizer, device = load()
text = st.text_area("Masukkan komentar:", height=100)
if st.button("🔍 Analisis", type="primary") and text.strip():
    enc = tokenizer(text, padding='max_length', truncation=True, max_length=cfg['max_length'], return_tensors='pt').to(device)
    with torch.no_grad():
        probs = torch.softmax(model(**enc).logits, dim=-1).cpu().numpy()[0]
    label = cfg['id2label'][str(int(probs.argmax()))]
    if label == "Judol": st.error(f"🔴 SPAM JUDOL ({probs.max():.2%})")
    else: st.success(f"🟢 NORMAL ({probs.max():.2%})")
    st.metric("Prob Normal", f"{probs[0]:.2%}")
    st.metric("Prob Judol", f"{probs[1]:.2%}")
